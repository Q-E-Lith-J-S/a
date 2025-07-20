
'use client';

import type React from 'react';
import { createContext, useState, useEffect, useContext, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { auth, db, storage } from '@/lib/firebase';
import type { User as FirebaseUser } from 'firebase/auth'; 
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut 
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp, collection, query, where, getDocs, orderBy, addDoc, Timestamp, updateDoc, arrayUnion, getDoc, deleteDoc, writeBatch, arrayRemove, deleteField, runTransaction } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { useToast } from '@/hooks/use-toast';
import type { Store, StoreMemberPermissions, UserRole, Customer, CustomerFormData, TabKey, ApiKey } from '@/types';
import bcrypt from 'bcryptjs';

interface AuthContextType {
  user: FirebaseUser | null;
  loading: boolean;
  stores: Store[];
  loadingStores: boolean;
  activeStore: Store | null;
  activeUserCustomerId: string | null;
  currentUserRole: UserRole | null;
  currentUserPermissions: StoreMemberPermissions | null;
  setActiveStore: (store: Store | null) => void;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  signupWithEmail: (email: string, pass: string, username: string, fullName: string, phone: string) => Promise<void>;
  logoutUser: () => Promise<void>;
  createStore: (storeName: string, description: string, welcomeMessage: string) => Promise<Store | null>;
  updateStoreDetails: (storeId: string, details: { name: string; description: string; welcomeMessage: string; }) => Promise<boolean>;
  deleteStore: (storeId: string) => Promise<boolean>;
  removeUserFromStore: (storeId: string, userIdToRemove: string) => Promise<boolean>;
  assignUserRole: (storeId: string, memberId: string, role: UserRole) => Promise<boolean>;
  transferStoreOwnership: (storeId: string, newOwnerId: string) => Promise<boolean>;
  leaveStore: (storeId: string) => Promise<boolean>;
  refreshStores: () => Promise<void>;
  joinStoreByCode: (joinCode: string) => Promise<boolean>;
  fetchUsernameByUid: (uid: string) => Promise<string | null>;
  getCustomerIdForUser: (userId: string, storeId: string) => Promise<string | null>;
  getApiKeys: (storeId: string) => Promise<ApiKey[]>;
  generateApiKey: (storeId: string, keyName: string) => Promise<string | null>;
  deleteApiKey: (apiKeyId: string) => Promise<boolean>;
  uploadImage: (file: File, storeId: string) => Promise<string>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const ACTIVE_STORE_LS_KEY = 'activeLedgerStore';

const generateJoinCode = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

const getBasePermissionsForRole = (role: UserRole, isOwner: boolean = false): StoreMemberPermissions => {
  const allFalse: StoreMemberPermissions = {
    canViewOverview: false, canViewItems: false, canViewInventory: false, canViewSales: false, canViewCustomersTab: false,
    canUseAiChat: false,
    canAddItems: false, canEditItems: false, canDeleteItems: false, canSeePurchasePrices: false,
    canAddCustomers: false, canEditCustomers: false, canDeleteCustomers: false,
    canEditAllOrders: false, canDeleteAllOrders: false, canChangeOrderStatusForAll: false,
    canManageStoreSettings: false, canManageMembers: false, canAssignRoles: false, canTransferOwnership: false, canSeeJoinCode: false,
    canManageApiKeys: false,
  };

  if (isOwner) { // Owner gets all permissions
    return Object.keys(allFalse).reduce((acc, key) => {
      acc[key as keyof StoreMemberPermissions] = true;
      return acc;
    }, {} as StoreMemberPermissions);
  }

  // All roles can use the AI chat
  allFalse.canUseAiChat = true;

  switch (role) {
    case 'admin':
      return {
        ...allFalse,
        canViewOverview: true, canViewItems: true, canViewInventory: true, canViewSales: true, canViewCustomersTab: true,
        canAddItems: true, canEditItems: true, canDeleteItems: true, canSeePurchasePrices: true,
        canAddCustomers: true, canEditCustomers: true, canDeleteCustomers: true, 
        canEditAllOrders: true, canDeleteAllOrders: true, canChangeOrderStatusForAll: true,
        canManageStoreSettings: true, canManageMembers: true, canAssignRoles: true, canSeeJoinCode: true,
        canManageApiKeys: true,
      };
    case 'assistant':
      return {
        ...allFalse,
        canViewOverview: true, canViewItems: true, canViewInventory: true, canViewSales: true, canViewCustomersTab: true,
        canAddItems: true, canEditItems: true, canDeleteItems: false, canSeePurchasePrices: true,
        canAddCustomers: true, canEditCustomers: true, canDeleteCustomers: false,
        canEditAllOrders: true, canDeleteAllOrders: false, canChangeOrderStatusForAll: true,
      };
    case 'client':
      return {
        ...allFalse,
        canViewOverview: true, // Will be filtered data
        canViewItems: true,    // To see item details for orders
        canViewInventory: true,// To add orders
        canViewSales: true,    // Will be filtered data
        canSeePurchasePrices: false, 
      };
    default:
      return allFalse;
  }
};


export const AuthProvider: React.FC<{children: React.ReactNode}> = ({ children }) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [stores, setStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(true);
  const [activeStore, setActiveStoreState] = useState<Store | null>(null);
  const [activeUserCustomerId, setActiveUserCustomerId] = useState<string | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<UserRole | null>(null);
  const [currentUserPermissions, setCurrentUserPermissions] = useState<StoreMemberPermissions | null>(getBasePermissionsForRole('client'));
  
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  const deriveUserPermissions = useCallback((store: Store | null, currentUserId: string | null): StoreMemberPermissions => {
    if (!store || !currentUserId) return getBasePermissionsForRole('client');
    const isOwner = store.ownerId === currentUserId;
    if (isOwner) return getBasePermissionsForRole('owner', true); 
    const role = store.memberRoles?.[currentUserId] || 'client';
    return getBasePermissionsForRole(role, false);
  }, []);

  const getCustomerIdForUser = useCallback(async (userId: string, storeId: string): Promise<string | null> => {
    try {
        const q = query(collection(db, 'customers'), where('linkedUserId', '==', userId), where('storeId', '==', storeId));
        const querySnapshot = await getDocs(q);
        if (!querySnapshot.empty) {
            return querySnapshot.docs[0].id;
        }
        return null;
    } catch (error) {
        console.error("Error fetching customer ID for user:", error);
        return null;
    }
  }, []);

  const fetchStoresForUser = useCallback(async (firebaseUser: FirebaseUser) => {
    if (!firebaseUser) {
      setStores([]);
      setLoadingStores(false);
      setActiveStoreState(null);
      setActiveUserCustomerId(null);
      setCurrentUserRole(null);
      setCurrentUserPermissions(getBasePermissionsForRole('client'));
      return;
    }
    setLoadingStores(true);
    try {
      // **THE FIX IS HERE**: Simplified the query to remove orderBy.
      // This avoids the need for a composite index in Firestore.
      const storesCollectionRef = collection(db, 'stores');
      const q = query(storesCollectionRef, where('memberIds', 'array-contains', firebaseUser.uid));
      const querySnapshot = await getDocs(q);
      
      let userStores = querySnapshot.docs.map(docSnapshot => ({
        id: docSnapshot.id,
        ...docSnapshot.data(),
        createdAt: (docSnapshot.data().createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
      } as Store));

      // **THE FIX IS HERE**: Sorting is now done on the client-side.
      userStores.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      
      setStores(userStores);

      const storedActiveStoreId = localStorage.getItem(ACTIVE_STORE_LS_KEY);
      let currentActiveStore : Store | null = null;

      if (storedActiveStoreId) {
        const foundStore = userStores.find(s => s.id === storedActiveStoreId);
        if (foundStore) currentActiveStore = foundStore;
        else localStorage.removeItem(ACTIVE_STORE_LS_KEY); 
      }
      
      if (!currentActiveStore && userStores.length > 0) {
         currentActiveStore = userStores[0];
      }
      
      setActiveStoreState(currentActiveStore);
      if(currentActiveStore) localStorage.setItem(ACTIVE_STORE_LS_KEY, currentActiveStore.id);
      else localStorage.removeItem(ACTIVE_STORE_LS_KEY);
      
      const isOwner = currentActiveStore?.ownerId === firebaseUser.uid;
      const role = isOwner ? 'owner' : (currentActiveStore?.memberRoles?.[firebaseUser.uid] || 'client');
      setCurrentUserRole(role);
      setCurrentUserPermissions(deriveUserPermissions(currentActiveStore, firebaseUser.uid));
      
      if(currentActiveStore) {
        const customerId = await getCustomerIdForUser(firebaseUser.uid, currentActiveStore.id);
        setActiveUserCustomerId(customerId);
      } else {
        setActiveUserCustomerId(null);
      }

    } catch (error) {
      console.error("Error fetching stores:", error);
      // Added a more specific error message for index issues.
      if ((error as any).code === 'failed-precondition' || (error as any).message?.includes('index')) {
         toast({ 
           title: "🔴 مطلوب فهرس Firestore!", 
           description: `قاعدة البيانات تتطلب فهرسًا خاصًا لتشغيل هذا الاستعلام. الخطأ: ${(error as Error).message}`, 
           variant: "destructive", 
           duration: 30000 
          });
      } else {
        toast({ title: "خطأ في تحميل المتاجر", description: (error as Error).message, variant: "destructive" });
      }
      setStores([]);
    } finally {
      setLoadingStores(false);
    }
  }, [toast, deriveUserPermissions, getCustomerIdForUser]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await fetchStoresForUser(currentUser);
      } else {
        setStores([]);
        setActiveStoreState(null);
        setActiveUserCustomerId(null);
        setCurrentUserRole(null);
        setCurrentUserPermissions(getBasePermissionsForRole('client'));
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

  const setActiveStore = async (store: Store | null) => {
    setActiveStoreState(store);
    if (store && user) {
      localStorage.setItem(ACTIVE_STORE_LS_KEY, store.id);
      const isOwner = store.ownerId === user.uid;
      const role = isOwner ? 'owner' : (store.memberRoles?.[user.uid] || 'client');
      setCurrentUserRole(role);
      setCurrentUserPermissions(deriveUserPermissions(store, user.uid));
      const customerId = await getCustomerIdForUser(user.uid, store.id);
      setActiveUserCustomerId(customerId);
    } else {
      localStorage.removeItem(ACTIVE_STORE_LS_KEY);
      setCurrentUserRole(null);
      setCurrentUserPermissions(getBasePermissionsForRole('client'));
      setActiveUserCustomerId(null);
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
      let description = "حدث خطأ غير متوقع.";
      if (error.code === 'auth/configuration-not-found') description = "فشل المصادقة. تحقق من إعدادات Firebase.";
      else if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') description = "اسم المستخدم أو كلمة المرور غير صحيحة."
      else if (error.code === 'auth/invalid-email') description = `اسم المستخدم المدخل (${constructedEmail.split('@')[0]}) غير صالح.`;
      toast({ title: "خطأ في تسجيل الدخول", description, variant: "destructive" });
    }
  };

  const signupWithEmail = async (constructedEmail: string, pass: string, actualUsername: string, fullName: string, phone: string) => {
    try {
      if (!fullName.trim()) {
        toast({ title: "خطأ في الإدخال", description: "الرجاء إدخال الاسم الكامل.", variant: "destructive" }); return;
      }
      if (!phone.trim()) {
        toast({ title: "خطأ في الإدخال", description: "الرجاء إدخال رقم الهاتف.", variant: "destructive" }); return;
      }
      
      const userCredential = await createUserWithEmailAndPassword(auth, constructedEmail, pass);
      const firebaseUser = userCredential.user;
      
      await setDoc(doc(db, "users", firebaseUser.uid), { 
        username: actualUsername, 
        email: constructedEmail,
        fullName: fullName.trim(),
        phone: phone.trim(),
        createdAt: serverTimestamp() 
      });

    } catch (error: any) {
      console.error("Signup error", error);
      let description = "حدث خطأ غير متوقع.";
      if (error.code === 'auth/configuration-not-found') description = "فشل المصادقة. تحقق من إعدادات Firebase.";
      else if (error.code === 'auth/email-already-in-use') description = `اسم المستخدم '${actualUsername}' مسجل بالفعل.`
      else if (error.code === 'auth/weak-password') description = "كلمة المرور ضعيفة (6 أحرف على الأقل)."
      else if (error.code === 'auth/invalid-email') description = `اسم المستخدم (${actualUsername}) غير صالح. تأكد من عدم وجود مسافات أو رموز غير مسموح بها.`;
      toast({ title: "خطأ في إنشاء الحساب", description, variant: "destructive" });
    }
  };

  const logoutUser = async () => {
    try { await signOut(auth); router.push('/login'); }
    catch (error: any) { toast({ title: "خطأ في الخروج", description: error.message, variant: "destructive" });}
  };
  
  const fetchUsernameByUid = async (uid: string): Promise<string | null> => {
    try {
      const userDocSnap = await getDoc(doc(db, "users", uid));
      if (userDocSnap.exists()) {
        const userData = userDocSnap.data();
        return userData?.fullName || userData?.username || uid;
      }
      return uid;
    } catch (error) { 
      console.error("Error fetching username:", error); 
      return uid;
    }
  };
  
  const createStore = async (storeName: string, description: string, welcomeMessage: string): Promise<Store | null> => {
    if (!user) return null;
    
    if (!storeName.trim()) return null;
    setLoadingStores(true);
    const joinCode = generateJoinCode();
    const newStoreRef = doc(collection(db, 'stores'));
    
    try {
      const userDocSnap = await getDoc(doc(db, "users", user.uid));
      const userData = userDocSnap.data();
      const displayName = userData?.fullName || userData?.username || user.uid;
      const phone = userData?.phone || '';
      
      const newCustomerRef = doc(collection(db, 'customers'));
      await runTransaction(db, async (transaction) => {
        const storeData: Omit<Store, 'id' | 'createdAt'> & { createdAt: any } = {
          name: storeName.trim(),
          description: description.trim(),
          welcomeMessage: welcomeMessage.trim(),
          ownerId: user.uid,
          memberIds: [user.uid],
          memberUsernames: { [user.uid]: displayName },
          memberRoles: { [user.uid]: 'owner' },
          joinCode: joinCode,
          createdAt: serverTimestamp(),
        };

        const customerData: Partial<CustomerFormData> & { storeId: string, linkedUserId: string, createdAt: any, status: string, name: string } = {
          name: displayName,
          phone: phone,
          status: 'نشط',
          storeId: newStoreRef.id,
          linkedUserId: user.uid,
          createdAt: serverTimestamp(),
        };

        transaction.set(newStoreRef, storeData);
        transaction.set(newCustomerRef, customerData);
      });

      await refreshStores();
      const createdStoreDoc = await getDoc(newStoreRef);
      if (createdStoreDoc.exists()) {
        const newStoreWithId = { id: newStoreRef.id, ...createdStoreDoc.data() } as Store;
        await setActiveStore(newStoreWithId);
        return newStoreWithId;
      }
      return null;
    } catch (error) {
      console.error("Error creating store:", error);
      toast({ title: "خطأ في إنشاء المتجر", description: (error as Error).message, variant: "destructive" });
      return null;
    } finally {
      setLoadingStores(false);
    }
  };

  const updateStoreDetails = async (storeId: string, details: { name: string, description: string, welcomeMessage: string }): Promise<boolean> => {
    if (!user) return false;
    const store = stores.find(s => s.id === storeId);
    if (!store) return false;
    const permissions = deriveUserPermissions(store, user.uid);
    if (!permissions.canManageStoreSettings) {
      toast({ title: "غير مصرح به", description: "ليس لديك صلاحية لتعديل هذا المتجر.", variant: "destructive" }); return false;
    }
    if (!details.name.trim()) return false;
    try {
      await updateDoc(doc(db, "stores", storeId), { 
        name: details.name.trim(),
        description: details.description.trim(),
        welcomeMessage: details.welcomeMessage.trim(),
      });
      await refreshStores(); return true;
    } catch (error) {
      toast({ title: "خطأ", description: `فشل تحديث تفاصيل المتجر: ${(error as Error).message}`, variant: "destructive" }); return false;
    }
  };

  const deleteStore = async (storeId: string): Promise<boolean> => {
     if (!user) return false;
     const store = stores.find(s => s.id === storeId);
     if (!store || store.ownerId !== user.uid) {
      toast({ title: "غير مصرح به", description: "فقط مالك المتجر يمكنه حذفه.", variant: "destructive" }); return false;
    }
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, "stores", storeId));
      await batch.commit();
      if (activeStore && activeStore.id === storeId) setActiveStore(null);
      await refreshStores(); return true;
    } catch (error) {
      toast({ title: "خطأ", description: `فشل حذف المتجر: ${(error as Error).message}`, variant: "destructive" }); return false;
    }
  };
  
  const removeUserFromStore = async (storeId: string, userIdToRemove: string): Promise<boolean> => {
    if (!user) return false;
    const storeRef = doc(db, "stores", storeId);
    try {
      const storeSnap = await getDoc(storeRef);
      if (!storeSnap.exists()) return false;
      const storeData = storeSnap.data() as Store;
      const permissions = deriveUserPermissions(storeData, user.uid);

      if (!permissions.canManageMembers) {
        toast({ title: "غير مصرح به", description: "ليس لديك صلاحية لإدارة الأعضاء.", variant: "destructive" }); return false;
      }
      if (userIdToRemove === storeData.ownerId) {
         toast({ title: "خطأ", description: "لا يمكن إزالة مالك المتجر.", variant: "destructive" }); return false;
      }

      const updates: {[key: string]: any} = {
        memberIds: arrayRemove(userIdToRemove),
        [`memberUsernames.${userIdToRemove}`]: deleteField(),
        [`memberRoles.${userIdToRemove}`]: deleteField(),
      };
      await updateDoc(storeRef, updates);
      await refreshStores(); return true;
    } catch (error) {
      toast({ title: "خطأ", description: `فشل إزالة العضو: ${(error as Error).message}`, variant: "destructive" }); return false;
    }
  };

  const leaveStore = async (storeId: string): Promise<boolean> => {
    if (!user) { toast({ title: "خطأ", description: "يجب تسجيل الدخول.", variant: "destructive" }); return false; }
    const storeRef = doc(db, "stores", storeId);
    try {
      const storeSnap = await getDoc(storeRef);
      if (!storeSnap.exists()) { toast({ title: "خطأ", description: "المتجر غير موجود.", variant: "destructive" }); return false; }
      const storeData = storeSnap.data() as Store;
      if (storeData.ownerId === user.uid) {
        toast({ title: "خطأ", description: "لا يمكنك مغادرة متجر تملكه. يمكنك حذفه.", variant: "destructive" }); return false;
      }
      if (!storeData.memberIds.includes(user.uid)) {
        toast({ title: "معلومة", description: "أنت لست عضواً.", variant: "default" }); return false;
      }
      const updates: {[key: string]: any} = {
        memberIds: arrayRemove(user.uid),
        [`memberUsernames.${user.uid}`]: deleteField(),
        [`memberRoles.${user.uid}`]: deleteField(),
      };
      await updateDoc(storeRef, updates);
      if (activeStore && activeStore.id === storeId) setActiveStore(null); 
      await refreshStores(); return true;
    } catch (error) {
      toast({ title: "خطأ", description: `فشل مغادرة المتجر: ${(error as Error).message}`, variant: "destructive" }); return false;
    }
  };

  const assignUserRole = async (storeId: string, memberId: string, role: UserRole): Promise<boolean> => {
    if (!user) return false;
    const storeRef = doc(db, "stores", storeId);
    try {
        const storeSnap = await getDoc(storeRef);
        if (!storeSnap.exists()) throw new Error("المتجر غير موجود.");
        const storeData = storeSnap.data() as Store;
        const permissions = deriveUserPermissions(storeData, user.uid);

        if (!permissions.canAssignRoles) {
            toast({ title: "غير مصرح به", description: "ليس لديك صلاحية لتعيين الأدوار.", variant: "destructive" });
            return false;
        }
        if (memberId === storeData.ownerId && role !== 'owner') {
             toast({ title: "خطأ", description: "لا يمكن تغيير دور مالك المتجر إلا من خلال نقل الملكية.", variant: "destructive" });
             return false;
        }
        if (role === 'owner' && memberId !== storeData.ownerId) {
            toast({ title: "خطأ", description: "لتغيير المالك، استخدم خاصية نقل الملكية.", variant: "destructive" });
            return false;
        }

        await updateDoc(storeRef, {
            [`memberRoles.${memberId}`]: role
        });
        await refreshStores();
        if (activeStore && activeStore.id === storeId && memberId === user.uid) {
            const updatedStores = stores.map(s => s.id === storeId ? { ...s, memberRoles: { ...s.memberRoles, [memberId]: role } } : s);
            const updatedStore = updatedStores.find(s => s.id === storeId);
            if(updatedStore) {
                 await setActiveStore(updatedStore);
            }
        }
        return true;
    } catch (error) {
        console.error("Error assigning role:", error);
        toast({ title: "خطأ", description: `فشل تعيين الدور: ${(error as Error).message}`, variant: "destructive" });
        return false;
    }
  };
  
  const transferStoreOwnership = async (storeId: string, newOwnerId: string): Promise<boolean> => {
    toast({ title: "ميزة قيد التطوير", description: "نقل ملكية المتجر سيتم إضافته لاحقًا.", variant: "default"});
    return false;
  };

  const joinStoreByCode = async (joinCodeInput: string): Promise<boolean> => {
    if (!user) return false;
    
    setLoadingStores(true);
    try {
      const storesRef = collection(db, "stores");
      const q = query(storesRef, where("joinCode", "==", joinCodeInput.trim().toUpperCase()));
      const querySnapshot = await getDocs(q);
      if (querySnapshot.empty) {
        toast({ title: "خطأ", description: "رمز الانضمام غير صحيح.", variant: "destructive" }); return false;
      }
      const storeDoc = querySnapshot.docs[0];
      const storeToJoin = { id: storeDoc.id, ...storeDoc.data() } as Store;

      if (storeToJoin.memberIds.includes(user.uid)) {
        await setActiveStore(storeToJoin); router.push('/'); return true;
      }

      // --- All reads first ---
      const userDocSnap = await getDoc(doc(db, "users", user.uid));
      const userData = userDocSnap.data();
      const displayName = userData?.fullName || userData?.username || user.uid;
      const phone = userData?.phone || '';

      const customersColRef = collection(db, 'customers');
      const customerQuery = query(customersColRef, where('linkedUserId', '==', user.uid), where('storeId', '==', storeToJoin.id));
      const customerSnapshot = await getDocs(customerQuery);
      const customerExists = !customerSnapshot.empty;
      
      await runTransaction(db, async (transaction) => {
        const storeRef = doc(db, "stores", storeToJoin.id);
        const storeSnap = await transaction.get(storeRef);
        if (!storeSnap.exists()) throw new Error("المتجر لم يعد موجودًا.");
        
        // --- All writes next ---
        const currentStoreData = storeSnap.data() as Store;
        const updatedMemberUsernames = { ...(currentStoreData.memberUsernames || {}), [user.uid]: displayName };
        const updatedMemberRoles = { ...(currentStoreData.memberRoles || {}), [user.uid]: 'client' as UserRole };

        transaction.update(storeRef, {
            memberIds: arrayUnion(user.uid),
            memberUsernames: updatedMemberUsernames,
            memberRoles: updatedMemberRoles,
        });

        if (!customerExists) {
            const newCustomerRef = doc(collection(db, 'customers'));
            const customerData: Partial<CustomerFormData> & { storeId: string, linkedUserId: string, createdAt: any, status: string, name: string, phone: string } = {
                name: displayName,
                phone: phone,
                status: 'نشط',
                storeId: storeToJoin.id,
                linkedUserId: user.uid,
                createdAt: serverTimestamp(),
            };
            transaction.set(newCustomerRef, customerData);
        }
      });

      await refreshStores();
      const joinedStoreDoc = await getDoc(doc(db, "stores", storeToJoin.id));
      if (joinedStoreDoc.exists()) {
          const joinedStoreData = { id: joinedStoreDoc.id, ...joinedStoreDoc.data() } as Store;
          await setActiveStore(joinedStoreData);
          router.push('/');
      }
      return true;
    } catch (error) {
      console.error("Error joining store:", error);
      toast({ title: "خطأ في الانضمام", description: (error as Error).message, variant: "destructive" }); return false;
    } finally {
      setLoadingStores(false);
    }
  };

  const getApiKeys = async (storeId: string): Promise<ApiKey[]> => {
    if (!user) return [];
    try {
        const q = query(collection(db, "apiKeys"), where("storeId", "==", storeId), orderBy("createdAt", "desc"));
        const querySnapshot = await getDocs(q);
        return querySnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as ApiKey));
    } catch (error) {
        console.error("Error fetching API keys:", error);
        toast({ title: "خطأ", description: "فشل جلب مفاتيح API.", variant: "destructive" });
        return [];
    }
  };

  const generateApiKey = async (storeId: string, keyName: string): Promise<string | null> => {
    if (!user) return null;
    const permissions = currentUserPermissions;
    if (!permissions?.canManageApiKeys) {
      toast({ title: "غير مصرح به", description: "ليس لديك صلاحية لإنشاء مفاتيح API.", variant: "destructive" });
      return null;
    }

    const newKey = `sk_${(Date.now().toString(36) + Math.random().toString(36).substring(2)).slice(0, 32)}`; // Simple unique key
    const salt = await bcrypt.genSalt(10);
    const keyHash = await bcrypt.hash(newKey, salt);

    const apiKeyData = {
        name: keyName,
        keyHash,
        storeId,
        firstChars: newKey.substring(0, 6),
        createdAt: serverTimestamp(),
        createdBy: user.uid
    };

    try {
        const newDocRef = await addDoc(collection(db, "apiKeys"), apiKeyData);
        const newKeyDataWithId = { ...apiKeyData, id: newDocRef.id, createdAt: new Date().toISOString() } as ApiKey;

        // Manually add to local state to avoid re-fetch latency
        const updatedKeys = await getApiKeys(storeId);
        // setKeys is not a function here, this should be handled in the component that calls this
        // but since we are not in a component, we just rely on the parent component refetching

        toast({ title: "تم إنشاء المفتاح بنجاح", description: "انسخ المفتاح الآن، لن تتمكن من رؤيته مرة أخرى." });
        return newKey;
    } catch (error) {
        console.error("Error generating API key:", error);
        toast({ title: "خطأ", description: "فشل إنشاء مفتاح API.", variant: "destructive" });
        return null;
    }
  };

  const deleteApiKey = async (apiKeyId: string): Promise<boolean> => {
    if (!user) return false;
    const permissions = currentUserPermissions;
    if (!permissions?.canManageApiKeys) {
        toast({ title: "غير مصرح به", description: "ليس لديك صلاحية لحذف مفاتيح API.", variant: "destructive" });
        return false;
    }
    try {
        await deleteDoc(doc(db, "apiKeys", apiKeyId));
        toast({ title: "نجاح", description: "تم حذف مفتاح API بنجاح." });
        return true;
    } catch (error) {
        console.error("Error deleting API key:", error);
        toast({ title: "خطأ", description: "فشل حذف مفتاح API.", variant: "destructive" });
        return false;
    }
  };

  const uploadImage = async (file: File, storeId: string): Promise<string> => {
    console.log('[uploadImage] Function started for file:', file.name);
    if (!user) {
        console.error('[uploadImage] Pre-check failed: User not authenticated.');
        toast({ title: "🔴 فشل رفع الصورة!", description: "يجب تسجيل الدخول لرفع الصور.", variant: "destructive", duration: 15000 });
        throw new Error("User not authenticated for image upload.");
    }
    const uniqueFileName = `${Date.now()}-${Math.round(Math.random() * 1E9)}-${file.name}`;
    const storageRef = ref(storage, `stores/${storeId}/items/${uniqueFileName}`);
    
    try {
        console.log(`[uploadImage] Attempting to upload to path: ${storageRef.fullPath}`);
        await uploadBytes(storageRef, file);
        
        console.log('[uploadImage] Upload successful. Getting download URL.');
        const downloadURL = await getDownloadURL(storageRef);
        
        console.log('[uploadImage] Download URL obtained:', downloadURL);
        return downloadURL;
    } catch (uploadError: any) {
        console.error("[uploadImage] CRITICAL ERROR during image upload:", uploadError);
        toast({
            title: "🔴 فشل رفع الصورة إلى التخزين!",
            description: `فشل الرفع. تحقق من قواعد أمان Storage في Firebase Console. الخطأ: ${uploadError.code || uploadError.message}`,
            variant: "destructive",
            duration: 15000 
        });
        throw uploadError; // Re-throw the error to be caught by the calling function
    }
  };


  return (
    <AuthContext.Provider value={{ 
      user, loading, stores, loadingStores, activeStore, activeUserCustomerId, currentUserRole, currentUserPermissions,
      setActiveStore, loginWithEmail, signupWithEmail, logoutUser, createStore,
      updateStoreDetails, deleteStore, removeUserFromStore, 
      assignUserRole, transferStoreOwnership, leaveStore, refreshStores, joinStoreByCode, fetchUsernameByUid, getCustomerIdForUser,
      getApiKeys, generateApiKey, deleteApiKey,
      uploadImage
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
