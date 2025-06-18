
'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from 'next/navigation';
import { Loader2, Store as StoreIcon, PlusCircle, CheckCircle } from 'lucide-react';
import type { Store } from '@/types';

export default function StoreManager() {
  const { user, stores, loadingStores, activeStore, setActiveStore, createStore, refreshStores } = useAuth();
  const [newStoreName, setNewStoreName] = useState('');
  const [isCreatingStore, setIsCreatingStore] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (activeStore) {
      // If an active store is set, redirect to dashboard,
      // unless user explicitly navigated to /stores
      // This check is simplified; more robust logic might be needed if /stores becomes more complex
      if (router.pathname !== '/stores') { // Check if already on stores page
         // router.push('/');
      }
    }
  }, [activeStore, router]);
  
  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim() || !user) return;
    setIsCreatingStore(true);
    const createdStore = await createStore(newStoreName);
    if (createdStore) {
      setNewStoreName('');
      // setActiveStore is handled by createStore now
      router.push('/'); // Navigate to dashboard with the new active store
    }
    setIsCreatingStore(false);
  };

  const handleSetStoreActive = (store: Store) => {
    setActiveStore(store);
    router.push('/'); // Navigate to dashboard with the selected active store
  };
  
  const handleRefreshStores = async () => {
    await refreshStores();
  }

  if (loadingStores && !stores.length) { // Show loader only if stores are truly loading and none are present yet
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ms-3 text-xl">جاري تحميل المتاجر...</p>
      </div>
    );
  }
  

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-background to-muted/30 p-4">
      <Card className="w-full max-w-2xl shadow-2xl">
        <CardHeader className="text-center">
          <StoreIcon className="mx-auto h-12 w-12 text-primary mb-3" />
          <CardTitle className="text-3xl font-bold font-headline">
            إدارة المتاجر
          </CardTitle>
          {!user && <CardDescription>الرجاء تسجيل الدخول لعرض وإدارة متاجرك.</CardDescription>}
          {user && stores.length > 0 && <CardDescription>اختر متجرًا للعمل عليه أو قم بإنشاء متجر جديد.</CardDescription>}
          {user && stores.length === 0 && !loadingStores && <CardDescription>ليس لديك متاجر بعد. قم بإنشاء متجرك الأول للبدء!</CardDescription>}
        </CardHeader>
        <CardContent className="space-y-6">
          {user && (
            <>
              {stores.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-lg font-semibold text-center text-foreground mb-2">متاجرك الحالية:</h3>
                  <div className="max-h-60 overflow-y-auto space-y-2 p-2 rounded-md border bg-muted/20">
                  {stores.map((store) => (
                    <Button
                      key={store.id}
                      variant={activeStore?.id === store.id ? "default" : "outline"}
                      className="w-full justify-between py-3 text-base h-auto"
                      onClick={() => handleSetStoreActive(store)}
                      disabled={activeStore?.id === store.id}
                    >
                      <span className="flex items-center">
                        <StoreIcon className="ms-2 h-5 w-5 opacity-80"/> {store.name}
                      </span>
                      {activeStore?.id === store.id && <CheckCircle className="h-5 w-5 text-green-400" />}
                    </Button>
                  ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleCreateStore} className="space-y-4 pt-4 border-t">
                 <h3 className="text-lg font-semibold text-center text-foreground mb-1">
                    {stores.length > 0 ? 'أو إنشاء متجر جديد:' : 'إنشاء متجرك الأول:'}
                </h3>
                <div className="space-y-1">
                  <Label htmlFor="newStoreName" className="text-sm">اسم المتجر الجديد</Label>
                  <Input
                    id="newStoreName"
                    type="text"
                    value={newStoreName}
                    onChange={(e) => setNewStoreName(e.target.value)}
                    placeholder="مثال: متجر الشاهين المركزي"
                    required
                    className="text-lg"
                  />
                </div>
                <Button type="submit" className="w-full text-lg py-3" disabled={isCreatingStore || !newStoreName.trim()}>
                  {isCreatingStore ? (
                    <Loader2 className="ms-2 h-5 w-5 animate-spin" />
                  ) : (
                    <PlusCircle className="ms-2 h-5 w-5" />
                  )}
                  {isCreatingStore ? 'جاري إنشاء المتجر...' : 'إنشاء المتجر'}
                </Button>
              </form>
            </>
          )}
        </CardContent>
        <CardFooter className="flex-col gap-3 text-center text-sm text-muted-foreground">
            <Button onClick={handleRefreshStores} variant="link" size="sm" disabled={loadingStores}>
                {loadingStores ? <Loader2 className="ms-1 h-4 w-4 animate-spin"/> : null} تحديث قائمة المتاجر
            </Button>
            <p>
                سيتم ربط جميع العناصر، المخزون، والمبيعات بالمتجر الذي تختاره أو تنشئه.
            </p>
        </CardFooter>
      </Card>
    </div>
  );
}
