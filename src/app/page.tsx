
'use client';

import MainDashboard from '@/components/dashboard/main-dashboard';
import { useAuth } from '@/contexts/AuthContext';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function Home() {
  const { user, loading, activeStore, stores, loadingStores } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    } else if (!loading && user && !loadingStores) {
      if (stores.length > 0 && !activeStore) {
        // User has stores, but none is active (e.g. localStorage cleared)
        // Send to /stores to pick one. setActiveStore will be called there.
        router.push('/stores');
      } else if (stores.length === 0) {
        // User has no stores, send to /stores to create one.
        router.push('/stores');
      }
    }
  }, [user, loading, activeStore, stores, loadingStores, router]);

  if (loading || loadingStores || !user || !activeStore) {
    // Show a generic loading spinner if auth is loading, stores are loading,
    // or if user is logged in but no active store is set yet (e.g., during redirect to /stores)
    let loadingMessage = "جاري التحقق من المستخدم...";
    if (user && loadingStores) {
        loadingMessage = "جاري تحميل بيانات المتاجر...";
    } else if (user && !activeStore && stores.length > 0) {
        loadingMessage = "جاري توجيهك لاختيار متجر...";
    } else if (user && !activeStore && stores.length === 0 && !loadingStores) {
        loadingMessage = "جاري توجيهك لإنشاء متجرك الأول...";
    }

    return (
        <div className="flex justify-center items-center min-h-screen bg-background">
            <div className="text-center">
                <svg className="animate-spin h-10 w-10 text-primary mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <p className="mt-4 text-xl font-semibold text-foreground">{loadingMessage}</p>
            </div>
      </div>
    );
  }

  // At this point, user is logged in, stores are loaded, and activeStore is set.
  return (
    <MainDashboard activeStore={activeStore} />
  );
}
