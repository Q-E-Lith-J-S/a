
'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter, usePathname } from 'next/navigation'; // Added usePathname
import { Loader2, Store as StoreIcon, PlusCircle, CheckCircle, LogIn, Copy, Eye, EyeOff, Edit, Trash2, Settings2, UserMinus, LogOut } from 'lucide-react'; // Added LogOut
import type { Store } from '@/types';
import { Separator } from '@/components/ui/separator';
import ConfirmDeleteDialog from '../shared/confirm-delete-dialog';
import EditStoreNameModal from './EditStoreNameModal';
import ManageStoreMembersModal from './ManageStoreMembersModal';

export default function StoreManager() {
  const { 
    user, stores, loadingStores, activeStore, setActiveStore, 
    createStore, refreshStores, joinStoreByCode, 
    deleteStore, updateStoreName,
    removeUserFromStore, updateMemberPermissions, fetchUsernameByUid,
    logoutUser // Added logoutUser
  } = useAuth();
  const [newStoreName, setNewStoreName] = useState('');
  const [isCreatingStore, setIsCreatingStore] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [isJoiningStore, setIsJoiningStore] = useState(false);
  const [visibleJoinCodes, setVisibleJoinCodes] = useState<Record<string, boolean>>({});
  const router = useRouter();
  const pathname = usePathname(); // Get current pathname

  const [storeToDelete, setStoreToDelete] = useState<Store | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  const [storeToEdit, setStoreToEdit] = useState<Store | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const [storeToManageMembers, setStoreToManageMembers] = useState<Store | null>(null);
  const [isManageMembersModalOpen, setIsManageMembersModalOpen] = useState(false);

  // Effect to update storeToManageMembers if it's open and the underlying store data changes in context
  useEffect(() => {
    if (isManageMembersModalOpen && storeToManageMembers && stores.length > 0) {
      const latestStoreData = stores.find(s => s.id === storeToManageMembers.id);
      if (latestStoreData) {
        const permissionsChanged = JSON.stringify(latestStoreData.memberPermissions || {}) !== JSON.stringify(storeToManageMembers.memberPermissions || {});
        const membersChanged = JSON.stringify(latestStoreData.memberIds || []) !== JSON.stringify(storeToManageMembers.memberIds || []);
        const nameChanged = latestStoreData.name !== storeToManageMembers.name;

        if (permissionsChanged || membersChanged || nameChanged) {
          setStoreToManageMembers(latestStoreData);
        }
      } else {
        // Store being managed might have been deleted
        setIsManageMembersModalOpen(false);
        setStoreToManageMembers(null);
      }
    }
  }, [stores, isManageMembersModalOpen, storeToManageMembers]);


  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim() || !user) return;
    setIsCreatingStore(true);
    const createdStore = await createStore(newStoreName);
    if (createdStore) {
      setNewStoreName('');
      // setActiveStore will be called by createStore, and then page will redirect
      // router.push('/'); // createStore now handles navigation via setActiveStore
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
      // Navigation handled by joinStoreByCode via setActiveStore
    }
    setIsJoiningStore(false);
  };

  const handleSetStoreActive = (store: Store) => {
    setActiveStore(store); // This will also update localStorage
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
      // TODO: Add toast notification for copy
      console.log("Join code copied to clipboard");
    }).catch(err => {
      console.error("Failed to copy join code: ", err);
    });
  };

  const openDeleteConfirm = (store: Store) => {
    setStoreToDelete(store);
    setIsDeleteConfirmOpen(true);
  };

  const confirmDelete = async () => {
    if (storeToDelete) {
      await deleteStore(storeToDelete.id);
      setStoreToDelete(null);
    }
    setIsDeleteConfirmOpen(false);
  };

  const openEditModal = (store: Store) => {
    setStoreToEdit(store);
    setIsEditModalOpen(true);
  };

  const handleUpdateStoreName = async (newName: string) => {
    if (storeToEdit) {
      const success = await updateStoreName(storeToEdit.id, newName);
      if (success) setIsEditModalOpen(false);
    }
  };

  const openManageMembersModal = (store: Store) => {
    setStoreToManageMembers(store);
    setIsManageMembersModalOpen(true);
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
                  <div className="max-h-72 overflow-y-auto space-y-3 p-2 rounded-md border bg-muted/20">
                  {stores.map((store) => (
                    <Card key={store.id} className="bg-card shadow-sm">
                        <CardHeader className="p-4">
                            <div className="flex justify-between items-start">
                                <Button
                                variant={activeStore?.id === store.id ? "default" : "outline"}
                                className="flex-grow justify-start py-3 text-base h-auto text-right"
                                onClick={() => handleSetStoreActive(store)}
                                // Disable only if it's the active store AND we are NOT on the /stores page.
                                disabled={activeStore?.id === store.id && pathname !== '/stores'}
                                >
                                <span className="flex items-center">
                                    <StoreIcon className="ms-2 h-5 w-5 opacity-80"/> {store.name}
                                </span>
                                {activeStore?.id === store.id && <CheckCircle className="h-5 w-5 text-green-400 me-auto" />}
                                </Button>
                                {user.uid === store.ownerId && (
                                    <div className="flex gap-1 me-auto">
                                      <Button variant="ghost" size="icon" onClick={() => openEditModal(store)} title="تعديل اسم المتجر">
                                        <Edit className="h-4 w-4 text-blue-600" />
                                      </Button>
                                      <Button variant="ghost" size="icon" onClick={() => openManageMembersModal(store)} title="إدارة الأعضاء والصلاحيات">
                                        <Settings2 className="h-4 w-4 text-gray-600" />
                                      </Button>
                                      <Button variant="ghost" size="icon" onClick={() => openDeleteConfirm(store)} title="حذف المتجر">
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                      </Button>
                                    </div>
                                )}
                            </div>
                        </CardHeader>
                       {user.uid === store.ownerId && store.joinCode && (
                            <CardContent className="p-4 pt-0 text-xs text-muted-foreground">
                                <div className="flex items-center justify-between">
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
                            </CardContent>
                       )}
                    </Card>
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
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().trim())}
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
        <CardFooter className="flex-col gap-3 text-center text-sm text-muted-foreground pt-6">
            <div className="flex justify-center items-center gap-4 w-full">
                <Button onClick={handleRefreshStores} variant="link" size="sm" disabled={loadingStores}>
                    {loadingStores ? <Loader2 className="ms-1 h-4 w-4 animate-spin"/> : null} تحديث قائمة المتاجر
                </Button>
                {user && (
                     <Button onClick={logoutUser} variant="outline" size="sm">
                        <LogOut className="ms-1 h-4 w-4" /> تسجيل الخروج
                    </Button>
                )}
            </div>
            <p className="mt-2">
                سيتم ربط جميع البيانات بالمتجر الذي تختاره أو تنشئه أو تنضم إليه.
            </p>
        </CardFooter>
      </Card>
      
      {storeToEdit && (
        <EditStoreNameModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          storeName={storeToEdit.name}
          onSave={handleUpdateStoreName}
        />
      )}

      <ConfirmDeleteDialog
        isOpen={isDeleteConfirmOpen}
        onClose={() => setIsDeleteConfirmOpen(false)}
        onConfirm={confirmDelete}
        title={`حذف المتجر: ${storeToDelete?.name || ''}`}
        description="هل أنت متأكد أنك تريد حذف هذا المتجر؟ سيتم حذف جميع البيانات المرتبطة به (العناصر، المخزون، المبيعات، العملاء) ولا يمكن التراجع عن هذا الإجراء."
        confirmButtonText="نعم، قم بالحذف"
      />

      {storeToManageMembers && user && (
        <ManageStoreMembersModal
          isOpen={isManageMembersModalOpen}
          onClose={() => {
            setIsManageMembersModalOpen(false);
            setStoreToManageMembers(null); // Clear selection on close
          }}
          store={storeToManageMembers}
          currentUser={user}
          onRemoveMember={removeUserFromStore}
          onUpdatePermissions={updateMemberPermissions}
          fetchUsername={fetchUsernameByUid}
        />
      )}
    </div>
  );
}
