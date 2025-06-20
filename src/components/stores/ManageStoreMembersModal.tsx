
'use client';

import type React from 'react';
import { useState, useEffect, useCallback } from 'react';
import type { Store, StoreMemberPermissions, TabKey, UserRole } from '@/types'; // Added UserRole
import type { User as FirebaseUser } from 'firebase/auth';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Trash2, UserMinus, Loader2, ShieldCheck, ShieldAlert, ShieldQuestion, Users, UserCog } from 'lucide-react'; // Added icons
import { useToast } from '@/hooks/use-toast';
import { Separator } from '../ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"; // Added Select

interface ManageStoreMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  store: Store;
  currentUser: FirebaseUser; 
  onRemoveMember: (storeId: string, memberId: string) => Promise<boolean>;
  // onUpdatePermissions: (storeId: string, memberId: string, permissions: Partial<StoreMemberPermissions>) => Promise<boolean>; // May be deprecated
  onAssignRole: (storeId: string, memberId: string, role: UserRole) => Promise<boolean>; // New prop
  fetchUsername: (uid: string) => Promise<string | null>;
}

// Simplified TABS_CONFIG for display, actual permissions are role-based now.
const PERMISSION_DISPLAY_CONFIG: { key: keyof StoreMemberPermissions; label: string }[] = [
  { key: 'canViewOverview', label: 'النظرة العامة' },
  { key: 'canViewItems', label: 'العناصر' },
  { key: 'canViewInventory', label: 'المخزون' },
  { key: 'canViewSales', label: 'المبيعات' },
  { key: 'canViewCustomersTab', label: 'العملاء' },
  { key: 'canAddItems', label: 'إضافة/تعديل العناصر' },
  { key: 'canAddCustomers', label: 'إضافة/تعديل العملاء' },
  { key: 'canManageMembers', label: 'إدارة الأعضاء' },
  { key: 'canAssignRoles', label: 'تعيين الأدوار' },
];

const ROLE_OPTIONS: { value: UserRole; label: string; icon: React.ElementType }[] = [
    { value: 'client', label: 'عميل', icon: Users },
    { value: 'assistant', label: 'مساعد أدمن', icon: UserCog },
    { value: 'admin', label: 'أدمن', icon: ShieldAlert },
    // Owner role is not assignable here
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
      if (store.memberUsernames?.[memberId]) usernames[memberId] = store.memberUsernames[memberId]!;
      else { const fetchedName = await fetchUsername(memberId); usernames[memberId] = fetchedName || memberId; }
    }
    setMemberUsernames(usernames);
    setIsLoadingUsernames(false);
  }, [isOpen, store, fetchUsername]);

  useEffect(() => { loadUsernames(); }, [loadUsernames]);

  const handleRemove = async (memberId: string) => {
    if (currentUser.uid !== store.ownerId) { // Only owner can remove members for now (can be extended by admin role)
      toast({ title: "غير مصرح به", description: "فقط مالك المتجر يمكنه إزالة الأعضاء.", variant: "destructive" }); return;
    }
    if (memberId === store.ownerId) { toast({ title: "خطأ", description: "لا يمكن إزالة مالك المتجر.", variant: "destructive" }); return; }
    setIsUpdating(true); await onRemoveMember(store.id, memberId); await loadUsernames(); setIsUpdating(false);
  };

  const handleRoleChange = async (memberId: string, newRole: UserRole) => {
    if (currentUser.uid !== store.ownerId) { // Assuming only owner can assign roles for now
        toast({ title: "غير مصرح به", description: "فقط مالك المتجر يمكنه تغيير الأدوار.", variant: "destructive" }); return;
    }
    if (memberId === store.ownerId && newRole !== 'owner') {
        toast({ title: "خطأ", description: "لا يمكن تغيير دور المالك.", variant: "destructive" }); return;
    }
    setIsUpdating(true);
    const success = await onAssignRole(store.id, memberId, newRole);
    if (success) { /* Store prop will update via refreshStores in AuthContext */ }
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
                const memberRole = store.memberRoles?.[memberId] || 'client'; // Default to client if no role
                const RoleIcon = ROLE_DISPLAY_MAP[memberRole]?.icon || ShieldQuestion;
                const roleLabel = ROLE_DISPLAY_MAP[memberRole]?.label || 'غير محدد';
                const isCurrentUserOwner = currentUser.uid === store.ownerId;

                return (
                  <div key={memberId} className="p-4 border rounded-md shadow-sm bg-card">
                    <div className="flex justify-between items-center mb-3">
                      <div className="flex items-center gap-2">
                         <RoleIcon className={`h-5 w-5 ${memberRole === 'owner' ? 'text-green-600' : memberRole === 'admin' ? 'text-red-500' : memberRole === 'assistant' ? 'text-blue-500' : 'text-yellow-600'}`} />
                        <span className="font-semibold">{memberName}</span>
                        <span className="text-xs text-muted-foreground">({roleLabel})</span>
                      </div>
                      {isCurrentUserOwner && memberId !== store.ownerId && (
                        <Button variant="ghost" size="sm" onClick={() => handleRemove(memberId)} disabled={isUpdating} className="text-destructive hover:bg-destructive/10">
                          <UserMinus className="ms-1 h-4 w-4" /> إزالة
                        </Button>
                      )}
                    </div>
                    {isCurrentUserOwner && memberId !== store.ownerId && (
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
          <DialogClose asChild> <Button type="button" variant="outline" disabled={isUpdating}> إغلاق </Button> </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
