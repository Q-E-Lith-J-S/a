
'use client';

import type React from 'react';
import { createContext, useState, useEffect, useContext, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import type { User as FirebaseUser } from 'firebase/auth'; // Renamed to avoid conflict
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut 
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp, collection, query, where, getDocs, orderBy, addDoc, Timestamp, updateDoc, arrayUnion, getDoc, deleteDoc, writeBatch, arrayRemove, deleteField } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import type { Store, StoreMemberPermissions, TabKey } from '@/types';

interface AuthContextType {
  user: FirebaseUser | null;
  loading: boolean;
  stores: Store[];
  loadingStores: boolean;
  activeStore: Store | null;
  currentUserPermissions: StoreMemberPermissions | null; // Permissions for the current user in activeStore
  setActiveStore: (store: Store | null) => void;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  signupWithEmail: (email: string, pass: string, username: string) => Promise<void>;
  logoutUser: () => Promise<void>;
  createStore: (storeName: string) => Promise<Store | null>;
  updateStoreName: (storeId: string, newName: string) => Promise<boolean>;
  deleteStore: (storeId: string) => Promise<boolean>;
  removeUserFromStore: (storeId: string, userIdToRemove: string) => Promise<boolean>;
  updateMemberPermissions: (storeId: string, memberId: string, permissions: Partial<StoreMemberPermissions>) => Promise<boolean>;
  leaveStore: (storeId: string) => Promise<boolean>; // Added
  refreshStores: () => Promise<void>;
  joinStoreByCode: (joinCode: string) => Promise<boolean>;
  fetchUsernameByUid: (uid: string) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const DUMMY_DOMAIN = "ledger.app";
const ACTIVE_STORE_LS_KEY = 'activeLedgerStore';

// Helper to generate a simple random join code
const generateJoinCode = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

const defaultPermissions: StoreMemberPermissions = {
  canViewOverview: true, 
  canViewItems: true,
  canViewInventory: true,
  canViewSales: true,
  canViewCustomers: true,
};

export const AuthProvider: React.FC<{children: React.ReactNode}> = ({ children }) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [stores, setStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(true);
  const [activeStore, setActiveStoreState] = useState<Store | null>(null);
  const [currentUserPermissions, setCurrentUserPermissions] = useState<StoreMemberPermissions | null>(defaultPermissions);
  
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  const getUserPermissionsForStore = useCallback((store: Store | null, currentUserId: string | null): StoreMemberPermissions => {
    if (!store || !currentUserId) return defaultPermissions; 
    if (store.ownerId === currentUserId) return defaultPermissions; 
    
    const userPerms = store.memberPermissions?.[currentUserId];
    return {
      canViewOverview: userPerms?.canViewOverview ?? true, 
      canViewItems: userPerms?.canViewItems ?? true,
      canViewInventory: userPerms?.canViewInventory ?? true,
      canViewSales: userPerms?.canViewSales ?? true,
      canViewCustomers: userPerms?.canViewCustomers ?? true,
    };
  }, []);

  const fetchStoresForUser = useCallback(async (firebaseUser: FirebaseUser) => {
    if (!firebaseUser) {
      setStores([]);
      setLoadingStores(false);
      setActiveStoreState(null);
      setCurrentUserPermissions(defaultPermissions);
      return;
    }
    setLoadingStores(true);
    try {
      const storesCollectionRef = collection(db, 'stores');
      const q = query(storesCollectionRef, where('memberIds', 'array-contains', firebaseUser.uid), orderBy('createdAt', 'desc'));
      const querySnapshot = await getDocs(q);
      const userStores = querySnapshot.docs.map(docSnapshot => ({
        id: docSnapshot.id,
        ...docSnapshot.data(),
        createdAt: (docSnapshot.data().createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
      } as Store));
      setStores(userStores);

      const storedActiveStoreId = localStorage.getItem(ACTIVE_STORE_LS_KEY);
      let currentActiveStore : Store | null = null;

      if (storedActiveStoreId) {
        const foundStore = userStores.find(s => s.id === storedActiveStoreId);
        if (foundStore) {
          currentActiveStore = foundStore;
        } else {
          localStorage.removeItem(ACTIVE_STORE_LS_KEY); 
          if (userStores.length > 0) currentActiveStore = userStores[0];
        }
      } else if (userStores.length > 0) {
        currentActiveStore = userStores[0];
      }
      
      setActiveStoreState(currentActiveStore);
      if(currentActiveStore) localStorage.setItem(ACTIVE_STORE_LS_KEY, currentActiveStore.id);
      else localStorage.removeItem(ACTIVE_STORE_LS_KEY);
      
      setCurrentUserPermissions(getUserPermissionsForStore(currentActiveStore, firebaseUser.uid));

    } catch (error) {
      console.error("Error fetching stores:", error);
      if ((error as any).code === 'failed-precondition') {
         toast({ title: "خطأ في الفهرس", description: `يبدو أن قاعدة البيانات تحتاج إلى فهرس للاستعلام عن المتاجر. يرجى مراجعة وحدة تحكم Firebase لإنشاء الفهرس المطلوب. تفاصيل الخطأ: ${(error as Error).message}`, variant: "destructive", duration: 15000 });
      } else {
        toast({ title: "خطأ في تحميل المتاجر", description: (error as Error).message, variant: "destructive" });
      }
      setStores([]);
    } finally {
      setLoadingStores(false);
    }
  }, [toast, getUserPermissionsForStore]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await fetchStoresForUser(currentUser);
      } else {
        setStores([]);
        setActiveStoreState(null);
        setCurrentUserPermissions(defaultPermissions);
        localStorage.removeItem(ACTIVE_STORE_LS_KEY);
        setLoadingStores(false);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [fetchStoresForUser]);

  useEffect(() => {
    if (!loading) {
      if (!user && pathname !== '/login' && pathname !== '/signup') {
        router.push('/login');
      } else if (user && (pathname === '/login' || pathname === '/signup')) {
        if (stores.length === 0 || !activeStore) {
          router.push('/stores');
        } else {
          router.push('/');
        }
      }
    }
  }, [user, loading, pathname, router, stores, activeStore]);

  const setActiveStore = (store: Store | null) => {
    setActiveStoreState(store);
    if (store && user) {
      localStorage.setItem(ACTIVE_STORE_LS_KEY, store.id);
      setCurrentUserPermissions(getUserPermissionsForStore(store, user.uid));
    } else {
      localStorage.removeItem(ACTIVE_STORE_LS_KEY);
      setCurrentUserPermissions(defaultPermissions);
    }
  };
  
  const refreshStores = async () => {
    if (user) {
      await fetchStoresForUser(user);
    }
  };

  const loginWithEmail = async (constructedEmail: string, pass: string) => {
    try {
      await signInWithEmailAndPassword(auth, constructedEmail, pass);
    } catch (error: any) {
      console.error("Login error", error);
      let description = "حدث خطأ غير متوقع أثناء محاولة تسجيل الدخول.";
      if (error.code === 'auth/configuration-not-found') {
        description = "فشلت عملية المصادقة. يرجى التأكد من تمكين 'Email/Password' كطريقة تسجيل دخول في لوحة تحكم Firebase الخاصة بمشروعك (Authentication -> Sign-in method).";
      } else if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
        description = "اسم المستخدم أو كلمة المرور غير صحيحة. يرجى التحقق والمحاولة مرة أخرى."
      } else if (error.code === 'auth/invalid-email') {
         description = `اسم المستخدم المدخل (${constructedEmail.split('@')[0]}) غير صالح.`;
      }
      toast({ title: "خطأ في تسجيل الدخول", description, variant: "destructive" });
    }
  };

  const signupWithEmail = async (constructedEmail: string, pass: string, actualUsername: string) => {
    try {
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(actualUsername)) {
        toast({ 
          title: "خطأ في اسم المستخدم", 
          description: "اسم المستخدم يجب أن يتكون من 3-20 حرفًا أو رقمًا أو شرطة سفلية (_)، بدون مسافات.", 
          variant: "destructive" 
        });
        return;
      }

      const userCredential = await createUserWithEmailAndPassword(auth, constructedEmail, pass);
      const firebaseUser = userCredential.user;

      await setDoc(doc(db, "users", firebaseUser.uid), {
        username: actualUsername, 
        email: constructedEmail, 
        createdAt: serverTimestamp()
      });
    } catch (error: any) {
      console.error("Signup error", error);
      let description = "حدث خطأ غير متوقع أثناء محاولة إنشاء الحساب.";
      if (error.code === 'auth/configuration-not-found') {
        description = "فشلت عملية المصادقة. يرجى التأكد من تمكين 'Email/Password' كطريقة تسجيل دخول في لوحة تحكم Firebase الخاصة بمشروعك (Authentication -> Sign-in method).";
      } else if (error.code === 'auth/email-already-in-use') {
        description = `اسم المستخدم '${actualUsername}' مسجل بالفعل أو غير متاح. جرب اسم مستخدم آخر.`
      } else if (error.code === 'auth/weak-password') {
        description = "كلمة المرور ضعيفة جدًا. يجب أن تتكون من 6 أحرف على الأقل."
      } else if (error.code === 'auth/invalid-email') {
         description = `اسم المستخدم المدخل (${actualUsername}) غير صالح لإنشاء حساب.`;
      }
      toast({ title: "خطأ في إنشاء الحساب", description, variant: "destructive" });
    }
  };

  const logoutUser = async () => {
    try {
      await signOut(auth);
      router.push('/login'); 
    } catch (error: any) {
      console.error("Logout error", error);
      toast({ title: "خطأ في تسجيل الخروج", description: error.message, variant: "destructive" });
    }
  };
  
  const fetchUsernameByUid = async (uid: string): Promise<string | null> => {
    try {
      const userDocRef = doc(db, "users", uid);
      const userDocSnap = await getDoc(userDocRef);
      if (userDocSnap.exists()) {
        return userDocSnap.data()?.username || uid; 
      }
      return uid; 
    } catch (error) {
      console.error("Error fetching username by UID:", error);
      return uid; 
    }
  };

  const createStore = async (storeName: string): Promise<Store | null> => {
    if (!user) {
      return null;
    }
    const actualUsername = user.email?.split('@')[0] ?? user.uid; 

    if (!storeName.trim()) {
      return null;
    }

    setLoadingStores(true);
    const joinCode = generateJoinCode();
    try {
      const newStoreRef = await addDoc(collection(db, 'stores'), {
        name: storeName.trim(),
        ownerId: user.uid,
        memberIds: [user.uid],
        memberUsernames: { [user.uid]: actualUsername }, 
        memberPermissions: {
          [user.uid]: defaultPermissions 
        },
        joinCode: joinCode,
        createdAt: serverTimestamp(),
      });
      
      const newStoreData: Store = {
        id: newStoreRef.id,
        name: storeName.trim(),
        ownerId: user.uid,
        memberIds: [user.uid],
        memberUsernames: { [user.uid]: actualUsername },
        memberPermissions: { [user.uid]: defaultPermissions },
        joinCode: joinCode,
        createdAt: new Date().toISOString(), 
      };

      await refreshStores(); 
      return newStoreData;
    } catch (error) {
      console.error("Error creating store:", error);
      toast({ title: "خطأ في إنشاء المتجر", description: (error as Error).message, variant: "destructive" });
      return null;
    } finally {
      setLoadingStores(false);
    }
  };

  const updateStoreName = async (storeId: string, newName: string): Promise<boolean> => {
    if (!user || !stores.find(s => s.id === storeId && s.ownerId === user.uid)) {
      toast({ title: "غير مصرح به", description: "لا يمكنك تعديل هذا المتجر.", variant: "destructive" });
      return false;
    }
    if (!newName.trim()) {
      return false;
    }
    try {
      const storeRef = doc(db, "stores", storeId);
      await updateDoc(storeRef, { name: newName.trim() });
      await refreshStores(); 
      return true;
    } catch (error) {
      console.error("Error updating store name:", error);
      toast({ title: "خطأ", description: `فشل تحديث اسم المتجر: ${(error as Error).message}`, variant: "destructive" });
      return false;
    }
  };

  const deleteStore = async (storeId: string): Promise<boolean> => {
     if (!user || !stores.find(s => s.id === storeId && s.ownerId === user.uid)) {
      toast({ title: "غير مصرح به", description: "لا يمكنك حذف هذا المتجر.", variant: "destructive" });
      return false;
    }
    try {
      const storeRef = doc(db, "stores", storeId);
      await deleteDoc(storeRef);
      
      if (activeStore && activeStore.id === storeId) {
        setActiveStore(null);
      }
      await refreshStores(); 
      return true;
    } catch (error) {
      console.error("Error deleting store:", error);
      toast({ title: "خطأ", description: `فشل حذف المتجر: ${(error as Error).message}`, variant: "destructive" });
      return false;
    }
  };
  
  const removeUserFromStore = async (storeId: string, userIdToRemove: string): Promise<boolean> => {
    if (!user) return false;
    const storeRef = doc(db, "stores", storeId);
    try {
      const storeSnap = await getDoc(storeRef);
      if (!storeSnap.exists()) {
        return false;
      }
      const storeData = storeSnap.data() as Store;
      if (storeData.ownerId !== user.uid) {
        toast({ title: "غير مصرح به", description: "فقط مالك المتجر يمكنه إزالة الأعضاء.", variant: "destructive" });
        return false;
      }
      if (userIdToRemove === user.uid) {
        return false;
      }

      const updates: {[key: string]: any} = {
        memberIds: arrayRemove(userIdToRemove),
        [`memberUsernames.${userIdToRemove}`]: deleteField(),
        [`memberPermissions.${userIdToRemove}`]: deleteField()
      };

      await updateDoc(storeRef, updates);
      await refreshStores();
      return true;
    } catch (error) {
      console.error("Error removing user from store:", error);
      toast({ title: "خطأ", description: `فشل إزالة العضو: ${(error as Error).message}`, variant: "destructive" });
      return false;
    }
  };

  const leaveStore = async (storeId: string): Promise<boolean> => {
    if (!user) {
      toast({ title: "خطأ", description: "يجب تسجيل الدخول لمغادرة المتجر.", variant: "destructive" });
      return false;
    }
    const storeRef = doc(db, "stores", storeId);
    try {
      const storeSnap = await getDoc(storeRef);
      if (!storeSnap.exists()) {
        toast({ title: "خطأ", description: "المتجر غير موجود.", variant: "destructive" });
        return false;
      }
      const storeData = storeSnap.data() as Store;

      if (storeData.ownerId === user.uid) {
        toast({ title: "خطأ", description: "لا يمكنك مغادرة متجر تملكه. يمكنك حذفه بدلاً من ذلك.", variant: "destructive" });
        return false;
      }
      if (!storeData.memberIds.includes(user.uid)) {
        toast({ title: "معلومة", description: "أنت لست عضواً في هذا المتجر.", variant: "default" });
        return false; // Or true if we consider "already left" a success
      }

      const updates: {[key: string]: any} = {
        memberIds: arrayRemove(user.uid),
        [`memberUsernames.${user.uid}`]: deleteField(),
        [`memberPermissions.${user.uid}`]: deleteField()
      };
      
      await updateDoc(storeRef, updates);

      if (activeStore && activeStore.id === storeId) {
        setActiveStore(null); 
      }
      await refreshStores();
      return true;
    } catch (error) {
      console.error("Error leaving store:", error);
      toast({ title: "خطأ", description: `فشل مغادرة المتجر: ${(error as Error).message}`, variant: "destructive" });
      return false;
    }
  };

  const updateMemberPermissions = async (storeId: string, memberId: string, permissions: Partial<StoreMemberPermissions>): Promise<boolean> => {
    if (!user) return false;
    const storeRef = doc(db, "stores", storeId);
    try {
      const storeSnap = await getDoc(storeRef);
      if (!storeSnap.exists()) throw new Error("المتجر غير موجود.");
      const storeData = storeSnap.data() as Store;

      if (storeData.ownerId !== user.uid) {
        toast({ title: "غير مصرح به", description: "فقط مالك المتجر يمكنه تعديل الصلاحيات.", variant: "destructive" });
        return false;
      }
      if (memberId === user.uid) {
        return false;
      }
      
      const currentMemberPermissions = storeData.memberPermissions?.[memberId] || defaultPermissions;
      const newEffectivePermissions = { ...currentMemberPermissions, ...permissions };
      
      await updateDoc(storeRef, {
        [`memberPermissions.${memberId}`]: newEffectivePermissions
      });
      await refreshStores(); 
      return true;
    } catch (error) {
      console.error("Error updating member permissions:", error);
      toast({ title: "خطأ", description: `فشل تحديث الصلاحيات: ${(error as Error).message}`, variant: "destructive" });
      return false;
    }
  };

  const joinStoreByCode = async (joinCodeInput: string): Promise<boolean> => {
    if (!user) {
      return false;
    }
    const actualUsername = user.email?.split('@')[0] ?? user.uid;

    if (!joinCodeInput.trim()) {
      return false;
    }

    setLoadingStores(true);
    try {
      const storesRef = collection(db, "stores");
      const q = query(storesRef, where("joinCode", "==", joinCodeInput.trim().toUpperCase()));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        toast({ title: "خطأ", description: "رمز الانضمام غير صحيح أو المتجر غير موجود.", variant: "destructive" });
        return false;
      }

      const storeDoc = querySnapshot.docs[0];
      const storeToJoin = { id: storeDoc.id, ...storeDoc.data() } as Store;

      if (storeToJoin.memberIds.includes(user.uid)) {
        setActiveStore(storeToJoin);
        router.push('/');
        return true;
      }
      
      const updatedMemberUsernames = {
        ...(storeToJoin.memberUsernames || {}),
        [user.uid]: actualUsername
      };
      const updatedMemberPermissions = {
        ...(storeToJoin.memberPermissions || {}),
        [user.uid]: defaultPermissions 
      };

      await updateDoc(doc(db, "stores", storeToJoin.id), {
        memberIds: arrayUnion(user.uid),
        memberUsernames: updatedMemberUsernames,
        memberPermissions: updatedMemberPermissions
      });

      await refreshStores(); 
      const joinedStoreFromList = stores.find(s => s.id === storeToJoin.id) || 
                                  (await getDoc(doc(db, "stores", storeToJoin.id))).data() as Store | undefined;
      if(joinedStoreFromList) setActiveStore(joinedStoreFromList);
      else setActiveStore(null); 
      
      router.push('/');
      return true;
    } catch (error) {
      console.error("Error joining store:", error);
      toast({ title: "خطأ في الانضمام للمتجر", description: (error as Error).message, variant: "destructive" });
      return false;
    } finally {
      setLoadingStores(false);
    }
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      loading, 
      stores,
      loadingStores,
      activeStore,
      currentUserPermissions,
      setActiveStore,
      loginWithEmail, 
      signupWithEmail, 
      logoutUser,
      createStore,
      updateStoreName,
      deleteStore,
      removeUserFromStore,
      updateMemberPermissions,
      leaveStore, // Added
      refreshStores,
      joinStoreByCode,
      fetchUsernameByUid
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

    