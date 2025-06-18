
'use client';

import type React from 'react';
import { useState, type FormEvent, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { CustomerFormData } from '@/types';
import { useToast } from '@/hooks/use-toast';

interface AddCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCustomer: (customerData: CustomerFormData) => void;
}

const customerStatuses = ["نشط", "غير نشط", "متوقع"];
const deliveryTypes = ["توصيل عادي", "استلام من المتجر", "توصيل سريع خاص", "توصيل مجاني", "أخرى"];

export default function AddCustomerModal({ isOpen, onClose, onAddCustomer }: AddCustomerModalProps) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [status, setStatus] = useState<string>("نشط");
  const [deliveryType, setDeliveryType] = useState<string>(deliveryTypes[0]); // Default to first option
  const [region, setRegion] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName('');
      setPhone('');
      setAddress('');
      setStatus("نشط");
      setDeliveryType(deliveryTypes[0]);
      setRegion('');
    }
  }, [isOpen]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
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

    const customerPayload: CustomerFormData = {
      name: name.trim(),
      phone: phone.trim(),
      status,
      deliveryType, // Already a string from Select
    };

    if (address.trim()) customerPayload.address = address.trim();
    if (region.trim()) customerPayload.region = region.trim();
    
    onAddCustomer(customerPayload);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="font-headline">إضافة عميل جديد</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 py-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="add-cust-name">الاسم <span className="text-red-500">*</span></Label>
              <Input id="add-cust-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="add-cust-phone">رقم الهاتف <span className="text-red-500">*</span></Label>
              <Input id="add-cust-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="مثال: 07xxxxxxxxx" />
            </div>
          </div>
          <div>
            <Label htmlFor="add-cust-address">العنوان</Label>
            <Textarea id="add-cust-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="مثال: بغداد، المنصور، شارع الأميرات"/>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="add-cust-status">الحالة <span className="text-red-500">*</span></Label>
              <Select dir="rtl" value={status} onValueChange={setStatus} required>
                <SelectTrigger id="add-cust-status">
                  <SelectValue placeholder="اختر الحالة" />
                </SelectTrigger>
                <SelectContent>
                  {customerStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="add-cust-deliveryType">نوع التوصيل</Label>
              <Select dir="rtl" value={deliveryType} onValueChange={setDeliveryType}>
                <SelectTrigger id="add-cust-deliveryType">
                  <SelectValue placeholder="اختر نوع التوصيل" />
                </SelectTrigger>
                <SelectContent>
                  {deliveryTypes.map(dt => <SelectItem key={dt} value={dt}>{dt}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="add-cust-region">المنطقة/المحافظة</Label>
            <Input id="add-cust-region" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="مثال: بغداد، البصرة"/>
          </div>
          
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">إغلاق</Button>
            </DialogClose>
            <Button type="submit">حفظ العميل</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

