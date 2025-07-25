
'use client';

import type { Item } from '@/types';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { PlusCircle, Pencil, Trash2 } from 'lucide-react';

interface ItemCardProps {
  item: Item;
  onPurchase: (item: Item) => void;
  onEdit: (item: Item) => void;
  onDelete: (item: Item) => void;
  onViewDetails: (item: Item) => void;
  canEdit: boolean;
  canDelete: boolean;
}

const getSafeImageUrl = (url: string | undefined | null, placeholder: string): string => {
  if (!url || typeof url !== 'string' || url.trim() === "") return placeholder;
  const trimmedUrl = url.trim();
  if (trimmedUrl.startsWith('http://') || trimmedUrl.startsWith('https://') || trimmedUrl.startsWith('/')) {
    try { new URL(trimmedUrl, trimmedUrl.startsWith('/') ? 'http://dummybase.com' : undefined); return trimmedUrl; }
    catch (e) { return placeholder; }
  }
  return placeholder;
};

export default function ItemCard({ item, onPurchase, onEdit, onDelete, onViewDetails, canEdit, canDelete }: ItemCardProps) {
  const placeholderUrl = `https://placehold.co/600x400.png`;
  const imageUrl = getSafeImageUrl(item.imageUrls?.[0], placeholderUrl);

  return (
    <Card 
      className="flex flex-col justify-between shadow-lg hover:shadow-xl transition-shadow duration-300 cursor-pointer"
      onClick={() => onViewDetails(item)}
    >
      <CardHeader>
        <div className="relative w-full h-48 mb-4">
          <Image
            src={imageUrl} alt={item.name} layout="fill" objectFit="cover"
            className="rounded-lg border" data-ai-hint="product image"
            onError={(e) => { (e.currentTarget as HTMLImageElement).src = placeholderUrl; }}
          />
           {item.imageUrls && item.imageUrls.length > 1 && (
            <div className="absolute bottom-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded-full">
              +{item.imageUrls.length - 1} صور
            </div>
          )}
        </div>
        <CardTitle className="text-xl font-bold text-gray-800 mb-2">{item.name}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-gray-600 space-y-1">
        <p><span className="font-semibold">سعر الشراء:</span> {item.purchasePrice.toLocaleString()} د.ع</p>
        <p><span className="font-semibold">بيع عميل:</span> {item.clientSalePrice.toLocaleString()} د.ع</p>
        <p><span className="font-semibold">بيع زبون:</span> {item.customerSalePrice.toLocaleString()} د.ع</p>
        {item.measurements && <p><span className="font-semibold">القياسات:</span> {item.measurements}</p>}
        {item.notes && <p><span className="font-semibold">ملاحظات:</span> {item.notes}</p>}
        <p className="text-xs text-gray-400 mt-2">أضيف في: {new Date(item.createdAt).toLocaleString('ar-EG')}</p>
      </CardContent>
      <CardFooter 
        className="flex-col space-y-2"
        onClick={(e) => e.stopPropagation()} // Prevent card click when interacting with footer
      >
        <Button onClick={() => onPurchase(item)} className="w-full bg-green-600 hover:bg-green-700">
          <PlusCircle className="ms-2 h-4 w-4" /> شراء (إضافة للمخزون)
        </Button>
        <div className="flex w-full space-x-2 rtl:space-x-reverse">
            {canEdit && (
              <Button onClick={() => onEdit(item)} variant="outline" className="flex-1">
                  <Pencil className="ms-1 h-4 w-4" /> تعديل
              </Button>
            )}
            {canDelete && (
              <Button onClick={() => onDelete(item)} variant="destructive" className="flex-1">
                  <Trash2 className="ms-1 h-4 w-4" /> حذف
              </Button>
            )}
        </div>
      </CardFooter>
    </Card>
  );
}
