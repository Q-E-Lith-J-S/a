'use client';

import type React from 'react';
import { useState } from 'react';
import type { Item } from '@/types';
import ItemCard from './item-card';
import AddItemModal from './add-item-modal';
import PurchaseItemModal from './purchase-item-modal';
import { Button } from '@/components/ui/button';
import { Plus, PackageOpen } from 'lucide-react';

interface ItemsTabContentProps {
  items: Item[];
  onAddItem: (itemData: Omit<Item, 'id' | 'createdAt' | 'quantityInStock'>) => void;
  onPurchaseItem: (item: Item, quantity: number) => void;
}

export default function ItemsTabContent({ items, onAddItem, onPurchaseItem }: ItemsTabContentProps) {
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [selectedItemForPurchase, setSelectedItemForPurchase] = useState<Item | null>(null);

  const handleOpenPurchaseModal = (item: Item) => {
    setSelectedItemForPurchase(item);
    setIsPurchaseModalOpen(true);
  };

  return (
    <div className="p-1 md:p-6 bg-card rounded-xl shadow-lg">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 border-b pb-4">
        <h2 className="text-3xl font-bold text-card-foreground font-headline">إدارة العناصر</h2>
        <Button onClick={() => setIsAddItemModalOpen(true)} className="mt-4 sm:mt-0">
          <Plus className="ms-2 h-4 w-4" />
          إضافة عنصر جديد
        </Button>
      </div>

      {items.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} onPurchase={handleOpenPurchaseModal} />
          ))}
        </div>
      ) : (
        <div className="col-span-full text-center py-12 text-muted-foreground">
          <PackageOpen className="mx-auto h-16 w-16 mb-4" />
          <p className="text-xl">لا توجد عناصر مضافة بعد.</p>
          <p>ابدأ بإضافة عنصر جديد لعرضه هنا.</p>
        </div>
      )}

      <AddItemModal
        isOpen={isAddItemModalOpen}
        onClose={() => setIsAddItemModalOpen(false)}
        onAddItem={onAddItem}
      />
      <PurchaseItemModal
        item={selectedItemForPurchase}
        isOpen={isPurchaseModalOpen}
        onClose={() => setIsPurchaseModalOpen(false)}
        onConfirmPurchase={onPurchaseItem}
      />
    </div>
  );
}
