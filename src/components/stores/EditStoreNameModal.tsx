
'use client';

import type React from 'react';
import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from '@/hooks/use-toast';

interface EditStoreNameModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeName: string;
  onSave: (newName: string) => Promise<void>;
}

export default function EditStoreNameModal({ isOpen, onClose, storeName, onSave }: EditStoreNameModalProps) {
  const [newName, setNewName] = useState(storeName);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen) {
      setNewName(storeName);
    }
  }, [isOpen, storeName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast({ title: "خطأ", description: "اسم المتجر لا يمكن أن يكون فارغًا.", variant: "destructive" });
      return;
    }
    setIsSaving(true);
    await onSave(newName.trim());
    setIsSaving(false);
    // onClose(); // Parent component will close it on success from onSave
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>تعديل اسم المتجر</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="store-new-name" className="text-right col-span-1">
                الاسم
              </Label>
              <Input
                id="store-new-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="col-span-3"
                required
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={isSaving}>
                إلغاء
              </Button>
            </DialogClose>
            <Button type="submit" disabled={isSaving || !newName.trim() || newName.trim() === storeName}>
              {isSaving ? "جاري الحفظ..." : "حفظ التغييرات"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
