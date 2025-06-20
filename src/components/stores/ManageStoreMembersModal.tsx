
'use client';

import type React from 'react';
import { useState, useEffect, useCallback } from 'react';
import type { Store, StoreMemberPermissions, TabKey, UserRole } from '@/types'; 
import type { User as FirebaseUser } from 'firebase/auth';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Trash2, UserMinus, Loader2, ShieldCheck, ShieldAlert, ShieldQuestion, Users, UserCog } from 'lucide-react'; 
import { useToast } from '@/hooks/use-toast';
import { Separator } from '../ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"; 

interface ManageStoreMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  store: Store;
  currentUser: FirebaseUser; 
  onRemoveMember: (storeId: string, memberId: string) => Promise<boolean>;
  onAssignRole: (storeId: string, memberId: string, role: UserRole) => Promise<boolean>; 
  fetchUsername: (uid: string) => Promise<string | null>;
}

const ROLE_OPTIONS: { value: UserRole; label: string; icon: React.ElementType }[] = [
    { value: 'client', label: 'عميل', icon: Users },
    { value: 'assistant', label: 'مساعد أدمن', icon: UserCog },
    { value: 'admin', label: 'أدمن', icon: ShieldAlert },
];

const ROLE_DISPLAY_MAP: Record<UserRole, { label: string; icon: React.ElementType }> = {
    owner: { label: 'مالك', icon: ShieldCheck },
    admin: { label: 'أدمن', icon: ShieldAlert },
    assistant: { label: 'مساعد أدمن', icon: UserCog },
    client: { label: 'عميل', icon: Users },
};


export default function ManageStoreMembersModal({
  isOpen, onClose, store, currentUser,
  onRemoveMember, onAssignRole, fetchUsername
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
        usernames[memberId] = fetchedName || memberId; 
      }
    }
    setMemberUsernames(usernames);
    setIsLoadingUsernames(false);
  }, [isOpen, store, fetchUsername]);

  useEffect(() => { loadUsernames(); }, [loadUsernames]);

  const handleRemove = async (memberId: string) => {
    if (currentUser.uid !== store.ownerId) { 
      toast({ title: "غير مصرح به", description: "فقط مالك المتجر يمكنه إزالة الأعضاء.", variant: "destructive" }); return;
    }
    if (memberId === store.ownerId) { toast({ title: "خطأ", description: "لا يمكن إزالة مالك المتجر.", variant: "destructive" }); return; }
    setIsUpdating(true); 
    const success = await onRemoveMember(store.id, memberId); 
    if(success) await loadUsernames(); 
    setIsUpdating(false);
  };

  const handleRoleChange = async (memberId: string, newRole: UserRole) => {
    const currentPermissions = store.memberPermissions?.[currentUser.uid] || {};
    const currentUserRoleIsOwner = store.ownerId === currentUser.uid;

    if (!currentUserRoleIsOwner && !(currentPermissions.canAssignRoles || currentPermissions.canManageMembers)) {
        toast({ title: "غير مصرح به", description: "ليس لديك صلاحية لتغيير الأدوار.", variant: "destructive" }); return;
    }
    if (memberId === store.ownerId && newRole !== 'owner') {
        toast({ title: "خطأ", description: "لا يمكن تغيير دور المالك.", variant: "destructive" }); return;
    }
    setIsUpdating(true);
    const success = await onAssignRole(store.id, memberId, newRole);
    if (success) { 
      // The store prop will update via refreshStores in AuthContext, or the parent component should handle refresh.
      // Forcing a local refresh for immediate UI update can be done, but might be redundant if parent handles it.
      // await loadUsernames(); // Or rely on parent to refresh `store` prop.
    }
    setIsUpdating(false);
  };


  if (!store) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-lg max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>إدارة أعضاء وصلاحيات متجر: {store.name}</DialogTitle>
          <DialogDescription> يمكنك هنا إزالة الأعضاء وتغيير أدوارهم. الصلاحيات تعتمد على الدور. </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh] p-1">
          <div className="space-y-4 py-4">
            {isLoadingUsernames ? (
              <div className="flex justify-center items-center p-6"> <Loader2 className="h-8 w-8 animate-spin text-primary" /> <p className="ms-2">جاري تحميل الأعضاء...</p> </div>
            ) : store.memberIds.length === 0 ? (
                <p className="text-center text-muted-foreground">لا يوجد أعضاء.</p>
            ) : (
              store.memberIds.map(memberId => {
                const memberName = memberUsernames[memberId] || memberId;
                const memberRole = store.memberRoles?.[memberId] || 'client'; 
                const RoleIcon = ROLE_DISPLAY_MAP[memberRole]?.icon || ShieldQuestion;
                const roleLabel = ROLE_DISPLAY_MAP[memberRole]?.label || 'غير محدد';
                const isCurrentUserOwner = currentUser.uid === store.ownerId;
                const memberActualPermissions = store.memberPermissions?.[currentUser.uid] || getBasePermissionsForRole(store.memberRoles?.[currentUser.uid] || 'client', currentUser.uid === store.ownerId);


                return (
                  <div key={memberId} className="p-4 border rounded-md shadow-sm bg-card">
                    <div className="flex justify-between items-center mb-3">
                      <div className="flex items-center gap-2">
                         <RoleIcon className={`h-5 w-5 ${memberRole === 'owner' ? 'text-green-600' : memberRole === 'admin' ? 'text-red-500' : memberRole === 'assistant' ? 'text-blue-500' : 'text-yellow-600'}`} />
                        <span className="font-semibold">{memberName}</span>
                        <span className="text-xs text-muted-foreground">({roleLabel})</span>
                      </div>
                      {(memberActualPermissions.canManageMembers || isCurrentUserOwner) && memberId !== store.ownerId && (
                        <Button variant="ghost" size="sm" onClick={() => handleRemove(memberId)} disabled={isUpdating} className="text-destructive hover:bg-destructive/10">
                          <UserMinus className="ms-1 h-4 w-4" /> إزالة
                        </Button>
                      )}
                    </div>
                    {(memberActualPermissions.canAssignRoles || isCurrentUserOwner) && memberId !== store.ownerId && (
                      <>
                        <Separator className="my-2"/>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 items-center">
                            <Label htmlFor={`role-select-${memberId}`} className="text-sm">تغيير الدور:</Label>
                            <Select
                                dir="rtl"
                                value={memberRole}
                                onValueChange={(newRole: UserRole) => handleRoleChange(memberId, newRole)}
                                disabled={isUpdating}
                            >
                                <SelectTrigger id={`role-select-${memberId}`} className="h-9">
                                    <SelectValue placeholder="اختر دورًا" />
                                </SelectTrigger>
                                <SelectContent>
                                    {ROLE_OPTIONS.map(opt => (
                                        <SelectItem key={opt.value} value={opt.value}>
                                            <div className="flex items-center gap-2"> <opt.icon className="h-4 w-4 opacity-70"/> {opt.label} </div>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                      </>
                    )}
                     {memberId === store.ownerId && (
                        <p className="text-xs text-muted-foreground mt-1">المالك يمتلك جميع الصلاحيات ولا يمكن تغيير دوره من هنا.</p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>
        <DialogFooter className="pt-4 border-t">
          <DialogClose asChild><Button type="button" variant="outline" disabled={isUpdating}> إغلاق </Button></DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


// Helper function (can be moved to a utils file or kept here if only used here)
const getBasePermissionsForRole = (role: UserRole, isOwner: boolean = false): StoreMemberPermissions => {
  const allFalse: StoreMemberPermissions = {
    canViewOverview: false, canViewItems: false, canViewInventory: false, canViewSales: false, canViewCustomersTab: false,
    canAddItems: false, canEditItems: false, canDeleteItems: false, canSeePurchasePrices: false,
    canAddCustomers: false, canEditCustomers: false, canDeleteCustomers: false,
    canEditAllOrders: false, canDeleteAllOrders: false, canChangeOrderStatusForAll: false,
    canManageStoreSettings: false, canManageMembers: false, canAssignRoles: false, canTransferOwnership: false, canSeeJoinCode: false,
  };

  if (isOwner) { // Owner gets all permissions
    return Object.keys(allFalse).reduce((acc, key) => {
      acc[key as keyof StoreMemberPermissions] = true;
      return acc;
    }, {} as StoreMemberPermissions);
  }

  switch (role) {
    case 'admin':
      return {
        canViewOverview: true, canViewItems: true, canViewInventory: true, canViewSales: true, canViewCustomersTab: true,
        canAddItems: true, canEditItems: true, canDeleteItems: true, canSeePurchasePrices: true,
        canAddCustomers: true, canEditCustomers: true, canDeleteCustomers: true, 
        canEditAllOrders: true, canDeleteAllOrders: true, canChangeOrderStatusForAll: true,
        canManageStoreSettings: true, canManageMembers: true, canAssignRoles: true, canSeeJoinCode: true,
        canTransferOwnership: false, // Only owner can transfer
      };
    case 'assistant':
      return {
        ...allFalse,
        canViewOverview: true, canViewItems: true, canViewInventory: true, canViewSales: true, canViewCustomersTab: true,
        canAddItems: true, canEditItems: true, canSeePurchasePrices: true, // Can see purchase prices
        canAddCustomers: true, canEditCustomers: true,
        canEditAllOrders: false, // Can only edit/delete their own orders
        canDeleteAllOrders: false,
        canChangeOrderStatusForAll: false, // Can only change status of their own orders
      };
    case 'client':
      return {
        ...allFalse,
        canViewOverview: true, // Will be filtered data
        canViewItems: true,    // To see item details for orders
        canViewInventory: true,// To add orders
        canViewSales: true,    // Will be filtered data
        // canSeePurchasePrices: false, // This is handled by UI logic based on role
      };
    default:
      return allFalse;
  }
};
