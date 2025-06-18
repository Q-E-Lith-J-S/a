
'use client';

import type React from 'react';
import { createContext, useState, useEffect, useContext, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import type { User } from 'firebase/auth';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut 
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp, collection, query, where, getDocs, orderBy, addDoc, Timestamp } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import type { Store } from '@/types';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  stores: Store[];
  loadingStores: boolean;
  activeStore: Store | null;
  setActiveStore: (store: Store | null) => void;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  signupWithEmail: (email: string, pass: string, username: string) => Promise<void>;
  logoutUser: () => Promise<void>;
  createStore: (storeName: string) => Promise<Store | null>;
  refreshStores: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const DUMMY_DOMAIN = "ledger.app";
const ACTIVE_STORE_LS_KEY = 'activeLedgerStore';

export const AuthProvider: React.FC<{children: React.ReactNode}> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [stores, setStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(true);
  const [activeStore, setActiveStoreState] = useState<Store | null>(null);
  
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  const fetchStoresForUser = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser) {
      setStores([]);
      setLoadingStores(false);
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

      // Try to load active store from localStorage
      const storedActiveStoreId = localStorage.getItem(ACTIVE_STORE_LS_KEY);
      if (storedActiveStoreId) {
        const foundStore = userStores.find(s => s.id === storedActiveStoreId);
        if (foundStore) {
          setActiveStoreState(foundStore);
        } else {
          localStorage.removeItem(ACTIVE_STORE_LS_KEY); // Stale ID
          if (userStores.length > 0) {
            setActiveStoreState(userStores[0]); // Default to first store
            localStorage.setItem(ACTIVE_STORE_LS_KEY, userStores[0].id);
          } else {
             setActiveStoreState(null);
          }
        }
      } else if (userStores.length > 0) {
        setActiveStoreState(userStores[0]); // Default to first store
        localStorage.setItem(ACTIVE_STORE_LS_KEY, userStores[0].id);
      } else {
        setActiveStoreState(null);
      }

    } catch (error) {
      console.error("Error fetching stores:", error);
      toast({ title: "خطأ في تحميل المتاجر", description: (error as Error).message, variant: "destructive" });
      setStores([]);
    } finally {
      setLoadingStores(false);
    }
  }, [toast]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await fetchStoresForUser(currentUser);
      } else {
        setStores([]);
        setActiveStoreState(null);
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
        router.push('/');
      }
      // If user is logged in, has stores, but no active store, and not on stores page
      // This logic has been moved to src/app/page.tsx to allow stores page to load activeStore=null
    }
  }, [user, loading, pathname, router, stores, activeStore]);

  const setActiveStore = (store: Store | null) => {
    setActiveStoreState(store);
    if (store) {
      localStorage.setItem(ACTIVE_STORE_LS_KEY, store.id);
    } else {
      localStorage.removeItem(ACTIVE_STORE_LS_KEY);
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
      // User state change will trigger fetchStores and then navigation in useEffect
      router.push('/'); 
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
      // User state change will trigger fetchStores and then navigation in useEffect
      router.push('/'); 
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
      setActiveStoreState(null);
      setStores([]);
      localStorage.removeItem(ACTIVE_STORE_LS_KEY);
      router.push('/login'); 
    } catch (error: any) {
      console.error("Logout error", error);
      toast({ title: "خطأ في تسجيل الخروج", description: error.message, variant: "destructive" });
    }
  };

  const createStore = async (storeName: string): Promise<Store | null> => {
    if (!user) {
      toast({ title: "خطأ", description: "يجب أن تكون مسجلاً للدخول لإنشاء متجر.", variant: "destructive" });
      return null;
    }
    if (!storeName.trim()) {
      toast({ title: "خطأ في الإدخال", description: "الرجاء إدخال اسم للمتجر.", variant: "destructive" });
      return null;
    }

    setLoadingStores(true);
    try {
      const newStoreRef = await addDoc(collection(db, 'stores'), {
        name: storeName.trim(),
        ownerId: user.uid,
        memberIds: [user.uid],
        createdAt: serverTimestamp(),
      });
      
      const newStore: Store = {
        id: newStoreRef.id,
        name: storeName.trim(),
        ownerId: user.uid,
        memberIds: [user.uid],
        createdAt: new Date().toISOString(), // Approximate, Firestore will set actual server timestamp
      };

      setStores(prevStores => [newStore, ...prevStores]);
      // Automatically set the new store as active
      setActiveStore(newStore);

      toast({ title: "نجاح", description: `تم إنشاء متجر "${storeName}" بنجاح!`, variant: "default" });
      return newStore;
    } catch (error) {
      console.error("Error creating store:", error);
      toast({ title: "خطأ في إنشاء المتجر", description: (error as Error).message, variant: "destructive" });
      return null;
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
      setActiveStore,
      loginWithEmail, 
      signupWithEmail, 
      logoutUser,
      createStore,
      refreshStores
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
