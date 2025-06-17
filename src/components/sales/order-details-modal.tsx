
'use client';

import type React from 'react';
import type { Order, OrderDivisionStatus } from '@/types';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { ScrollArea } from '@/components/ui/scroll-area';
import Image from 'next/image';

interface OrderDetailsModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
}

// Helper function to get a safe image URL
const getSafeImageUrl = (url: string | undefined | null, placeholder: string): string => {
  if (!url || typeof url !== 'string' || url.trim() === "") {
    return placeholder;
  }
  const trimmedUrl = url.trim();
  // Check if it's a common web protocol or a root-relative path
  if (trimmedUrl.startsWith('http://') || trimmedUrl.startsWith('https://') || trimmedUrl.startsWith('/')) {
    try {
      // For relative paths starting with '/', provide a dummy base to new URL constructor
      new URL(trimmedUrl, trimmedUrl.startsWith('/') ? 'http://dummybase.com' : undefined);
      return trimmedUrl; // Looks like a valid URL or path
    } catch (e) {
      return placeholder; // Invalid URL structure
    }
  }
  return placeholder; // Does not start with known schemes or root path
};

export default function OrderDetailsModal({ order, isOpen, onClose }: OrderDetailsModalProps) {
  if (!order) return null;

  const statusTextMap = {
    pending: 'قيد التوصيل',
    delivered: 'واصل',
    returned: 'راجع',
  };

  const divisionStatusTextMap: Record<OrderDivisionStatus, string> = {
    divided: 'تم التقسيم',
    not_divided: 'لم يتم التقسيم',
  };

  const placeholderItemUrl = `https://placehold.co/64x64.png`;

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="font-headline">تفاصيل الطلب #{order.id.substring(0, 6)}</DialogTitle>
          <DialogDescription>
            حالة التوصيل: <span className="font-semibold">{statusTextMap[order.deliveryStatus]}</span> - حالة التقسيم: <span className="font-semibold">{divisionStatusTextMap[order.divisionStatus || 'not_divided']}</span> - تاريخ الطلب: {new Date(order.createdAt).toLocaleString('ar-EG')}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-250px)] p-1">
          <div className="space-y-4 text-sm text-foreground p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 p-4 bg-muted/50 rounded-lg">
              <p><strong>اسم الزبون:</strong> {order.customerName}</p>
              <p><strong>جهة البيع:</strong> {order.saleChannel === 'client' ? 'عميل' : 'زبون'}</p>
              <p><strong>رقم الهاتف:</strong> {order.phoneNumber || 'غير متوفر'}</p>
              <p className="md:col-span-2"><strong>ملاحظات:</strong> {order.notes || 'لا يوجد'}</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 p-4 bg-accent/20 rounded-lg">
                <p><strong>المجموع قبل الخصم:</strong> {order.calculatedTotalSalePrice.toLocaleString()} د.ع</p>
                {order.discountAmount && order.discountAmount > 0 && (
                    <p><strong>الخصم:</strong> {order.discountAmount.toLocaleString()} د.ع</p>
                )}
            </div>


            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center mt-4">
              <div className="p-3 bg-red-100 text-red-800 rounded-lg"><strong className="block">إجمالي الشراء</strong>{order.totalPurchaseCost.toLocaleString()} د.ع</div>
              <div className="p-3 bg-blue-100 text-blue-800 rounded-lg"><strong className="block">إجمالي البيع (الصافي)</strong>{order.totalSalePrice.toLocaleString()} د.ع</div>
              <div className="p-3 bg-green-100 text-green-800 rounded-lg"><strong className="block">إجمالي الربح</strong>{order.totalProfit.toLocaleString()} د.ع</div>
            </div>

            <h4 className="text-lg font-bold mt-6 mb-2 border-b pb-2 text-foreground">المنتجات في الطلب:</h4>
            <ul className="space-y-3">
              {order.items.map((item, index) => {
                const imageUrl = getSafeImageUrl(item.imageUrl, placeholderItemUrl);
                return (
                  <li key={index} className="flex items-center gap-4 py-2 border-b last:border-0">
                    <div className="relative w-16 h-16">
                      <Image
                        src={imageUrl}
                        alt={item.itemName}
                        layout="fill"
                        objectFit="cover"
                        className="rounded-md border"
                        data-ai-hint="ordered product"
                        onError={(e) => { 
                          // @ts-ignore
                          e.currentTarget.src = placeholderItemUrl; 
                        }}
                      />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-foreground">{item.itemName} (x{item.quantity})</p>
                      <p className="text-xs text-muted-foreground">سعر البيع للوحدة (قبل الخصم الكلي): {item.priceAtSale.toLocaleString()} د.ع</p>
                      <p className="text-xs text-muted-foreground">سعر الشراء للوحدة: {item.purchasePriceAtSale.toLocaleString()} د.ع</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </ScrollArea>
        <DialogFooter className="pt-4 border-t">
          <DialogClose asChild>
            <Button type="button" variant="outline">إغلاق</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
