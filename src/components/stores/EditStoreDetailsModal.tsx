'use client';

import type React from 'react';
import { useState, useEffect } from 'react';
import type { Store } from '@/types';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from '@/hooks/use-toast';
import { Textarea } from '../ui/textarea';
import { Loader2 } from 'lucide-react';

interface EditStoreDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  store: Store;
  onSave: (details: { name: string, description: string, welcomeMessage: string }) => Promise<void>;
}

export default function EditStoreDetailsModal({ isOpen, onClose, store, onSave }: EditStoreDetailsModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen && store) {
      setName(store.name);
      setDescription(store.description || '');
      setWelcomeMessage(store.welcomeMessage || '');
    }
  }, [isOpen, store]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast({ title: "خطأ", description: "اسم المتجر لا يمكن أن يكون فارغًا.", variant: "destructive" });
      return;
    }
    setIsSaving(true);
    await onSave({ 
        name: name.trim(), 
        description: description.trim(), 
        welcomeMessage: welcomeMessage.trim() 
    });
    setIsSaving(false);
  };

  const hasChanges = () => {
    if (!store) return false;
    return (
      name.trim() !== store.name ||
      description.trim() !== (store.description || '') ||
      welcomeMessage.trim() !== (store.welcomeMessage || '')
    );
  };


  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>تعديل تفاصيل المتجر</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="store-edit-name">اسم المتجر</Label>
              <Input
                id="store-edit-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
             <div className="space-y-2">
              <Label htmlFor="store-edit-desc">وصف المتجر (للذكاء الاصطناعي)</Label>
              <Textarea
                id="store-edit-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="مثال: متجر متخصص ببيع الأجهزة الإلكترونية والمنزلية في بغداد..."
              />
            </div>
             <div className="space-y-2">
              <Label htmlFor="store-edit-welcome">رسالة ترحيبية للمساعد الذكي</Label>
              <Textarea
                id="store-edit-welcome"
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
                placeholder="مثال: هلا بيك بمتجر الشاهين، شلون اكدر اخدمك اليوم؟"
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={isSaving}>إلغاء</Button>
            </DialogClose>
            <Button type="submit" disabled={isSaving || !name.trim() || !hasChanges()}>
              {isSaving ? <Loader2 className="animate-spin h-4 w-4" /> : "حفظ التغييرات"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
