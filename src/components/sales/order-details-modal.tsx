
'use client';

import type React from 'react';
import type { Order, OrderDivisionStatus, CustomerTransactionStatus } from '@/types';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { ScrollArea } from '@/components/ui/scroll-area';
import Image from 'next/image';
import { Separator } from '../ui/separator';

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
  if (trimmedUrl.startsWith('http://') || trimmedUrl.startsWith('https://') || trimmedUrl.startsWith('/')) {
    try {
      new URL(trimmedUrl, trimmedUrl.startsWith('/') ? 'http://dummybase.com' : undefined);
      return trimmedUrl; 
    } catch (e) {
      return placeholder; 
    }
  }
  return placeholder; 
};

const endBuyerOrderStatusTextMap: Record<CustomerTransactionStatus, string> = {
  'قيد المعالجة': 'قيد المعالجة',
  'تم التوصيل': 'تم التوصيل',
  'راجع': 'راجع',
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

  let intermediaryProfit: number | null = null;
  if (order.isIntermediarySale && typeof order.intermediaryResalePrice === 'number' && typeof order.totalSalePrice === 'number') {
    intermediaryProfit = order.intermediaryResalePrice - order.totalSalePrice - (order.intermediaryDeliveryFee || 0);
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="font-headline">تفاصيل الطلب #{order.id.substring(0, 6)}</DialogTitle>
          <DialogDescription>
            حالة توصيل المتجر: <span className="font-semibold">{statusTextMap[order.deliveryStatus]}</span> - حالة التقسيم: <span className="font-semibold">{divisionStatusTextMap[order.divisionStatus || 'not_divided']}</span> - تاريخ الطلب: {new Date(order.createdAt).toLocaleString('ar-EG')}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-250px)] p-1">
          <div className="space-y-4 text-sm text-foreground p-4">
            
            <div className="p-4 bg-muted/30 rounded-lg space-y-2">
                <h4 className="text-md font-semibold text-primary border-b pb-1 mb-2">معلومات مستلم الطلب النهائي:</h4>
                <p><strong>الاسم:</strong> {order.finalBuyerName || order.customerName}</p> {/* Fallback to customerName for old data */}
                <p><strong>الهاتف:</strong> {order.finalBuyerPhone || order.phoneNumber || 'غير متوفر'}</p> {/* Fallback for old data */}
                <p><strong>العنوان:</strong> {order.finalBuyerAddress || 'غير متوفر'}</p>
            </div>
            
            {order.saleChannel === 'client' && (
                 <div className="p-4 bg-muted/40 rounded-lg space-y-2">
                    <h4 className="text-md font-semibold text-primary border-b pb-1 mb-2">معلومات العميل الوسيط:</h4>
                    <p><strong>اسم العميل الوسيط:</strong> {order.recipientName || 'غير محدد'}</p>
                    <p><strong>هاتف العميل الوسيط:</strong> {order.recipientPhone || 'غير متوفر'}</p>
                    {order.selectedCustomerId && <p><strong>معرف العميل المختار:</strong> <span className="text-xs font-mono">{order.selectedCustomerId}</span></p>}
                 </div>
            )}
            
            <div className="p-4 bg-muted/50 rounded-lg space-y-2">
                <h4 className="text-md font-semibold text-primary border-b pb-1 mb-2">معلومات الطلب العامة:</h4>
                <p><strong>جهة البيع الأصلية:</strong> {order.saleChannel === 'client' ? 'عميل وسيط' : 'زبون مباشر'}</p>
                 <p className="md:col-span-2"><strong>ملاحظات المتجر:</strong> {order.notes || 'لا يوجد'}</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 p-4 bg-accent/20 rounded-lg">
                <p><strong>المجموع قبل الخصم:</strong> {order.calculatedTotalItemSalePrice.toLocaleString()} د.ع</p>
                {order.discountAmount && order.discountAmount > 0 && (
                    <p><strong>الخصم:</strong> {order.discountAmount.toLocaleString()} د.ع</p>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center mt-4">
              <div className="p-3 bg-red-100 text-red-800 rounded-lg"><strong className="block">إجمالي الشراء (للمتجر)</strong>{order.totalPurchaseCost.toLocaleString()} د.ع</div>
              <div className="p-3 bg-blue-100 text-blue-800 rounded-lg"><strong className="block">إجمالي البيع (للمتجر)</strong>{order.totalSalePrice.toLocaleString()} د.ع</div>
              <div className="p-3 bg-green-100 text-green-800 rounded-lg"><strong className="block">ربح المتجر</strong>{order.totalProfit.toLocaleString()} د.ع</div>
            </div>

            {order.isIntermediarySale && order.saleChannel === 'client' && (
              <div className="mt-6 p-4 border-t border-blue-200 bg-blue-50 rounded-lg space-y-2">
                <h4 className="text-md font-bold text-blue-700">تفاصيل إعادة بيع الوسيط (للزبون النهائي):</h4>
                {/* finalBuyerName, Phone, Address are already shown above in their own section */}
                <p><strong>سعر بيع الوسيط للنهائي:</strong> {(order.intermediaryResalePrice || 0).toLocaleString()} د.ع</p>
                <p><strong>رسوم توصيل الوسيط:</strong> {(order.intermediaryDeliveryFee || 0).toLocaleString()} د.ع</p>
                <p><strong>حالة طلب الوسيط مع النهائي:</strong> {order.intermediaryOrderStatus ? endBuyerOrderStatusTextMap[order.intermediaryOrderStatus] : 'غير محدد'}</p>
                {intermediaryProfit !== null && (
                    <p className="font-semibold text-blue-700">ربح الوسيط من هذه العملية: <span className={intermediaryProfit >= 0 ? 'text-green-700' : 'text-red-700'}>{intermediaryProfit.toLocaleString()} د.ع</span></p>
                )}
              </div>
            )}


            <h4 className="text-lg font-bold mt-6 mb-2 border-b pb-2 text-foreground">المنتجات في الطلب:</h4>
            <ul className="space-y-3">
              {order.items.map((item, index) => {
                const imageUrl = item.isCustom ? placeholderItemUrl : getSafeImageUrl(item.imageUrl, placeholderItemUrl);
                return (
                  <li key={item.itemId || `custom-${index}`} className="flex items-center gap-4 py-2 border-b last:border-0">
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
                      <p className="font-semibold text-foreground">{item.itemName} (x{item.quantity}) {item.isCustom && <span className="text-xs text-blue-500">(منتج مخصص)</span>}</p>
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

    


