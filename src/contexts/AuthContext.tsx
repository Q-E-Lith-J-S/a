
'use client';

import type React from 'react';
import { createContext, useState, useEffect, useContext, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import type { User as FirebaseUser } from 'firebase/auth'; 
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut 
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp, collection, query, where, getDocs, orderBy, addDoc, Timestamp, updateDoc, arrayUnion, getDoc, deleteDoc, writeBatch, arrayRemove, deleteField, runTransaction } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import type { Store, StoreMemberPermissions, UserRole, Customer, CustomerFormData, TabKey } from '@/types';

interface AuthContextType {
  user: FirebaseUser | null;
  loading: boolean;
  stores: Store[];
  loadingStores: boolean;
  activeStore: Store | null;
  currentUserRole: UserRole | null; // Current user's role in activeStore
  currentUserPermissions: StoreMemberPermissions | null;
  setActiveStore: (store: Store | null) => void;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  signupWithEmail: (email: string, pass: string, username: string) => Promise<void>;
  logoutUser: () => Promise<void>;
  createStore: (storeName: string) => Promise<Store | null>;
  updateStoreName: (storeId: string, newName: string) => Promise<boolean>;
  deleteStore: (storeId: string) => Promise<boolean>;
  removeUserFromStore: (storeId: string, userIdToRemove: string) => Promise<boolean>;
  updateMemberPermissions: (storeId: string, memberId: string, permissions: Partial<StoreMemberPermissions>) => Promise<boolean>; // Might be less used
  assignUserRole: (storeId: string, memberId: string, role: UserRole) => Promise<boolean>;
  transferStoreOwnership: (storeId: string, newOwnerId: string) => Promise<boolean>;
  leaveStore: (storeId: string) => Promise<boolean>;
  refreshStores: () => Promise<void>;
  joinStoreByCode: (joinCode: string) => Promise<boolean>;
  fetchUsernameByUid: (uid: string) => Promise<string | null>;
  getCustomerIdForUser: (userId: string, storeId: string) => Promise<string | null>;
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

// Default permissions for a new member (client role)
const getBasePermissionsForRole = (role: UserRole, isOwner: boolean = false): StoreMemberPermissions => {
  const allFalse: StoreMemberPermissions = {
    canViewOverview: false, canViewItems: false, canViewInventory: false, canViewSales: false, canViewCustomersTab: false,
    canAddItems: false, canEditItems: false, canDeleteItems: false, canSeePurchasePrices: false,
    canAddCustomers: false, canEditCustomers: false, canDeleteCustomers: false,
    canEditAllOrders: false, canDeleteAllOrders: false, canChangeOrderStatusForAll: false,
    canManageStoreSettings: false, canManageMembers: false, canAssignRoles: false, canTransferOwnership: false, canSeeJoinCode: false,
  };

  if (isOwner) {
    return {
      canViewOverview: true, canViewItems: true, canViewInventory: true, canViewSales: true, canViewCustomersTab: true,
      canAddItems: true, canEditItems: true, canDeleteItems: true, canSeePurchasePrices: true,
      canAddCustomers: true, canEditCustomers: true, canDeleteCustomers: true,
      canEditAllOrders: true, canDeleteAllOrders: true, canChangeOrderStatusForAll: true,
      canManageStoreSettings: true, canManageMembers: true, canAssignRoles: true, canTransferOwnership: true, canSeeJoinCode: true,
    };
  }

  switch (role) {
    case 'owner': // Should be caught by isOwner, but for completeness
      return getBasePermissionsForRole('owner', true);
    case 'admin':
      return {
        ...allFalse,
        canViewOverview: true, canViewItems: true, canViewInventory: true, canViewSales: true, canViewCustomersTab: true,
        canAddItems: true, canEditItems: true, canDeleteItems: true, canSeePurchasePrices: true,
        canAddCustomers: true, canEditCustomers: true, canDeleteCustomers: true, // Cannot delete owner customer record
        canEditAllOrders: true, canDeleteAllOrders: true, canChangeOrderStatusForAll: true,
        canManageStoreSettings: true, canManageMembers: true, canAssignRoles: true, canSeeJoinCode: true,
      };
    case 'assistant':
      return {
        ...allFalse,
        canViewOverview: true, canViewItems: true, canViewInventory: true, canViewSales: true, canViewCustomersTab: true,
        canAddItems: true, canEditItems: true, canSeePurchasePrices: true,
        canAddCustomers: true, canEditCustomers: true,
        canEditAllOrders: true, canChangeOrderStatusForAll: true, // Can edit orders, maybe change status
      };
    case 'client':
      return {
        ...allFalse,
        canViewOverview: true, // Will be filtered data
        canViewItems: true, // To see item details for orders
        canViewInventory: true, // To add orders
        canViewSales: true, // Will be filtered data
        // canSeePurchasePrices: false, // Explicitly false for clients in inventory view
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
  const [currentUserRole, setCurrentUserRole] = useState<UserRole | null>(null);
  const [currentUserPermissions, setCurrentUserPermissions] = useState<StoreMemberPermissions | null>(getBasePermissionsForRole('client'));
  
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  const deriveUserPermissions = useCallback((store: Store | null, currentUserId: string | null): StoreMemberPermissions => {
    if (!store || !currentUserId) return getBasePermissionsForRole('client'); // Default to most restrictive
    
    const userRole = store.memberRoles?.[currentUserId] || 'client'; // Default to client if role not found
    const isOwner = store.ownerId === currentUserId;
    
    // Start with base permissions for the role
    let permissions = getBasePermissionsForRole(userRole, isOwner);

    // Apply fine-grained overrides if they exist (though role-based is primary now)
    const fineGrainedOverrides = store.memberPermissions?.[currentUserId];
    if (fineGrainedOverrides) {
      permissions = { ...permissions, ...fineGrainedOverrides };
    }
    
    return permissions;
  }, []);


  const fetchStoresForUser = useCallback(async (firebaseUser: FirebaseUser) => {
    if (!firebaseUser) {
      setStores([]);
      setLoadingStores(false);
      setActiveStoreState(null);
      setCurrentUserRole(null);
      setCurrentUserPermissions(getBasePermissionsForRole('client'));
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
        if (foundStore) currentActiveStore = foundStore;
        else localStorage.removeItem(ACTIVE_STORE_LS_KEY); 
      }
      
      if (!currentActiveStore && userStores.length > 0) {
         currentActiveStore = userStores[0]; // Default to first store if no active one or stored one is invalid
      }
      
      setActiveStoreState(currentActiveStore);
      if(currentActiveStore) localStorage.setItem(ACTIVE_STORE_LS_KEY, currentActiveStore.id);
      else localStorage.removeItem(ACTIVE_STORE_LS_KEY);
      
      const role = currentActiveStore?.memberRoles?.[firebaseUser.uid] || null;
      setCurrentUserRole(role);
      setCurrentUserPermissions(deriveUserPermissions(currentActiveStore, firebaseUser.uid));

    } catch (error) {
      console.error("Error fetching stores:", error);
      if ((error as any).code === 'failed-precondition') {
         toast({ title: "خطأ في الفهرس", description: `يرجى إنشاء الفهرس المطلوب في Firebase. تفاصيل: ${(error as Error).message}`, variant: "destructive", duration: 15000 });
      } else {
        toast({ title: "خطأ في تحميل المتاجر", description: (error as Error).message, variant: "destructive" });
      }
      setStores([]);
    } finally {
      setLoadingStores(false);
    }
  }, [toast, deriveUserPermissions]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await fetchStoresForUser(currentUser);
      } else {
        setStores([]);
        setActiveStoreState(null);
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

  const setActiveStore = (store: Store | null) => {
    setActiveStoreState(store);
    if (store && user) {
      localStorage.setItem(ACTIVE_STORE_LS_KEY, store.id);
      const role = store.memberRoles?.[user.uid] || null;
      setCurrentUserRole(role);
      setCurrentUserPermissions(deriveUserPermissions(store, user.uid));
    } else {
      localStorage.removeItem(ACTIVE_STORE_LS_KEY);
      setCurrentUserRole(null);
      setCurrentUserPermissions(getBasePermissionsForRole('client'));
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

  const signupWithEmail = async (constructedEmail: string, pass: string, actualUsername: string) => {
    try {
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(actualUsername)) {
        toast({ title: "خطأ في اسم المستخدم", description: "اسم المستخدم يجب أن يتكون من 3-20 حرفًا/رقمًا/شرطة سفلية.", variant: "destructive" }); return;
      }
      const userCredential = await createUserWithEmailAndPassword(auth, constructedEmail, pass);
      const firebaseUser = userCredential.user;
      await setDoc(doc(db, "users", firebaseUser.uid), { username: actualUsername, email: constructedEmail, createdAt: serverTimestamp() });
    } catch (error: any) {
      console.error("Signup error", error);
      let description = "حدث خطأ غير متوقع.";
      if (error.code === 'auth/configuration-not-found') description = "فشل المصادقة. تحقق من إعدادات Firebase.";
      else if (error.code === 'auth/email-already-in-use') description = `اسم المستخدم '${actualUsername}' مسجل بالفعل.`
      else if (error.code === 'auth/weak-password') description = "كلمة المرور ضعيفة (6 أحرف على الأقل)."
      else if (error.code === 'auth/invalid-email') description = `اسم المستخدم (${actualUsername}) غير صالح.`;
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
      return userDocSnap.exists() ? userDocSnap.data()?.username || uid : uid; 
    } catch (error) { console.error("Error fetching username:", error); return uid; }
  };

  const getCustomerIdForUser = async (userId: string, storeId: string): Promise<string | null> => {
    try {
        const q = query(collection(db, 'customers'), where('linkedUserId', '==', userId), where('storeId', '==', storeId));
        const querySnapshot = await getDocs(q);
        if (!querySnapshot.empty) {
            return querySnapshot.docs[0].id;
        }
        return null;
    } catch (error) {
        console.error("Error fetching customer ID for user:", error);
        toast({ title: "خطأ", description: "لم يتم العثور على سجل عميل مطابق للمستخدم.", variant: "destructive" });
        return null;
    }
  };
  
  const createOrGetCustomerForUser = async (
    transaction: any, // Firestore Transaction
    userId: string,
    username: string,
    storeId: string,
    storeOwnerId: string
  ): Promise<string> => {
    const customersColRef = collection(db, 'customers');
    const q = query(customersColRef, where('linkedUserId', '==', userId), where('storeId', '==', storeId));
    const snapshot = await transaction.get(q);

    if (!snapshot.empty) {
      return snapshot.docs[0].id; // Customer already exists
    } else {
      // Create new customer
      const newCustomerRef = doc(collection(db, 'customers'));
      const customerData: Partial<CustomerFormData> & { storeId: string, linkedUserId: string, createdAt: any, status: string } = {
        name: username,
        phone: '', // Users may not have phone numbers initially, or we may need a separate field
        status: 'نشط', // Default status
        storeId: storeId,
        linkedUserId: userId,
        createdAt: serverTimestamp(),
      };
      transaction.set(newCustomerRef, customerData);
      return newCustomerRef.id;
    }
  };


  const createStore = async (storeName: string): Promise<Store | null> => {
    if (!user) return null;
    const actualUsername = user.email?.split('@')[0] ?? user.uid; 
    if (!storeName.trim()) return null;
    setLoadingStores(true);
    const joinCode = generateJoinCode();
    try {
      const newStoreRef = doc(collection(db, 'stores')); // Get ref first for transaction
      
      await runTransaction(db, async (transaction) => {
        // 1. Create the store document
        const storeData: Omit<Store, 'id' | 'createdAt'> & { createdAt: any } = {
            name: storeName.trim(),
            ownerId: user.uid,
            memberIds: [user.uid],
            memberUsernames: { [user.uid]: actualUsername },
            memberRoles: { [user.uid]: 'owner' },
            // memberPermissions: { [user.uid]: getBasePermissionsForRole('owner', true) }, // Permissions derived by role
            joinCode: joinCode,
            createdAt: serverTimestamp(),
        };
        transaction.set(newStoreRef, storeData);

        // 2. Create a customer record for the owner in this new store
        await createOrGetCustomerForUser(transaction, user.uid, actualUsername, newStoreRef.id, user.uid);
      });

      await refreshStores();
      // Find the newly created store in the refreshed list to set it active
      const createdStore = stores.find(s => s.name === storeName.trim() && s.ownerId === user.uid && s.joinCode === joinCode) || 
                           (await getDoc(newStoreRef)).data() as Store | undefined;
      if (createdStore) {
        setActiveStore({ ...createdStore, id: newStoreRef.id }); // Ensure ID is set
        return { ...createdStore, id: newStoreRef.id };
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

  const updateStoreName = async (storeId: string, newName: string): Promise<boolean> => {
    if (!user) return false;
    const store = stores.find(s => s.id === storeId);
    if (!store) return false;
    const permissions = deriveUserPermissions(store, user.uid);
    if (!permissions.canManageStoreSettings) {
      toast({ title: "غير مصرح به", description: "ليس لديك صلاحية لتعديل هذا المتجر.", variant: "destructive" }); return false;
    }
    if (!newName.trim()) return false;
    try {
      await updateDoc(doc(db, "stores", storeId), { name: newName.trim() });
      await refreshStores(); return true;
    } catch (error) {
      toast({ title: "خطأ", description: `فشل تحديث اسم المتجر: ${(error as Error).message}`, variant: "destructive" }); return false;
    }
  };

  const deleteStore = async (storeId: string): Promise<boolean> => {
     if (!user) return false;
     const store = stores.find(s => s.id === storeId);
     if (!store || store.ownerId !== user.uid) {
      toast({ title: "غير مصرح به", description: "فقط مالك المتجر يمكنه حذفه.", variant: "destructive" }); return false;
    }
    try {
      // Add deletion of related data (customers, items, orders for this store) in a batch
      const batch = writeBatch(db);
      batch.delete(doc(db, "stores", storeId));
      // TODO: Query and delete all items, orders, customers related to this storeId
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
        // [`memberPermissions.${userIdToRemove}`]: deleteField(), // Fine-grained permissions might be removed too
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
        // If active store and current user's role changed, update permissions
        if (activeStore && activeStore.id === storeId && memberId === user.uid) {
            const updatedStore = stores.find(s => s.id === storeId) || await getDoc(storeRef).then(s => s.data() as Store);
            if(updatedStore) {
                 setActiveStore(updatedStore); // This will re-trigger permission calculation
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
    // Implementation is complex: check current owner, new owner exists as member,
    // update ownerId, demote old owner role, promote new owner role, update customer records if necessary.
    // For now, returning false.
    toast({ title: "ميزة قيد التطوير", description: "نقل ملكية المتجر سيتم إضافته لاحقًا.", variant: "default"});
    return false;
  };


  const updateMemberPermissions = async (storeId: string, memberId: string, permissionsToUpdate: Partial<StoreMemberPermissions>): Promise<boolean> => {
    // This function might be less used now as roles are primary.
    // It could be used for very specific overrides if needed.
    // For now, let's assume roles are sufficient.
    // toast({ title: "ملاحظة", description: "تحديث الصلاحيات الدقيقة يتم الآن بشكل أساسي عبر الأدوار.", variant: "default"});
    return true;
  };

  const joinStoreByCode = async (joinCodeInput: string): Promise<boolean> => {
    if (!user) return false;
    const actualUsername = user.email?.split('@')[0] ?? user.uid;
    if (!joinCodeInput.trim()) return false;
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
        setActiveStore(storeToJoin); router.push('/'); return true;
      }
      
      await runTransaction(db, async (transaction) => {
        const storeRefTransaction = doc(db, "stores", storeToJoin.id);
        // Ensure store still exists
        const storeSnapTransaction = await transaction.get(storeRefTransaction);
        if (!storeSnapTransaction.exists()) throw new Error("المتجر لم يعد موجودًا.");
        
        const currentStoreData = storeSnapTransaction.data() as Store;

        const updatedMemberUsernames = { ...(currentStoreData.memberUsernames || {}), [user.uid]: actualUsername };
        const updatedMemberRoles = { ...(currentStoreData.memberRoles || {}), [user.uid]: 'client' as UserRole }; // Default new members to 'client'

        transaction.update(storeRefTransaction, {
            memberIds: arrayUnion(user.uid),
            memberUsernames: updatedMemberUsernames,
            memberRoles: updatedMemberRoles,
        });
        // Create a customer record for the joining user in this store
        await createOrGetCustomerForUser(transaction, user.uid, actualUsername, storeToJoin.id, storeToJoin.ownerId);
      });

      await refreshStores(); 
      const joinedStoreFromList = stores.find(s => s.id === storeToJoin.id) || 
                                  (await getDoc(doc(db, "stores", storeToJoin.id))).data() as Store | undefined;
      setActiveStore(joinedStoreFromList || null);
      router.push('/'); return true;
    } catch (error) {
      console.error("Error joining store:", error);
      toast({ title: "خطأ في الانضمام", description: (error as Error).message, variant: "destructive" }); return false;
    } finally {
      setLoadingStores(false);
    }
  };

  return (
    <AuthContext.Provider value={{ 
      user, loading, stores, loadingStores, activeStore, currentUserRole, currentUserPermissions,
      setActiveStore, loginWithEmail, signupWithEmail, logoutUser, createStore,
      updateStoreName, deleteStore, removeUserFromStore, updateMemberPermissions,
      assignUserRole, transferStoreOwnership, leaveStore, refreshStores, joinStoreByCode, fetchUsernameByUid, getCustomerIdForUser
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
