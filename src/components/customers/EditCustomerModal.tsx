'use client';

import type React from 'react';
import { useState, type FormEvent, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Customer, CustomerPatchData } from '@/types';
import { useToast } from '@/hooks/use-toast';

interface EditCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  customerToEdit: Customer | null;
  onEditCustomer: (customerId: string, customerData: CustomerPatchData) => void;
}

const customerStatuses = ["نشط", "غير نشط", "متوقع"];
const deliveryTypes = ["توصيل عادي", "استلام من المتجر", "توصيل سريع خاص", "توصيل مجاني", "أخرى"];


export default function EditCustomerModal({ isOpen, onClose, customerToEdit, onEditCustomer }: EditCustomerModalProps) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [status, setStatus] = useState<string>("نشط");
  const [deliveryType, setDeliveryType] = useState<string>(deliveryTypes[0]);
  const [region, setRegion] = useState('');

  useEffect(() => {
    if (customerToEdit && isOpen) {
      setName(customerToEdit.name);
      setPhone(customerToEdit.phone);
      setAddress(customerToEdit.address || '');
      setStatus(customerToEdit.status || "نشط");
      setDeliveryType(customerToEdit.deliveryType || deliveryTypes[0]);
      setRegion(customerToEdit.region || '');
    } else if (!isOpen) {
      setName('');
      setPhone('');
      setAddress('');
      setStatus("نشط");
      setDeliveryType(deliveryTypes[0]);
      setRegion('');
    }
  }, [customerToEdit, isOpen]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!customerToEdit) return;

    if (!name.trim() || !phone.trim()) {
      toast({
        title: "خطأ في الإدخال",
        description: "الرجاء ملء حقلي الاسم ورقم الهاتف.",
        variant: "destructive",
      });
      return;
    }
     if (!/^07[0-9]{9,}$/.test(phone.trim())) {
        toast({
            title: "خطأ في رقم الهاتف",
            description: "الرجاء إدخال رقم هاتف عراقي صالح (يبدأ بـ 07 ويتكون من 11 رقماً).",
            variant: "destructive"
        });
        return;
    }

    const patchData: CustomerPatchData = {};
    if (name.trim() !== customerToEdit.name) patchData.name = name.trim();
    if (phone.trim() !== customerToEdit.phone) patchData.phone = phone.trim();
    
    // Handle optional fields correctly: update if changed, set to undefined if cleared and was previously set
    if ((address.trim() || undefined) !== (customerToEdit.address || undefined)) patchData.address = address.trim() || undefined;
    if (status !== customerToEdit.status) patchData.status = status;
    if ((deliveryType || undefined) !== (customerToEdit.deliveryType || undefined)) patchData.deliveryType = deliveryType || undefined;
    if ((region.trim() || undefined) !== (customerToEdit.region || undefined)) patchData.region = region.trim() || undefined;


    if (Object.keys(patchData).length === 0) {
      // Removed info toast for "No changes"
      onClose();
      return;
    }
    
    onEditCustomer(customerToEdit.id, patchData);
    // Removed success toast
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="font-headline">تعديل العميل: {customerToEdit?.name}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 py-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="edit-cust-name">الاسم <span className="text-red-500">*</span></Label>
              <Input id="edit-cust-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="edit-cust-phone">رقم الهاتف <span className="text-red-500">*</span></Label>
              <Input id="edit-cust-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="مثال: 07xxxxxxxxx"/>
            </div>
          </div>
          <div>
            <Label htmlFor="edit-cust-address">العنوان</Label>
            <Textarea id="edit-cust-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="مثال: بغداد، المنصور، شارع الأميرات"/>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="edit-cust-status">الحالة <span className="text-red-500">*</span></Label>
              <Select dir="rtl" value={status} onValueChange={setStatus} required>
                <SelectTrigger id="edit-cust-status">
                  <SelectValue placeholder="اختر الحالة" />
                </SelectTrigger>
                <SelectContent>
                  {customerStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="edit-cust-deliveryType">نوع التوصيل</Label>
               <Select dir="rtl" value={deliveryType} onValueChange={setDeliveryType}>
                <SelectTrigger id="edit-cust-deliveryType">
                  <SelectValue placeholder="اختر نوع التوصيل" />
                </SelectTrigger>
                <SelectContent>
                  {deliveryTypes.map(dt => <SelectItem key={dt} value={dt}>{dt}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="edit-cust-region">المنطقة/المحافظة</Label>
            <Input id="edit-cust-region" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="مثال: بغداد، البصرة"/>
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
