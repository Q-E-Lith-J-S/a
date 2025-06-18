
'use client';

import type React from 'react';
import { createContext, useState, useEffect, useContext } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { auth } from '@/lib/firebase';
import type { User } from 'firebase/auth';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut 
} from 'firebase/auth';
import { useToast } from '@/hooks/use-toast';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  signupWithEmail: (email: string, pass: string) => Promise<void>;
  logoutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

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
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!loading && !user && pathname !== '/login' && pathname !== '/signup') {
      router.push('/login');
    }
    if (!loading && user && (pathname === '/login' || pathname === '/signup')) {
      router.push('/');
    }
  }, [user, loading, pathname, router]);

  const loginWithEmail = async (email: string, pass: string) => {
    try {
      await signInWithEmailAndPassword(auth, email, pass);
      router.push('/');
    } catch (error: any) {
      console.error("Login error", error);
      let description = error.message;
      if (error.code === 'auth/configuration-not-found') {
        description = "فشلت عملية المصادقة. يرجى التأكد من تمكين 'Email/Password' كطريقة تسجيل دخول في لوحة تحكم Firebase الخاصة بمشروعك (Authentication -> Sign-in method).";
      } else if (error.code === 'auth/invalid-credential') {
        description = "البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى التحقق والمحاولة مرة أخرى."
      }
      toast({ title: "خطأ في تسجيل الدخول", description, variant: "destructive" });
    }
  };

  const signupWithEmail = async (email: string, pass: string) => {
    try {
      await createUserWithEmailAndPassword(auth, email, pass);
      router.push('/');
    } catch (error: any) {
      console.error("Signup error", error);
      let description = error.message;
      if (error.code === 'auth/configuration-not-found') {
        description = "فشلت عملية المصادقة. يرجى التأكد من تمكين 'Email/Password' كطريقة تسجيل دخول في لوحة تحكم Firebase الخاصة بمشروعك (Authentication -> Sign-in method).";
      } else if (error.code === 'auth/email-already-in-use') {
        description = "هذا البريد الإلكتروني مستخدم بالفعل. جرب تسجيل الدخول أو استخدم بريدًا إلكترونيًا آخر."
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
