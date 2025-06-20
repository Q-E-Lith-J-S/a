
import type { Item } from '@/types';
import Image from 'next/image';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Pencil, PackageSearch, AlertTriangle } from 'lucide-react'; // Added AlertTriangle

interface InventoryItemCardProps {
  item: Item;
  onEditItemDetails: (item: Item) => void; 
  onRemoveFromInventory: (item: Item) => void; 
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

const LOW_STOCK_THRESHOLD = 5;

export default function InventoryItemCard({ item, onEditItemDetails, onRemoveFromInventory }: InventoryItemCardProps) {
  const placeholderUrl = `https://placehold.co/600x400.png`;
  const imageUrl = getSafeImageUrl(item.imageUrl, placeholderUrl);
  const isLowStock = item.quantityInStock < LOW_STOCK_THRESHOLD && item.quantityInStock > 0;
  const isOutOfStock = item.quantityInStock <= 0;


  return (
    <Card className="shadow-md flex flex-col">
      <CardHeader>
         <div className="relative w-full h-48 mb-4">
          <Image
            src={imageUrl}
            alt={item.name}
            layout="fill"
            objectFit="cover"
            className="rounded-lg border"
            data-ai-hint="inventory product"
            onError={(e) => {
              // @ts-ignore
              e.currentTarget.src = placeholderUrl;
            }}
          />
        </div>
        <CardTitle className="text-xl font-bold text-gray-800 mb-2">{item.name}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-gray-600 flex-grow">
        <p className="text-gray-700 mb-1 flex items-center">
          <span className="font-semibold">الكمية المتوفرة:</span>
          <span className={`text-primary font-bold text-2xl mr-2 ${isLowStock ? 'text-orange-500' : ''} ${isOutOfStock ? 'text-red-600' : ''}`}>
            {item.quantityInStock}
          </span>
          {isLowStock && <AlertTriangle className="h-5 w-5 text-orange-500 ml-1" title={`الكمية أقل من ${LOW_STOCK_THRESHOLD}`} />}
          {isOutOfStock && <AlertTriangle className="h-5 w-5 text-red-600 ml-1" title="نفذت الكمية" />}
        </p>
        <p>سعر شراء: {item.purchasePrice.toLocaleString()} د.ع</p>
        <p>سعر بيع العميل: {item.clientSalePrice.toLocaleString()} د.ع</p>
        <p>سعر بيع الزبون: {item.customerSalePrice.toLocaleString()} د.ع</p>
        {item.measurements && <p><span className="font-semibold">القياسات:</span> {item.measurements}</p>}
      </CardContent>
      <CardFooter className="mt-auto pt-4">
        <div className="flex w-full space-x-2 rtl:space-x-reverse">
            <Button onClick={() => onEditItemDetails(item)} variant="outline" className="flex-1">
                <Pencil className="ms-1 h-4 w-4" /> تعديل التفاصيل
            </Button>
            <Button onClick={() => onRemoveFromInventory(item)} variant="destructive" className="flex-1" disabled={isOutOfStock}>
                <PackageSearch className="ms-1 h-4 w-4" /> تصفير المخزون
            </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
