
'use client';

import type React from 'react';
import { useState } from 'react';
import type { Item, Order, ItemPatchData } from '@/types';
import InventoryItemCard from './inventory-item-card';
import AddOrderModal from './add-order-modal';
import EditItemModal from '../items/edit-item-modal'; // Changed from AdjustStockModal
import ConfirmDeleteDialog from '../shared/confirm-delete-dialog';
import { Button } from '@/components/ui/button';
import { PlusCircle, Warehouse } from 'lucide-react';

interface InventoryTabContentProps {
  inventoryItems: Item[];
  onAddOrder: (orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalSalePrice'>) => void;
  onEditItem: (itemId: string, itemData: ItemPatchData) => void; // For full item editing
  onSetStockToZero: (itemId: string) => void; 
}

export default function InventoryTabContent({ 
  inventoryItems, 
  onAddOrder, 
  onEditItem, // Changed from onAdjustStock
  onSetStockToZero 
}: InventoryTabContentProps) {
  const [isAddOrderModalOpen, setIsAddOrderModalOpen] = useState(false);
  const [isEditItemModalOpen, setIsEditItemModalOpen] = useState(false); // Changed
  const [selectedItemForEdit, setSelectedItemForEdit] = useState<Item | null>(null); // Changed
  const [isConfirmRemoveInventoryDialogOpen, setIsConfirmRemoveInventoryDialogOpen] = useState(false);
  const [itemToRemoveFromInventory, setItemToRemoveFromInventory] = useState<Item | null>(null);

  const handleOpenEditItemModal = (item: Item) => { // Changed
    setSelectedItemForEdit(item); // Changed
    setIsEditItemModalOpen(true); // Changed
  };

  const handleOpenRemoveInventoryDialog = (item: Item) => {
    setItemToRemoveFromInventory(item);
    setIsConfirmRemoveInventoryDialogOpen(true);
  };

  const confirmRemoveItemFromInventory = () => {
    if (itemToRemoveFromInventory) {
      onSetStockToZero(itemToRemoveFromInventory.id);
    }
  };

  return (
    <div className="p-1 md:p-6 bg-card rounded-xl shadow-lg">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 border-b pb-4">
        <h2 className="text-3xl font-bold text-card-foreground font-headline">المخزون</h2>
        <Button 
          onClick={() => setIsAddOrderModalOpen(true)} 
          disabled={inventoryItems.length === 0}
          className="mt-4 sm:mt-0"
        >
          <PlusCircle className="ms-2 h-4 w-4" />
          إضافة طلب جديد
        </Button>
      </div>

      {inventoryItems.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {inventoryItems.map((item) => (
            <InventoryItemCard 
              key={item.id} 
              item={item}
              onEditItemDetails={handleOpenEditItemModal} // Changed
              onRemoveFromInventory={handleOpenRemoveInventoryDialog}
            />
          ))}
        </div>
      ) : (
        <div className="col-span-full text-center py-12 text-muted-foreground">
          <Warehouse className="mx-auto h-16 w-16 mb-4" />
          <p className="text-xl">المخزون فارغ حالياً.</p>
          <p>قم بشراء عناصر من تبويب "العناصر" لإضافتها إلى المخزون.</p>
        </div>
      )}

      <AddOrderModal
        isOpen={isAddOrderModalOpen}
        onClose={() => setIsAddOrderModalOpen(false)}
        inventoryItems={inventoryItems}
        onAddOrder={onAddOrder}
      />
      <EditItemModal // Changed from AdjustStockModal
        itemToEdit={selectedItemForEdit} // Changed
        isOpen={isEditItemModalOpen} // Changed
        onClose={() => setIsEditItemModalOpen(false)} // Changed
        onEditItem={onEditItem} // Changed (pass the main handler)
      />
      <ConfirmDeleteDialog
        isOpen={isConfirmRemoveInventoryDialogOpen}
        onClose={() => setIsConfirmRemoveInventoryDialogOpen(false)}
        onConfirm={confirmRemoveItemFromInventory}
        title={`تصفير مخزون: ${itemToRemoveFromInventory?.name || ''}`}
        description="هل أنت متأكد أنك تريد تعيين كمية هذا المنتج في المخزون إلى صفر؟ سيؤدي هذا إلى إزالته من قائمة المخزون ولكنه لن يحذف العنصر الأساسي."
        confirmButtonText="نعم، قم بالتصفير"
      />
    </div>
  );
}

