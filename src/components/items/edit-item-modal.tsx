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
import { ScrollArea } from '@/components/ui/scroll-area';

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
  const [minSalePrice, setMinSalePrice] = useState('');
  const [maxSalePrice, setMaxSalePrice] = useState('');
  const [quantityInStock, setQuantityInStock] = useState('');
  const [newImageFiles, setNewImageFiles] = useState<File[]>([]);
  const [existingImageUrls, setExistingImageUrls] = useState<string[]>([]);
  const [measurements, setMeasurements] = useState('');
  const [notes, setNotes] = useState('');
  
  const resetAndClose = () => {
    // Reset all state variables
    setName('');
    setPurchasePrice('');
    setClientSalePrice('');
    setCustomerSalePrice('');
    setMinSalePrice('');
    setMaxSalePrice('');
    setQuantityInStock('');
    setNewImageFiles([]);
    setExistingImageUrls([]);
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
      setMinSalePrice(itemToEdit.minSalePrice?.toString() || '');
      setMaxSalePrice(itemToEdit.maxSalePrice?.toString() || '');
      setQuantityInStock(itemToEdit.quantityInStock.toString());
      setExistingImageUrls(itemToEdit.imageUrls || []);
      setMeasurements(itemToEdit.measurements || '');
      setNotes(itemToEdit.notes || '');
      setNewImageFiles([]); // Reset file input on open
    }
  }, [itemToEdit, isOpen]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!itemToEdit) return;

    const numQuantityInStock = parseInt(quantityInStock);
    if (isNaN(numQuantityInStock) || numQuantityInStock < 0) {
        toast({ title: "خطأ في الإدخال", description: "كمية المخزون يجب أن تكون رقمًا موجبًا أو صفر.", variant: "destructive" });
        return;
    }

    const updatedItemData: ItemPatchData = {};
    if (name !== itemToEdit.name) updatedItemData.name = name;
    if (parseFloat(purchasePrice) !== itemToEdit.purchasePrice) updatedItemData.purchasePrice = parseFloat(purchasePrice);
    if (parseFloat(clientSalePrice) !== itemToEdit.clientSalePrice) updatedItemData.clientSalePrice = parseFloat(clientSalePrice);
    if (parseFloat(customerSalePrice) !== itemToEdit.customerSalePrice) updatedItemData.customerSalePrice = parseFloat(customerSalePrice);
    if ((parseFloat(minSalePrice) || undefined) !== itemToEdit.minSalePrice) updatedItemData.minSalePrice = parseFloat(minSalePrice) || undefined;
    if ((parseFloat(maxSalePrice) || undefined) !== itemToEdit.maxSalePrice) updatedItemData.maxSalePrice = parseFloat(maxSalePrice) || undefined;
    if (numQuantityInStock !== itemToEdit.quantityInStock) updatedItemData.quantityInStock = numQuantityInStock;
    if (measurements !== (itemToEdit.measurements || '')) updatedItemData.measurements = measurements || undefined;
    if (notes !== (itemToEdit.notes || '')) updatedItemData.notes = notes || undefined;
    if (newImageFiles.length > 0) updatedItemData.imageFiles = newImageFiles;
    
    onEditItem(itemToEdit.id, updatedItemData);
    resetAndClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={resetAndClose} dir="rtl">
      <DialogContent className="sm:max-w-[600px] max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="font-headline">تعديل العنصر: {itemToEdit?.name}</DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-180px)] p-1 pr-4">
            <form onSubmit={handleSubmit} className="grid gap-4 py-4" id="editItemForm">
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
                <Label htmlFor="edit-minSalePrice">أدنى سعر للبيع (اختياري)</Label>
                <Input id="edit-minSalePrice" type="number" value={minSalePrice} onChange={(e) => setMinSalePrice(e.target.value)} placeholder="للتفاوض بواسطة AI"/>
                </div>
                <div>
                <Label htmlFor="edit-maxSalePrice">أعلى سعر للبيع (اختياري)</Label>
                <Input id="edit-maxSalePrice" type="number" value={maxSalePrice} onChange={(e) => setMaxSalePrice(e.target.value)} placeholder="للتفاوض بواسطة AI"/>
                </div>
                <div>
                <Label htmlFor="edit-quantityInStock">الكمية في المخزون <span className="text-red-500">*</span></Label>
                <Input id="edit-quantityInStock" type="number" value={quantityInStock} onChange={(e) => setQuantityInStock(e.target.value)} required min="0"/>
                </div>
            </div>
            <div>
                <Label>الصور الحالية</Label>
                <div className="mt-2 flex flex-wrap gap-2 p-2 border rounded-md min-h-[6rem] bg-muted/50">
                {existingImageUrls.length > 0 ? (
                    existingImageUrls.map((url, index) => (
                        <div key={index} className="relative w-20 h-20">
                            <Image src={url} alt={`Existing image ${index + 1}`} layout="fill" className="rounded-md object-cover" />
                        </div>
                    ))
                ) : (
                    <p className="text-xs text-muted-foreground self-center mx-auto">لا توجد صور حالية.</p>
                )}
                </div>
            </div>
            <div>
                <Label htmlFor="edit-imageFile">إضافة صور جديدة (ستتم إضافتها للصور الحالية)</Label>
                <Input 
                    id="edit-imageFile" 
                    type="file" 
                    multiple
                    accept="image/*"
                    onChange={(e) => setNewImageFiles(e.target.files ? Array.from(e.target.files) : [])}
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
            </form>
        </ScrollArea>
        <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">إغلاق</Button>
            </DialogClose>
            <Button type="submit" form="editItemForm">حفظ التعديلات</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
