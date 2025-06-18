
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
import { doc, setDoc, serverTimestamp, collection, query, where, getDocs, orderBy, addDoc, Timestamp, updateDoc, arrayUnion, getDoc, deleteDoc, writeBatch, arrayRemove } from 'firebase/firestore';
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
    if (!store || !currentUserId) return defaultPermissions; // Default if no store or user
    if (store.ownerId === currentUserId) return defaultPermissions; // Owner has all permissions
    
    const userPerms = store.memberPermissions?.[currentUserId];
    return {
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
         // If user is logged in and on auth pages, redirect based on store status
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
      // fetchStoresForUser will be called by onAuthStateChanged, then redirect logic in useEffect handles it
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
        username: actualUsername, // Store the actual username
        email: constructedEmail, // The dummy email
        createdAt: serverTimestamp()
      });
      // fetchStoresForUser will be called by onAuthStateChanged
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
      // State will be cleared by onAuthStateChanged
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
        return userDocSnap.data()?.username || uid; // Fallback to UID if username not found
      }
      return uid; // Fallback to UID if doc not found
    } catch (error) {
      console.error("Error fetching username by UID:", error);
      return uid; // Fallback to UID on error
    }
  };

  const createStore = async (storeName: string): Promise<Store | null> => {
    if (!user) {
      toast({ title: "خطأ", description: "يجب أن تكون مسجلاً للدخول لإنشاء متجر.", variant: "destructive" });
      return null;
    }
    const actualUsername = user.email?.split('@')[0] ?? user.uid; // Get username from dummy email or UID

    if (!storeName.trim()) {
      toast({ title: "خطأ في الإدخال", description: "الرجاء إدخال اسم للمتجر.", variant: "destructive" });
      return null;
    }

    setLoadingStores(true);
    const joinCode = generateJoinCode();
    try {
      const newStoreRef = await addDoc(collection(db, 'stores'), {
        name: storeName.trim(),
        ownerId: user.uid,
        memberIds: [user.uid],
        memberUsernames: { [user.uid]: actualUsername }, // Store creator's username
        memberPermissions: {
          [user.uid]: defaultPermissions // Owner gets all permissions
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

      await refreshStores(); // This will set stores and activeStore correctly
      // setActiveStore(newStoreData); // refreshStores should handle this

      toast({ title: "نجاح", description: `تم إنشاء متجر "${storeName}" بنجاح!`, variant: "default" });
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
    if (!user || !activeStore || activeStore.id !== storeId || activeStore.ownerId !== user.uid) {
      toast({ title: "غير مصرح به", description: "لا يمكنك تعديل هذا المتجر.", variant: "destructive" });
      return false;
    }
    if (!newName.trim()) {
      toast({ title: "خطأ", description: "اسم المتجر لا يمكن أن يكون فارغًا.", variant: "destructive" });
      return false;
    }
    try {
      const storeRef = doc(db, "stores", storeId);
      await updateDoc(storeRef, { name: newName.trim() });
      await refreshStores(); // Refresh to get updated store list and active store
      toast({ title: "نجاح", description: "تم تحديث اسم المتجر بنجاح." });
      return true;
    } catch (error) {
      console.error("Error updating store name:", error);
      toast({ title: "خطأ", description: `فشل تحديث اسم المتجر: ${(error as Error).message}`, variant: "destructive" });
      return false;
    }
  };

  const deleteStore = async (storeId: string): Promise<boolean> => {
     if (!user || !activeStore || activeStore.id !== storeId || activeStore.ownerId !== user.uid) {
      // This check might be too restrictive if we allow deleting non-active stores.
      // For now, assume we are deleting the active store or one from a list where user is owner.
      const storeToDelete = stores.find(s => s.id === storeId);
      if (!storeToDelete || storeToDelete.ownerId !== user.uid) {
        toast({ title: "غير مصرح به", description: "لا يمكنك حذف هذا المتجر.", variant: "destructive" });
        return false;
      }
    }

    // TODO: Consider implications: what happens to items, orders, customers in this store?
    // For now, it just deletes the store document. A more robust solution would use Firebase Functions for cascading deletes.
    try {
      const storeRef = doc(db, "stores", storeId);
      await deleteDoc(storeRef);
      
      // If the deleted store was the active one, clear it.
      if (activeStore && activeStore.id === storeId) {
        setActiveStore(null);
      }
      await refreshStores(); // Refresh store list
      toast({ title: "نجاح", description: "تم حذف المتجر بنجاح." });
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
        toast({ title: "خطأ", description: "المتجر غير موجود.", variant: "destructive" });
        return false;
      }
      const storeData = storeSnap.data() as Store;
      if (storeData.ownerId !== user.uid) {
        toast({ title: "غير مصرح به", description: "فقط مالك المتجر يمكنه إزالة الأعضاء.", variant: "destructive" });
        return false;
      }
      if (userIdToRemove === user.uid) {
        toast({ title: "خطأ", description: "لا يمكنك إزالة نفسك كمالك للمتجر.", variant: "destructive" });
        return false;
      }

      const newMemberUsernames = {...storeData.memberUsernames};
      delete newMemberUsernames[userIdToRemove];
      
      const newMemberPermissions = {...storeData.memberPermissions};
      delete newMemberPermissions[userIdToRemove];

      await updateDoc(storeRef, {
        memberIds: arrayRemove(userIdToRemove),
        memberUsernames: newMemberUsernames,
        memberPermissions: newMemberPermissions
      });
      await refreshStores();
      toast({ title: "نجاح", description: "تمت إزالة العضو من المتجر." });
      return true;
    } catch (error) {
      console.error("Error removing user from store:", error);
      toast({ title: "خطأ", description: `فشل إزالة العضو: ${(error as Error).message}`, variant: "destructive" });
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
         toast({ title: "خطأ", description: "لا يمكن تعديل صلاحيات مالك المتجر.", variant: "destructive" });
        return false;
      }
      
      const newPermissions = {
        ...storeData.memberPermissions,
        [memberId]: {
          ...(storeData.memberPermissions?.[memberId] || defaultPermissions), // Start with defaults or existing
          ...permissions // Apply new partial permissions
        }
      };
      
      await updateDoc(storeRef, {
        [`memberPermissions.${memberId}`]: newPermissions[memberId]
      });
      await refreshStores(); // Refresh to update activeStore with new permissions if current user is affected (though unlikely here)
      toast({ title: "نجاح", description: "تم تحديث صلاحيات العضو." });
      return true;
    } catch (error) {
      console.error("Error updating member permissions:", error);
      toast({ title: "خطأ", description: `فشل تحديث الصلاحيات: ${(error as Error).message}`, variant: "destructive" });
      return false;
    }
  };

  const joinStoreByCode = async (joinCodeInput: string): Promise<boolean> => {
    if (!user) {
      toast({ title: "خطأ", description: "يجب تسجيل الدخول أولاً للانضمام لمتجر.", variant: "destructive" });
      return false;
    }
    const actualUsername = user.email?.split('@')[0] ?? user.uid;

    if (!joinCodeInput.trim()) {
      toast({ title: "خطأ", description: "الرجاء إدخال رمز الانضمام.", variant: "destructive" });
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
        toast({ title: "معلومة", description: "أنت عضو بالفعل في هذا المتجر.", variant: "default" });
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
        [user.uid]: defaultPermissions // New members get default full permissions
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
      else setActiveStore(null); // Fallback
      
      toast({ title: "نجاح", description: `لقد انضممت إلى متجر "${storeToJoin.name}" بنجاح!`, variant: "default" });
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
