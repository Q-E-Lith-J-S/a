
import type { Item } from '@/types';
import Image from 'next/image';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Edit3, Trash2, PackageSearch } from 'lucide-react'; // Edit3 for stock adjustment

interface InventoryItemCardProps {
  item: Item;
  onAdjustQuantity: (item: Item) => void; // New prop for adjusting quantity
  onRemoveFromInventory: (item: Item) => void; // New prop for setting stock to zero
}

export default function InventoryItemCard({ item, onAdjustQuantity, onRemoveFromInventory }: InventoryItemCardProps) {
  return (
    <Card className="shadow-md flex flex-col">
      <CardHeader>
         <div className="relative w-full h-48 mb-4">
          <Image
            src={item.imageUrl || `https://placehold.co/600x400.png`}
            alt={item.name}
            layout="fill"
            objectFit="cover"
            className="rounded-lg border"
            data-ai-hint="inventory product"
            onError={(e) => {
              e.currentTarget.src = `https://placehold.co/600x400.png`;
            }}
          />
        </div>
        <CardTitle className="text-xl font-bold text-gray-800 mb-2">{item.name}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-gray-600 flex-grow">
        <p className="text-gray-700 mb-1">
          <span className="font-semibold">الكمية المتوفرة:</span>
          <span className="text-primary font-bold text-2xl mr-2">{item.quantityInStock}</span>
        </p>
        <p>سعر بيع العميل: {item.clientSalePrice.toLocaleString()} د.ع</p>
        <p>سعر بيع الزبون: {item.customerSalePrice.toLocaleString()} د.ع</p>
        {item.measurements && <p><span className="font-semibold">القياسات:</span> {item.measurements}</p>}
      </CardContent>
      <CardFooter className="mt-auto pt-4">
        <div className="flex w-full space-x-2 rtl:space-x-reverse">
            <Button onClick={() => onAdjustQuantity(item)} variant="outline" className="flex-1">
                <Edit3 className="ms-1 h-4 w-4" /> تعديل الكمية
            </Button>
            <Button onClick={() => onRemoveFromInventory(item)} variant="destructive" className="flex-1">
                <PackageSearch className="ms-1 h-4 w-4" /> تصفير المخزون
            </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
