'use client';

import type React from 'react';
import { useState, type FormEvent, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Item, ItemPatchData } from '@/types';
import { useToast } from '@/hooks/use-toast';
import Image from 'next/image';

interface EditItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemToEdit: Item | null;
  onEditItem: (itemId: string, itemData: ItemPatchData) => void;
}

export default function EditItemModal({ isOpen, onClose, itemToEdit, onEditItem }: EditItemModalProps) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [clientSalePrice, setClientSalePrice] = useState('');
  const [customerSalePrice, setCustomerSalePrice] = useState('');
  const [quantityInStock, setQuantityInStock] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrlPreview, setImageUrlPreview] = useState<string | null>(null);
  const [measurements, setMeasurements] = useState('');
  const [notes, setNotes] = useState('');
  
  const resetAndClose = () => {
    setName('');
    setPurchasePrice('');
    setClientSalePrice('');
    setCustomerSalePrice('');
    setQuantityInStock('');
    setImageFile(null);
    setImageUrlPreview(null);
    setMeasurements('');
    setNotes('');
    onClose();
  };

  useEffect(() => {
    if (itemToEdit && isOpen) {
      setName(itemToEdit.name);
      setPurchasePrice(itemToEdit.purchasePrice.toString());
      setClientSalePrice(itemToEdit.clientSalePrice.toString());
      setCustomerSalePrice(itemToEdit.customerSalePrice.toString());
      setQuantityInStock(itemToEdit.quantityInStock.toString());
      setImageUrlPreview(itemToEdit.imageUrl || null);
      setMeasurements(itemToEdit.measurements || '');
      setNotes(itemToEdit.notes || '');
      setImageFile(null); // Reset file input
    }
  }, [itemToEdit, isOpen]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!itemToEdit) return;

    if (!name || !purchasePrice || !clientSalePrice || !customerSalePrice || !quantityInStock) {
      toast({
        title: "خطأ في الإدخال",
        description: "الرجاء ملء جميع الحقول الإلزامية (الاسم، الأسعار، والكمية).",
        variant: "destructive",
      });
      return;
    }
    
    const numQuantityInStock = parseInt(quantityInStock);
    if (isNaN(numQuantityInStock) || numQuantityInStock < 0) {
        toast({
            title: "خطأ في الإدخال",
            description: "كمية المخزون يجب أن تكون رقمًا موجبًا أو صفر.",
            variant: "destructive",
        });
        return;
    }


    const updatedItemData: ItemPatchData = {};
    if (name !== itemToEdit.name) updatedItemData.name = name;
    if (parseFloat(purchasePrice) !== itemToEdit.purchasePrice) updatedItemData.purchasePrice = parseFloat(purchasePrice);
    if (parseFloat(clientSalePrice) !== itemToEdit.clientSalePrice) updatedItemData.clientSalePrice = parseFloat(clientSalePrice);
    if (parseFloat(customerSalePrice) !== itemToEdit.customerSalePrice) updatedItemData.customerSalePrice = parseFloat(customerSalePrice);
    if (numQuantityInStock !== itemToEdit.quantityInStock) updatedItemData.quantityInStock = numQuantityInStock;
    if (measurements !== (itemToEdit.measurements || '')) updatedItemData.measurements = measurements || undefined;
    if (notes !== (itemToEdit.notes || '')) updatedItemData.notes = notes || undefined;
    if (imageFile) updatedItemData.imageFile = imageFile;
    
    // Check if anything actually changed
    if (Object.keys(updatedItemData).length === 0) {
        resetAndClose();
        return;
    }

    onEditItem(itemToEdit.id, updatedItemData);
    resetAndClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={resetAndClose} dir="rtl">
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="font-headline">تعديل العنصر: {itemToEdit?.name}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 py-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="edit-name">الاسم <span className="text-red-500">*</span></Label>
              <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="edit-purchasePrice">سعر الشراء <span className="text-red-500">*</span></Label>
              <Input id="edit-purchasePrice" type="number" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="edit-clientSalePrice">سعر بيع العميل <span className="text-red-500">*</span></Label>
              <Input id="edit-clientSalePrice" type="number" value={clientSalePrice} onChange={(e) => setClientSalePrice(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="edit-customerSalePrice">سعر بيع الزبون <span className="text-red-500">*</span></Label>
              <Input id="edit-customerSalePrice" type="number" value={customerSalePrice} onChange={(e) => setCustomerSalePrice(e.target.value)} required />
            </div>
             <div>
              <Label htmlFor="edit-quantityInStock">الكمية في المخزون <span className="text-red-500">*</span></Label>
              <Input id="edit-quantityInStock" type="number" value={quantityInStock} onChange={(e) => setQuantityInStock(e.target.value)} required min="0"/>
            </div>
          </div>
          <div>
            <Label htmlFor="edit-imageFile">تغيير صورة المنتج</Label>
            {imageUrlPreview && !imageFile && (
                <div className="my-2">
                    <Image src={imageUrlPreview} alt="Preview" width={80} height={80} className="rounded-md border object-cover" />
                </div>
            )}
             <Input 
                id="edit-imageFile" 
                type="file" 
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files ? e.target.files[0] : null;
                  setImageFile(file);
                  if (file) {
                    setImageUrlPreview(URL.createObjectURL(file));
                  } else {
                    setImageUrlPreview(itemToEdit?.imageUrl || null);
                  }
                }}
                className="col-span-3 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
              />
          </div>
          <div>
            <Label htmlFor="edit-measurements">القياسات</Label>
            <Input id="edit-measurements" value={measurements} onChange={(e) => setMeasurements(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="edit-notes">الملاحظات</Label>
            <Textarea id="edit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">إغلاق</Button>
            </DialogClose>
            <Button type="submit">حفظ التعديلات</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
