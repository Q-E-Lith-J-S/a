
'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from 'next/navigation';
import { Loader2, Store as StoreIcon, PlusCircle, CheckCircle, LogIn, Copy, Eye, EyeOff } from 'lucide-react';
import type { Store } from '@/types';
import { Separator } from '@/components/ui/separator';

export default function StoreManager() {
  const { user, stores, loadingStores, activeStore, setActiveStore, createStore, refreshStores, joinStoreByCode } = useAuth();
  const [newStoreName, setNewStoreName] = useState('');
  const [isCreatingStore, setIsCreatingStore] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [isJoiningStore, setIsJoiningStore] = useState(false);
  const [visibleJoinCodes, setVisibleJoinCodes] = useState<Record<string, boolean>>({});
  const router = useRouter();

  useEffect(() => {
    if (activeStore && router.pathname === '/stores' && stores.length > 0) {
      // If user is on /stores page but already has an active store,
      // it means they navigated here intentionally, so no redirect needed immediately.
      // Redirect logic from page.tsx handles initial app load.
    }
  }, [activeStore, router, stores.length]);
  
  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim() || !user) return;
    setIsCreatingStore(true);
    const createdStore = await createStore(newStoreName);
    if (createdStore) {
      setNewStoreName('');
      router.push('/'); 
    }
    setIsCreatingStore(false);
  };

  const handleJoinStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim() || !user) return;
    setIsJoiningStore(true);
    const success = await joinStoreByCode(joinCodeInput);
    if (success) {
      setJoinCodeInput('');
      // Navigation is handled within joinStoreByCode on success
    }
    setIsJoiningStore(false);
  };

  const handleSetStoreActive = (store: Store) => {
    setActiveStore(store);
    router.push('/'); 
  };
  
  const handleRefreshStores = async () => {
    await refreshStores();
  }

  const toggleJoinCodeVisibility = (storeId: string) => {
    setVisibleJoinCodes(prev => ({ ...prev, [storeId]: !prev[storeId] }));
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      // Maybe show a toast? For now, just console log or nothing.
      console.log("Join code copied to clipboard");
    }).catch(err => {
      console.error("Failed to copy join code: ", err);
    });
  };

  if (loadingStores && !stores.length) { 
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
          {user && stores.length > 0 && <CardDescription>اختر متجرًا للعمل عليه، أنشئ متجرًا جديدًا، أو انضم لمتجر موجود.</CardDescription>}
          {user && stores.length === 0 && !loadingStores && <CardDescription>ليس لديك متاجر بعد. قم بإنشاء متجرك الأول أو انضم لمتجر موجود!</CardDescription>}
        </CardHeader>
        <CardContent className="space-y-6">
          {user && (
            <>
              {stores.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-lg font-semibold text-center text-foreground mb-2">متاجرك الحالية:</h3>
                  <div className="max-h-60 overflow-y-auto space-y-2 p-2 rounded-md border bg-muted/20">
                  {stores.map((store) => (
                    <div key={store.id} className="p-2 border rounded-md bg-card">
                        <Button
                        variant={activeStore?.id === store.id ? "default" : "outline"}
                        className="w-full justify-between py-3 text-base h-auto mb-2"
                        onClick={() => handleSetStoreActive(store)}
                        disabled={activeStore?.id === store.id}
                        >
                        <span className="flex items-center">
                            <StoreIcon className="ms-2 h-5 w-5 opacity-80"/> {store.name}
                        </span>
                        {activeStore?.id === store.id && <CheckCircle className="h-5 w-5 text-green-400" />}
                        </Button>
                        {store.ownerId === user.uid && store.joinCode && (
                             <div className="text-xs text-muted-foreground mt-1 flex items-center justify-between">
                                <span>رمز الانضمام: 
                                    <span className="font-mono text-foreground mr-1">
                                        {visibleJoinCodes[store.id] ? store.joinCode : '******'}
                                    </span>
                                </span>
                                <div className="flex gap-1">
                                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => toggleJoinCodeVisibility(store.id)} title={visibleJoinCodes[store.id] ? "إخفاء الرمز" : "إظهار الرمز"}>
                                        {visibleJoinCodes[store.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                                    </Button>
                                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyToClipboard(store.joinCode!)} title="نسخ الرمز">
                                        <Copy className="h-3 w-3" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                  ))}
                  </div>
                </div>
              )}
              
              <Separator className="my-6" />

              <form onSubmit={handleCreateStore} className="space-y-4">
                 <h3 className="text-lg font-semibold text-center text-foreground mb-1">
                    إنشاء متجر جديد:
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

              <Separator className="my-6" />

              <form onSubmit={handleJoinStore} className="space-y-4">
                 <h3 className="text-lg font-semibold text-center text-foreground mb-1">
                    الانضمام لمتجر موجود:
                </h3>
                <div className="space-y-1">
                  <Label htmlFor="joinCodeInput" className="text-sm">رمز الانضمام للمتجر</Label>
                  <Input
                    id="joinCodeInput"
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="أدخل رمز الانضمام"
                    required
                    className="text-lg"
                    maxLength={8} 
                  />
                </div>
                <Button type="submit" className="w-full text-lg py-3" disabled={isJoiningStore || !joinCodeInput.trim()}>
                  {isJoiningStore ? (
                    <Loader2 className="ms-2 h-5 w-5 animate-spin" />
                  ) : (
                    <LogIn className="ms-2 h-5 w-5" />
                  )}
                  {isJoiningStore ? 'جاري الانضمام...' : 'الانضمام للمتجر'}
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
                سيتم ربط جميع البيانات بالمتجر الذي تختاره أو تنشئه أو تنضم إليه.
            </p>
        </CardFooter>
      </Card>
    </div>
  );
}

