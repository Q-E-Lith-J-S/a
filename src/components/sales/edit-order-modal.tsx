
'use client';

import type React from 'react';
import { useState, type FormEvent, useEffect } from 'react';
import type { Order, OrderPatchData } from '@/types';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from '@/hooks/use-toast';

interface EditOrderModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onEditOrder: (orderId: string, orderPatch: OrderPatchData) => void;
}

export default function EditOrderModal({ order, isOpen, onClose, onEditOrder }: EditOrderModalProps) {
  const { toast } = useToast();
  const [customerName, setCustomerName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [discountAmount, setDiscountAmount] = useState('');
  
  // For display only, these are not directly editable here
  const [currentTotalSalePrice, setCurrentTotalSalePrice] = useState(0);
  const [currentCalculatedSubtotal, setCurrentCalculatedSubtotal] = useState(0);


  useEffect(() => {
    if (order && isOpen) {
      setCustomerName(order.customerName);
      setPhoneNumber(order.phoneNumber || '');
      setNotes(order.notes || '');
      setDiscountAmount(order.discountAmount?.toString() || '0');
      setCurrentTotalSalePrice(order.totalSalePrice);
      setCurrentCalculatedSubtotal(order.calculatedTotalSalePrice);
    } else if (!isOpen) {
        // Reset form when closed if not already reset by successful submit
        setCustomerName('');
        setPhoneNumber('');
        setNotes('');
        setDiscountAmount('');
        setCurrentTotalSalePrice(0);
        setCurrentCalculatedSubtotal(0);
    }
  }, [order, isOpen]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!order) return;

    if (!customerName) {
      toast({
        title: "خطأ في الإدخال",
        description: "اسم العميل مطلوب.",
        variant: "destructive",
      });
      return;
    }
    
    const parsedDiscount = parseFloat(discountAmount || '0');
    if (isNaN(parsedDiscount) || parsedDiscount < 0) {
        toast({
            title: "خطأ في الإدخال",
            description: "قيمة الخصم يجب أن تكون رقمًا موجبًا أو صفر.",
            variant: "destructive",
        });
        return;
    }

    const orderPatch: OrderPatchData = {};
    let hasChanges = false;

    if (customerName !== order.customerName) {
      orderPatch.customerName = customerName;
      hasChanges = true;
    }
    if (phoneNumber !== (order.phoneNumber || '')) {
      orderPatch.phoneNumber = phoneNumber || undefined; // Send undefined if empty to clear
      hasChanges = true;
    }
    if (notes !== (order.notes || '')) {
      orderPatch.notes = notes || undefined; // Send undefined if empty to clear
      hasChanges = true;
    }
    if (parsedDiscount !== (order.discountAmount || 0)) {
      orderPatch.discountAmount = parsedDiscount;
      hasChanges = true;
    }
    
    if (!hasChanges) {
        toast({
            title: "لا تغييرات",
            description: "لم يتم إجراء أي تغييرات على تفاصيل الطلب.",
        });
        onClose();
        return;
    }

    onEditOrder(order.id, orderPatch);
    onClose(); 
  };
  
  const newCalculatedTotalSalePrice = currentCalculatedSubtotal - parseFloat(discountAmount || '0');

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-[600px] max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="font-headline">تعديل الطلب #{order?.id.substring(0, 6)}</DialogTitle>
          <DialogDescription>
            قم بتعديل تفاصيل الطلب أدناه. تعديل المنتجات داخل الطلب غير مدعوم حاليًا.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-250px)] p-1">
            <form onSubmit={handleSubmit} className="grid gap-4 py-4">
            <div>
                <Label htmlFor="edit-customerName">اسم الزبون <span className="text-red-500">*</span></Label>
                <Input id="edit-customerName" value={customerName} onChange={(e) => setCustomerName(e.target.value)} required />
            </div>

            <div>
                <Label htmlFor="edit-phoneNumber">رقم الهاتف (اختياري)</Label>
                <Input id="edit-phoneNumber" type="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} />
            </div>

            <div>
                <Label htmlFor="edit-notes">الملاحظات (اختياري)</Label>
                <Textarea id="edit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            
            <div className="border-t pt-4 mt-2">
                <Label htmlFor="edit-subtotalDisplay">المجموع الفرعي للمنتجات (غير قابل للتعديل هنا)</Label>
                <Input id="edit-subtotalDisplay" type="text" value={`${currentCalculatedSubtotal.toLocaleString()} د.ع`} readOnly className="bg-muted/30 mt-1" />
            </div>

            <div>
                <Label htmlFor="edit-discountAmount">الخصم (اختياري)</Label>
                <Input 
                id="edit-discountAmount" 
                type="number" 
                value={discountAmount} 
                onChange={(e) => setDiscountAmount(e.target.value)} 
                placeholder="أدخل قيمة الخصم"
                min="0"
                className="mt-1"
                />
            </div>
            
            <div>
                <Label htmlFor="edit-finalPriceDisplay">
                السعر الإجمالي النهائي بعد الخصم (سيتم حسابه)
                </Label>
                <Input id="edit-finalPriceDisplay" type="text" value={`${(newCalculatedTotalSalePrice >=0 ? newCalculatedTotalSalePrice : 0).toLocaleString()} د.ع`} readOnly className="bg-muted/30 mt-1 font-bold text-primary" />
            </div>

            </form>
        </ScrollArea>
        <DialogFooter className="pt-4 border-t">
            <DialogClose asChild>
              <Button type="button" variant="outline">إلغاء</Button>
            </DialogClose>
            <Button type="submit" form="editOrderForm" onClick={handleSubmit}>حفظ التعديلات</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
