
import type { Item } from '@/types';
import Image from 'next/image';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Pencil, Trash2 } from 'lucide-react';

interface InventoryItemCardProps {
  item: Item;
  onEditItem: (item: Item) => void;
  onDeleteItem: (item: Item) => void;
}

export default function InventoryItemCard({ item, onEditItem, onDeleteItem }: InventoryItemCardProps) {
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
      </CardContent>
      <CardFooter className="mt-auto pt-4">
        <div className="flex w-full space-x-2 rtl:space-x-reverse">
            <Button onClick={() => onEditItem(item)} variant="outline" className="flex-1">
                <Pencil className="ms-1 h-4 w-4" /> تعديل
            </Button>
            <Button onClick={() => onDeleteItem(item)} variant="destructive" className="flex-1">
                <Trash2 className="ms-1 h-4 w-4" /> حذف
            </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
