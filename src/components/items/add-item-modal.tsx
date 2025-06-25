'use client';

import type React from 'react';
import { useState, type FormEvent } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ItemFormData } from '@/types'; 
import { useToast } from '@/hooks/use-toast';
import { Upload } from 'lucide-react';

interface AddItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddItem: (item: ItemFormData) => void; 
}

export default function AddItemModal({ isOpen, onClose, onAddItem }: AddItemModalProps) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [clientSalePrice, setClientSalePrice] = useState('');
  const [customerSalePrice, setCustomerSalePrice] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [measurements, setMeasurements] = useState('');
  const [notes, setNotes] = useState('');
  
  const resetForm = () => {
    setName('');
    setPurchasePrice('');
    setClientSalePrice('');
    setCustomerSalePrice('');
    setImageFile(null);
    setMeasurements('');
    setNotes('');
  };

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

    const itemPayload: ItemFormData = { 
      name,
      purchasePrice: parseFloat(purchasePrice),
      clientSalePrice: parseFloat(clientSalePrice),
      customerSalePrice: parseFloat(customerSalePrice),
      quantityInStock: 0,
    };

    if (imageFile) {
      itemPayload.imageFile = imageFile;
    }
    if (measurements) {
      itemPayload.measurements = measurements;
    }
    if (notes) {
      itemPayload.notes = notes;
    }

    onAddItem(itemPayload);
    resetForm();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if(!open) { resetForm(); onClose(); } }}>
      <DialogContent className="sm:max-w-[600px]" dir="rtl">
        <DialogHeader>
          <DialogTitle className="font-headline">إضافة عنصر جديد</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 py-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="name">الاسم <span className="text-red-500">*</span></Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="purchasePrice">سعر الشراء <span className="text-red-500">*</span></Label>
              <Input id="purchasePrice" type="number" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="clientSalePrice">سعر بيع العميل <span className="text-red-500">*</span></Label>
              <Input id="clientSalePrice" type="number" value={clientSalePrice} onChange={(e) => setClientSalePrice(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="customerSalePrice">سعر بيع الزبون <span className="text-red-500">*</span></Label>
              <Input id="customerSalePrice" type="number" value={customerSalePrice} onChange={(e) => setCustomerSalePrice(e.target.value)} required />
            </div>
          </div>
          <div>
            <Label htmlFor="imageFile">صورة المنتج</Label>
            <div className="flex items-center justify-between mt-1">
              <Input 
                id="imageFile" 
                type="file" 
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files ? e.target.files[0] : null)}
                className="col-span-3 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
              />
            </div>
            {imageFile && <p className="text-xs text-muted-foreground mt-2">الملف المختار: {imageFile.name}</p>}
          </div>
          <div>
            <Label htmlFor="measurements">القياسات</Label>
            <Input id="measurements" value={measurements} onChange={(e) => setMeasurements(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="notes">الملاحظات</Label>
            <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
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
