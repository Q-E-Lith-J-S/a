
'use client';

import type React from 'react';
import { useState, useEffect, useCallback } from 'react';
import type { Store, StoreMemberPermissions, TabKey } from '@/types';
import type { User as FirebaseUser } from 'firebase/auth';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Trash2, UserMinus, Loader2, ShieldCheck, ShieldAlert } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Separator } from '../ui/separator';

interface ManageStoreMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  store: Store;
  currentUser: FirebaseUser; // The currently logged-in user
  onRemoveMember: (storeId: string, memberId: string) => Promise<boolean>;
  onUpdatePermissions: (storeId: string, memberId: string, permissions: Partial<StoreMemberPermissions>) => Promise<boolean>;
  fetchUsername: (uid: string) => Promise<string | null>;
}

const TABS_CONFIG: { key: keyof StoreMemberPermissions; label: string }[] = [
  { key: 'canViewItems', label: 'العناصر' },
  { key: 'canViewInventory', label: 'المخزون' },
  { key: 'canViewSales', label: 'المبيعات' },
  { key: 'canViewCustomers', label: 'العملاء' },
];

export default function ManageStoreMembersModal({
  isOpen, onClose, store, currentUser,
  onRemoveMember, onUpdatePermissions, fetchUsername
}: ManageStoreMembersModalProps) {
  const { toast } = useToast();
  const [memberUsernames, setMemberUsernames] = useState<Record<string, string>>({});
  const [isLoadingUsernames, setIsLoadingUsernames] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const loadUsernames = useCallback(async () => {
    if (!isOpen || !store) return;
    setIsLoadingUsernames(true);
    const usernames: Record<string, string> = {};
    for (const memberId of store.memberIds) {
      if (store.memberUsernames?.[memberId]) {
        usernames[memberId] = store.memberUsernames[memberId]!;
      } else {
        const fetchedName = await fetchUsername(memberId);
        usernames[memberId] = fetchedName || memberId; // Fallback to UID
      }
    }
    setMemberUsernames(usernames);
    setIsLoadingUsernames(false);
  }, [isOpen, store, fetchUsername]);

  useEffect(() => {
    loadUsernames();
  }, [loadUsernames]);

  const handleRemove = async (memberId: string) => {
    if (currentUser.uid !== store.ownerId) {
      toast({ title: "غير مصرح به", description: "فقط مالك المتجر يمكنه إزالة الأعضاء.", variant: "destructive" });
      return;
    }
    if (memberId === store.ownerId) {
      toast({ title: "خطأ", description: "لا يمكن إزالة مالك المتجر.", variant: "destructive" });
      return;
    }
    setIsUpdating(true);
    await onRemoveMember(store.id, memberId);
    await loadUsernames(); // Refresh usernames after removal
    setIsUpdating(false);
  };

  const handlePermissionChange = async (memberId: string, permissionKey: keyof StoreMemberPermissions, checked: boolean) => {
    if (currentUser.uid !== store.ownerId) {
      toast({ title: "غير مصرح به", description: "فقط مالك المتجر يمكنه تعديل الصلاحيات.", variant: "destructive" });
      return;
    }
     if (memberId === store.ownerId) {
      toast({ title: "معلومة", description: "صلاحيات مالك المتجر كاملة ولا يمكن تغييرها.", variant: "default" });
      return;
    }

    const currentPermissions = store.memberPermissions?.[memberId] || {
      canViewItems: true, canViewInventory: true, canViewSales: true, canViewCustomers: true,
    };
    
    const newPermissions: Partial<StoreMemberPermissions> = {
      ...currentPermissions,
      [permissionKey]: checked,
    };
    setIsUpdating(true);
    await onUpdatePermissions(store.id, memberId, newPermissions);
    // The parent (AuthContext) will call refreshStores, which should update the store prop here via StoreManager
    setIsUpdating(false);
  };

  if (!store) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-lg max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>إدارة أعضاء وصلاحيات متجر: {store.name}</DialogTitle>
          <DialogDescription>
            يمكنك هنا إزالة الأعضاء وتحديد التبويبات التي يمكنهم الوصول إليها.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh] p-1">
          <div className="space-y-4 py-4">
            {isLoadingUsernames ? (
              <div className="flex justify-center items-center p-6">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="ms-2">جاري تحميل أسماء الأعضاء...</p>
              </div>
            ) : store.memberIds.length === 0 ? (
                <p className="text-center text-muted-foreground">لا يوجد أعضاء في هذا المتجر بعد.</p>
            ) : (
              store.memberIds.map(memberId => {
                const memberName = memberUsernames[memberId] || memberId;
                const isOwner = memberId === store.ownerId;
                const memberSpecificPermissions = store.memberPermissions?.[memberId] || {
                    canViewItems: true, canViewInventory: true, canViewSales: true, canViewCustomers: true,
                };

                return (
                  <div key={memberId} className="p-4 border rounded-md shadow-sm bg-card">
                    <div className="flex justify-between items-center mb-3">
                      <div className="flex items-center gap-2">
                         {isOwner ? <ShieldCheck className="h-5 w-5 text-green-600" /> : <ShieldAlert className="h-5 w-5 text-yellow-600"/>}
                        <span className="font-semibold">{memberName}</span>
                        {isOwner && <span className="text-xs text-muted-foreground">(المالك)</span>}
                      </div>
                      {!isOwner && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemove(memberId)}
                          disabled={isUpdating}
                          className="text-destructive hover:bg-destructive/10"
                        >
                          <UserMinus className="ms-1 h-4 w-4" />
                          إزالة
                        </Button>
                      )}
                    </div>
                    {!isOwner && (
                      <>
                        <Separator className="my-2"/>
                        <p className="text-sm text-muted-foreground mb-2">صلاحيات الوصول للتبويبات:</p>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                          {TABS_CONFIG.map(tab => (
                            <div key={tab.key} className="flex items-center space-x-2 rtl:space-x-reverse">
                              <Checkbox
                                id={`${memberId}-${tab.key}`}
                                checked={memberSpecificPermissions[tab.key]}
                                onCheckedChange={(checked) => handlePermissionChange(memberId, tab.key, Boolean(checked))}
                                disabled={isUpdating || isOwner}
                              />
                              <Label htmlFor={`${memberId}-${tab.key}`} className="text-sm font-normal">
                                {tab.label}
                              </Label>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>
        <DialogFooter className="pt-4 border-t">
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={isUpdating}>
              إغلاق
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
