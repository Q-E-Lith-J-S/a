
'use client';

import type React from 'react';
import { useState, type FormEvent } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Item } from '@/types';
import { useToast } from '@/hooks/use-toast';

interface AddItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddItem: (item: Omit<Item, 'id' | 'createdAt' | 'quantityInStock'>) => void;
}

export default function AddItemModal({ isOpen, onClose, onAddItem }: AddItemModalProps) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [clientSalePrice, setClientSalePrice] = useState('');
  const [customerSalePrice, setCustomerSalePrice] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [measurements, setMeasurements] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name || !purchasePrice || !clientSalePrice || !customerSalePrice) {
      toast({
        title: "خطأ في الإدخال",
        description: "الرجاء ملء جميع الحقول الإلزامية (الاسم والأسعار).",
        variant: "destructive",
      });
      return;
    }

    const itemPayload: Omit<Item, 'id' | 'createdAt' | 'quantityInStock'> = {
      name,
      purchasePrice: parseFloat(purchasePrice),
      clientSalePrice: parseFloat(clientSalePrice),
      customerSalePrice: parseFloat(customerSalePrice),
    };

    if (imageUrl) {
      itemPayload.imageUrl = imageUrl;
    }
    if (measurements) {
      itemPayload.measurements = measurements;
    }
    if (notes) {
      itemPayload.notes = notes;
    }

    onAddItem(itemPayload);
    
    toast({
      title: "نجاح إضافة العنصر",
      description: `تم تسجيل العنصر "${name}" في النظام بنجاح.`,
    });
    // Reset form and close
    setName('');
    setPurchasePrice('');
    setClientSalePrice('');
    setCustomerSalePrice('');
    setImageUrl('');
    setMeasurements('');
    setNotes('');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="font-headline">إضافة عنصر جديد</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 py-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="name" className="text-right">الاسم <span className="text-red-500">*</span></Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required className="col-span-3" />
            </div>
            <div>
              <Label htmlFor="purchasePrice" className="text-right">سعر الشراء <span className="text-red-500">*</span></Label>
              <Input id="purchasePrice" type="number" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} required className="col-span-3" />
            </div>
            <div>
              <Label htmlFor="clientSalePrice" className="text-right">سعر بيع العميل <span className="text-red-500">*</span></Label>
              <Input id="clientSalePrice" type="number" value={clientSalePrice} onChange={(e) => setClientSalePrice(e.target.value)} required className="col-span-3" />
            </div>
            <div>
              <Label htmlFor="customerSalePrice" className="text-right">سعر بيع الزبون <span className="text-red-500">*</span></Label>
              <Input id="customerSalePrice" type="number" value={customerSalePrice} onChange={(e) => setCustomerSalePrice(e.target.value)} required className="col-span-3" />
            </div>
          </div>
          <div>
            <Label htmlFor="imageUrl" className="text-right">رابط الصورة</Label>
            <Input id="imageUrl" type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className="col-span-3" />
          </div>
          <div>
            <Label htmlFor="measurements" className="text-right">القياسات</Label>
            <Input id="measurements" value={measurements} onChange={(e) => setMeasurements(e.target.value)} className="col-span-3" />
          </div>
          <div>
            <Label htmlFor="notes" className="text-right">الملاحظات</Label>
            <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="col-span-3" />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">إغلاق</Button>
            </DialogClose>
            <Button type="submit">حفظ العنصر</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
