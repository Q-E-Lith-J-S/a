'use client';

import type { Item, UserRole } from '@/types';
import Image from 'next/image';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Pencil, PackageSearch, AlertTriangle, EyeOff, DollarSign } from 'lucide-react'; 

interface InventoryItemCardProps {
  item: Item;
  onEditItemDetails: (item: Item) => void; 
  onRemoveFromInventory: (item: Item) => void; 
  currentUserRole: UserRole | null;
  canEditItems: boolean;
  canSeePurchasePrices: boolean;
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

const LOW_STOCK_THRESHOLD = 5;

export default function InventoryItemCard({ 
  item, onEditItemDetails, onRemoveFromInventory, 
  currentUserRole, canEditItems, canSeePurchasePrices
}: InventoryItemCardProps) {
  const placeholderUrl = `https://placehold.co/600x400.png`;
  const imageUrl = getSafeImageUrl(item.imageUrls?.[0], placeholderUrl);
  const isLowStock = item.quantityInStock < LOW_STOCK_THRESHOLD && item.quantityInStock > 0;
  const isOutOfStock = item.quantityInStock <= 0;

  return (
    <Card className="shadow-md flex flex-col">
      <CardHeader>
         <div className="relative w-full h-48 mb-4">
          <Image
            src={imageUrl} alt={item.name} layout="fill" objectFit="cover"
            className="rounded-lg border" data-ai-hint="inventory product"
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
      <CardContent className="text-sm text-gray-600 flex-grow space-y-1">
        <p className="text-gray-700 mb-1 flex items-center">
          <span className="font-semibold">الكمية المتوفرة:</span>
          <span className={`text-primary font-bold text-2xl mr-2 ${isLowStock ? 'text-orange-500' : ''} ${isOutOfStock ? 'text-red-600' : ''}`}>
            {item.quantityInStock}
          </span>
          {isLowStock && <AlertTriangle className="h-5 w-5 text-orange-500 ml-1" title={`أقل من ${LOW_STOCK_THRESHOLD}`} />}
          {isOutOfStock && <AlertTriangle className="h-5 w-5 text-red-600 ml-1" title="نفذت الكمية" />}
        </p>
        
        {currentUserRole === 'client' ? (
          <>
            <p className="flex items-center"><DollarSign className="h-4 w-4 ml-1 text-green-600"/> <span className="font-semibold">سعر الشراء لك:</span> <span className="mr-1">{item.clientSalePrice.toLocaleString()} د.ع</span></p>
            <p className="flex items-center"><DollarSign className="h-4 w-4 ml-1 text-blue-600"/> <span className="font-semibold">سعر البيع لزبونك:</span> <span className="mr-1">{item.customerSalePrice.toLocaleString()} د.ع</span></p>
          </>
        ) : canSeePurchasePrices ? (
          <>
            <p><span className="font-semibold">سعر الشراء:</span> {item.purchasePrice.toLocaleString()} د.ع</p>
            <p><span className="font-semibold">سعر بيع العميل:</span> {item.clientSalePrice.toLocaleString()} د.ع</p>
            <p><span className="font-semibold">سعر بيع الزبون:</span> {item.customerSalePrice.toLocaleString()} د.ع</p>
          </>
        ) : (
          <>
            <p className="flex items-center text-muted-foreground"><EyeOff className="h-4 w-4 mr-1 text-gray-400" /> سعر الشراء غير متاح</p>
            <p><span className="font-semibold">سعر بيع العميل:</span> {item.clientSalePrice.toLocaleString()} د.ع</p>
            <p><span className="font-semibold">سعر بيع الزبون:</span> {item.customerSalePrice.toLocaleString()} د.ع</p>
          </>
        )}

        {item.measurements && <p><span className="font-semibold">القياسات:</span> {item.measurements}</p>}
      </CardContent>
      <CardFooter className="mt-auto pt-4">
        <div className="flex w-full space-x-2 rtl:space-x-reverse">
            {canEditItems && (
              <Button onClick={() => onEditItemDetails(item)} variant="outline" className="flex-1">
                  <Pencil className="ms-1 h-4 w-4" /> تعديل التفاصيل
              </Button>
            )}
            {canEditItems && (
              <Button onClick={() => onRemoveFromInventory(item)} variant="destructive" className="flex-1" disabled={isOutOfStock}>
                  <PackageSearch className="ms-1 h-4 w-4" /> تصفير المخزون
              </Button>
            )}
        </div>
      </CardFooter>
    </Card>
  );
}
