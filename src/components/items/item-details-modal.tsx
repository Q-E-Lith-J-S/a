
'use client';

import type React from 'react';
import { useState } from 'react';
import type { Item, UserRole } from '@/types';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Badge } from '../ui/badge';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, EyeOff } from 'lucide-react';

interface ItemDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: Item | null;
  currentUserRole: UserRole | null;
  canSeePurchasePrices: boolean;
}

const getSafeImageUrl = (url: string | undefined | null, placeholder: string): string => {
  if (!url || typeof url !== 'string' || url.trim() === "") return placeholder;
  return url.trim();
};

export default function ItemDetailsModal({ isOpen, onClose, item, currentUserRole, canSeePurchasePrices }: ItemDetailsModalProps) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  if (!item) return null;

  const placeholderUrl = `https://placehold.co/600x400.png`;
  const images = item.imageUrls && item.imageUrls.length > 0 ? item.imageUrls : [placeholderUrl];

  const nextImage = () => {
    setCurrentImageIndex((prevIndex) => (prevIndex + 1) % images.length);
  };

  const prevImage = () => {
    setCurrentImageIndex((prevIndex) => (prevIndex - 1 + images.length) % images.length);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="font-headline">{item.name}</DialogTitle>
          <DialogDescription>
            تمت الإضافة في: {new Date(item.createdAt).toLocaleDateString('ar-EG')}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-200px)] p-1 pr-4">
          <div className="py-4 space-y-6">
            
            {/* Image Gallery */}
            <div className="relative w-full h-64 md:h-80 group">
              <Image
                src={getSafeImageUrl(images[currentImageIndex], placeholderUrl)}
                alt={`${item.name} image ${currentImageIndex + 1}`}
                layout="fill"
                objectFit="contain"
                className="rounded-lg border"
                onError={(e) => { (e.currentTarget as HTMLImageElement).src = placeholderUrl; }}
              />
              {images.length > 1 && (
                <>
                  <Button onClick={prevImage} variant="outline" size="icon" className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button onClick={nextImage} variant="outline" size="icon" className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-black/50 text-white text-xs px-2 py-1 rounded-full">
                    {currentImageIndex + 1} / {images.length}
                  </div>
                </>
              )}
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                <div className="p-3 bg-muted/50 rounded-lg">
                    <p className="font-semibold text-foreground">الكمية في المخزون</p>
                    <p className="text-lg font-bold text-primary">{item.quantityInStock.toLocaleString()}</p>
                </div>
                {canSeePurchasePrices ? (
                    <div className="p-3 bg-muted/50 rounded-lg">
                        <p className="font-semibold text-foreground">سعر الشراء</p>
                        <p className="text-lg text-red-600">{item.purchasePrice.toLocaleString()} د.ع</p>
                    </div>
                ) : (
                    <div className="p-3 bg-muted/50 rounded-lg flex items-center gap-2">
                         <EyeOff className="h-5 w-5 text-muted-foreground" />
                        <div>
                            <p className="font-semibold text-foreground">سعر الشراء</p>
                            <p className="text-muted-foreground">غير مصرح لك</p>
                        </div>
                    </div>
                )}
                 <div className="p-3 bg-muted/50 rounded-lg">
                    <p className="font-semibold text-foreground">سعر بيع العميل</p>
                    <p className="text-lg text-blue-600">{item.clientSalePrice.toLocaleString()} د.ع</p>
                </div>
                 <div className="p-3 bg-muted/50 rounded-lg">
                    <p className="font-semibold text-foreground">سعر بيع الزبون</p>
                    <p className="text-lg text-green-600">{item.customerSalePrice.toLocaleString()} د.ع</p>
                </div>
                {item.minSalePrice && (
                     <div className="p-3 bg-muted/50 rounded-lg">
                        <p className="font-semibold text-foreground">أدنى سعر بيع (لـ AI)</p>
                        <p>{item.minSalePrice.toLocaleString()} د.ع</p>
                    </div>
                )}
                 {item.maxSalePrice && (
                     <div className="p-3 bg-muted/50 rounded-lg">
                        <p className="font-semibold text-foreground">أعلى سعر بيع (لـ AI)</p>
                        <p>{item.maxSalePrice.toLocaleString()} د.ع</p>
                    </div>
                )}

                <div className="md:col-span-2 p-3 bg-muted/50 rounded-lg">
                    <p className="font-semibold text-foreground">القياسات</p>
                    <p>{item.measurements || 'غير محدد'}</p>
                </div>

                <div className="md:col-span-2 p-3 bg-muted/50 rounded-lg">
                    <p className="font-semibold text-foreground">الملاحظات</p>
                    <p className="whitespace-pre-wrap">{item.notes || 'لا يوجد'}</p>
                </div>
            </div>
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
