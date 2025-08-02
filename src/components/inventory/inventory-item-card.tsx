

'use client';

import type { Item, UserRole } from '@/types';
import Image from 'next/image';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Pencil, PackageSearch, AlertTriangle, EyeOff, DollarSign, Plus, Minus, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '../ui/badge';

interface InventoryItemCardProps {
  item: Item;
  onEditItemDetails: (item: Item) => void;
  onViewItemDetails: (item: Item) => void;
  onSetStockToZero: (item: Item) => void;
  onAddToCart: (item: Item, quantity: number) => void;
  cartQuantity: number;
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
  item, onEditItemDetails, onViewItemDetails, onSetStockToZero, onAddToCart, cartQuantity,
  currentUserRole, canEditItems, canSeePurchasePrices
}: InventoryItemCardProps) {
  const placeholderUrl = `https://placehold.co/600x400.png`;
  const imageUrl = getSafeImageUrl(item.imageUrls?.[0], placeholderUrl);
  const isLowStock = item.quantityInStock < LOW_STOCK_THRESHOLD && item.quantityInStock > 0;
  const isOutOfStock = item.quantityInStock <= 0;

  const handleQuantityChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (value === '') {
      onAddToCart(item, 0); 
    } else {
      const newQuantity = parseInt(value, 10);
      if (!isNaN(newQuantity) && newQuantity >= 0) {
        onAddToCart(item, Math.min(newQuantity, item.quantityInStock));
      }
    }
  };

  const handleIncrement = () => {
    if (cartQuantity < item.quantityInStock) {
        onAddToCart(item, cartQuantity + 1);
    }
  };

  const handleDecrement = () => {
    if (cartQuantity > 0) {
        onAddToCart(item, cartQuantity - 1);
    }
  };


  return (
    <Card 
        className={cn("shadow-md flex flex-col transition-all duration-200 cursor-pointer", cartQuantity > 0 ? "border-primary ring-2 ring-primary/50" : "border-border")}
        onClick={() => onViewItemDetails(item)}
    >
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
          {cartQuantity > 0 && (
            <Badge className="absolute top-2 right-2 flex items-center gap-1 text-lg h-8">
                <Check /> {cartQuantity}
            </Badge>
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
            <p className="flex items-center"><DollarSign className="h-4 w-4 ml-1 text-red-600"/> <span className="font-semibold">سعر الشراء لك من المتجر:</span> <span className="mr-1">{item.clientSalePrice.toLocaleString()} د.ع</span></p>
            <p className="flex items-center"><DollarSign className="h-4 w-4 ml-1 text-green-600"/> <span className="font-semibold">سعر بيعك المقترح للزبون:</span> <span className="mr-1">{item.customerSalePrice.toLocaleString()} د.ع</span></p>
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
       <CardFooter 
          className="mt-auto pt-4 flex-col gap-2"
          onClick={(e) => e.stopPropagation()} // Prevent card click when using controls
       >
            <div className="flex w-full items-center gap-2">
                <Button onClick={handleDecrement} variant="outline" size="icon" className="h-10 w-10" disabled={isOutOfStock || cartQuantity === 0}>
                    <Minus className="h-4 w-4" />
                </Button>
                <Input
                    type="number"
                    value={cartQuantity}
                    onChange={handleQuantityChange}
                    className="h-10 text-center text-lg font-bold"
                    placeholder="0"
                    disabled={isOutOfStock}
                    max={item.quantityInStock}
                    min="0"
                />
                <Button onClick={handleIncrement} variant="outline" size="icon" className="h-10 w-10" disabled={isOutOfStock || cartQuantity >= item.quantityInStock}>
                    <Plus className="h-4 w-4" />
                </Button>
            </div>
            <div className="flex w-full space-x-2 rtl:space-x-reverse mt-2">
                {canEditItems && (
                <Button onClick={() => onEditItemDetails(item)} variant="outline" className="flex-1">
                    <Pencil className="ms-1 h-4 w-4" /> تعديل
                </Button>
                )}
                {canEditItems && (
                <Button onClick={() => onSetStockToZero(item)} variant="destructive" className="flex-1" disabled={isOutOfStock}>
                    <PackageSearch className="ms-1 h-4 w-4" /> تصفير
                </Button>
                )}
            </div>
      </CardFooter>
    </Card>
  );
}
