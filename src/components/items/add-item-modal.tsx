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
import Image from 'next/image';
import { ScrollArea } from '@/components/ui/scroll-area';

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
  const [minSalePrice, setMinSalePrice] = useState('');
  const [maxSalePrice, setMaxSalePrice] = useState('');
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [measurements, setMeasurements] = useState('');
  const [notes, setNotes] = useState('');
  
  const resetForm = () => {
    setName('');
    setPurchasePrice('');
    setClientSalePrice('');
    setCustomerSalePrice('');
    setMinSalePrice('');
    setMaxSalePrice('');
    setImageFiles([]);
    setMeasurements('');
    setNotes('');
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setImageFiles(Array.from(e.target.files));
    }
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
    
    if (minSalePrice) itemPayload.minSalePrice = parseFloat(minSalePrice);
    if (maxSalePrice) itemPayload.maxSalePrice = parseFloat(maxSalePrice);
    if (imageFiles.length > 0) itemPayload.imageFiles = imageFiles;
    if (measurements) itemPayload.measurements = measurements;
    if (notes) itemPayload.notes = notes;

    onAddItem(itemPayload);
    resetForm();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if(!open) { resetForm(); onClose(); } }}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh]" dir="rtl">
        <DialogHeader>
          <DialogTitle className="font-headline">إضافة عنصر جديد</DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-180px)] p-1 pr-4">
            <form onSubmit={handleSubmit} className="grid gap-4 py-4" id="addItemForm">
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
                <div>
                <Label htmlFor="minSalePrice">أدنى سعر للبيع (اختياري)</Label>
                <Input id="minSalePrice" type="number" value={minSalePrice} onChange={(e) => setMinSalePrice(e.target.value)} placeholder="للتفاوض بواسطة AI" />
                </div>
                <div>
                <Label htmlFor="maxSalePrice">أعلى سعر للبيع (اختياري)</Label>
                <Input id="maxSalePrice" type="number" value={maxSalePrice} onChange={(e) => setMaxSalePrice(e.target.value)} placeholder="للتفاوض بواسطة AI" />
                </div>
            </div>
            <div>
                <Label htmlFor="imageFile">صور المنتج (اختياري، الصورة الأولى هي الرئيسية)</Label>
                <Input 
                id="imageFile" 
                type="file" 
                accept="image/*"
                multiple
                onChange={handleImageChange}
                className="col-span-3 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
                />
                {imageFiles.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                        {imageFiles.map((file, index) => (
                            <div key={index} className="relative w-20 h-20">
                                <Image src={URL.createObjectURL(file)} alt={file.name} layout="fill" className="rounded-md object-cover" />
                            </div>
                        ))}
                    </div>
                )}
            </div>
            <div>
                <Label htmlFor="measurements">القياسات</Label>
                <Input id="measurements" value={measurements} onChange={(e) => setMeasurements(e.target.value)} />
            </div>
            <div>
                <Label htmlFor="notes">الملاحظات</Label>
                <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            </form>
        </ScrollArea>
        <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">إغلاق</Button>
            </DialogClose>
            <Button type="submit" form="addItemForm">حفظ العنصر</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
