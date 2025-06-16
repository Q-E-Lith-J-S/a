
'use client';

import type React from 'react';
import { useState, type FormEvent, useEffect } from 'react';
import type { Item } from '@/types';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from '@/hooks/use-toast';

interface AdjustStockModalProps {
  item: Item | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirmAdjust: (itemId: string, newQuantity: number) => void;
}

export default function AdjustStockModal({ item, isOpen, onClose, onConfirmAdjust }: AdjustStockModalProps) {
  const { toast } = useToast();
  const [quantity, setQuantity] = useState('');

  useEffect(() => {
    if (isOpen && item) {
      setQuantity(item.quantityInStock.toString()); 
    } else if (!isOpen) {
      setQuantity('');
    }
  }, [isOpen, item]);

  if (!item) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numQuantity = parseInt(quantity);
    if (isNaN(numQuantity) || numQuantity < 0) {
      toast({
        title: "خطأ في الإدخال",
        description: "الرجاء إدخال كمية صحيحة (رقم موجب أو صفر).",
        variant: "destructive",
      });
      return;
    }
    onConfirmAdjust(item.id, numQuantity);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="font-headline">تعديل كمية: {item.name}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 py-4">
          <p>الكمية الحالية في المخزون: <strong>{item.quantityInStock}</strong></p>
          <p>أدخل الكمية الجديدة للمنتج <strong>{item.name}</strong> في المخزون.</p>
          <div>
            <Label htmlFor="newQuantity" className="text-right">الكمية الجديدة</Label>
            <Input
              id="newQuantity"
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              min="0"
              required
              className="mt-1"
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
                <Button type="button" variant="outline">إلغاء</Button>
            </DialogClose>
            <Button type="submit">حفظ الكمية</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
