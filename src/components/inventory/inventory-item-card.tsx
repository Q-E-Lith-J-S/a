import type { Item } from '@/types';
import Image from 'next/image';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface InventoryItemCardProps {
  item: Item;
}

export default function InventoryItemCard({ item }: InventoryItemCardProps) {
  return (
    <Card className="shadow-md">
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
      <CardContent className="text-sm text-gray-600">
        <p className="text-gray-700 mb-1">
          <span className="font-semibold">الكمية المتوفرة:</span>
          <span className="text-primary font-bold text-2xl mr-2">{item.quantityInStock}</span>
        </p>
        <p>سعر بيع العميل: {item.clientSalePrice.toLocaleString()} د.ع</p>
        <p>سعر بيع الزبون: {item.customerSalePrice.toLocaleString()} د.ع</p>
      </CardContent>
    </Card>
  );
}
