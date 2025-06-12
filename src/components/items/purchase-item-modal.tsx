'use client';

import type React from 'react';
import { useState, type FormEvent, useEffect } from 'react';
import type { Item } from '@/types';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from '@/hooks/use-toast';

interface PurchaseItemModalProps {
  item: Item | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirmPurchase: (item: Item, quantity: number) => void;
}

export default function PurchaseItemModal({ item, isOpen, onClose, onConfirmPurchase }: PurchaseItemModalProps) {
  const { toast } = useToast();
  const [quantity, setQuantity] = useState('1');

  useEffect(() => {
    if (isOpen) {
      setQuantity('1'); // Reset quantity when modal opens
    }
  }, [isOpen]);

  if (!item) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numQuantity = parseInt(quantity);
    if (isNaN(numQuantity) || numQuantity <= 0) {
      toast({
        title: "خطأ في الإدخال",
        description: "الرجاء إدخال كمية صحيحة (أكبر من صفر).",
        variant: "destructive",
      });
      return;
    }
    onConfirmPurchase(item, numQuantity);
    toast({
      title: "تم الشراء",
      description: `تم شراء ${numQuantity} من "${item.name}" وإضافتها للمخزون.`,
    });
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="font-headline">شراء {item.name}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 py-4">
          <p>أدخل الكمية التي تود شرائها من <strong>{item.name}</strong> لإضافتها للمخزون.</p>
          <div>
            <Label htmlFor="quantity" className="text-right">الكمية</Label>
            <Input
              id="quantity"
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              min="1"
              required
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
                <Button type="button" variant="outline">إلغاء</Button>
            </DialogClose>
            <Button type="submit" className="bg-green-600 hover:bg-green-700">شراء</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
