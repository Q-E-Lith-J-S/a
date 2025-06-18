
'use client';

import type React from 'react';
import { createContext, useState, useEffect, useContext } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { auth, db } from '@/lib/firebase'; // Added db
import type { User } from 'firebase/auth';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut 
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore'; // Added for Firestore
import { useToast } from '@/hooks/use-toast';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  loginWithEmail: (email: string, pass: string) => Promise<void>; // email here is the constructed dummy email
  signupWithEmail: (email: string, pass: string, username: string) => Promise<void>; // email is dummy, username is actual
  logoutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const DUMMY_DOMAIN = "ledger.app";

export const AuthProvider: React.FC<{children: React.ReactNode}> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
      // console.log("Auth state changed, current user:", currentUser ? currentUser.uid : null, "Loading:", false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    // console.log("Auth effect triggered. Loading:", loading, "User:", user ? user.uid : null, "Pathname:", pathname);
    if (!loading && !user && pathname !== '/login' && pathname !== '/signup') {
      // console.log("Redirecting to /login");
      router.push('/login');
    }
    if (!loading && user && (pathname === '/login' || pathname === '/signup')) {
      // console.log("Redirecting to /");
      router.push('/');
    }
  }, [user, loading, pathname, router]);

  const loginWithEmail = async (constructedEmail: string, pass: string) => {
    try {
      await signInWithEmailAndPassword(auth, constructedEmail, pass);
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
      // Basic validation for username (alphanumeric, no spaces, not too short/long)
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

      // Store the actual username and dummy email in Firestore
      await setDoc(doc(db, "users", firebaseUser.uid), {
        username: actualUsername, // The username they typed
        email: constructedEmail, // The dummy email (e.g., username@ledger.app)
        createdAt: serverTimestamp()
      });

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
      // router.push will be handled by the useEffect
    } catch (error: any) {
      console.error("Logout error", error);
      toast({ title: "خطأ في تسجيل الخروج", description: error.message, variant: "destructive" });
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, loginWithEmail, signupWithEmail, logoutUser }}>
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
