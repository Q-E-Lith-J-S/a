
'use client';

import type React from 'react';
import { useState } from 'react';
import type { Item, Order, ItemPatchData } from '@/types';
import InventoryItemCard from './inventory-item-card';
import AddOrderModal from './add-order-modal';
import EditItemModal from '../items/edit-item-modal'; // Re-use EditItemModal
import ConfirmDeleteDialog from '../shared/confirm-delete-dialog'; // Re-use ConfirmDeleteDialog
import { Button } from '@/components/ui/button';
import { PlusCircle, Warehouse } from 'lucide-react';

interface InventoryTabContentProps {
  inventoryItems: Item[]; // These are items with quantityInStock > 0
  onAddOrder: (orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalSalePrice'>) => void;
  onEditItemMaster: (itemId: string, itemData: ItemPatchData) => void; // To edit the master item
  onDeleteItemMaster: (itemId: string) => void; // To delete the master item
}

export default function InventoryTabContent({ inventoryItems, onAddOrder, onEditItemMaster, onDeleteItemMaster }: InventoryTabContentProps) {
  const [isAddOrderModalOpen, setIsAddOrderModalOpen] = useState(false);

  const [isEditItemModalOpen, setIsEditItemModalOpen] = useState(false);
  const [selectedItemForEdit, setSelectedItemForEdit] = useState<Item | null>(null);

  const [isConfirmDeleteDialogOpen, setIsConfirmDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<Item | null>(null);

  const handleOpenEditModal = (item: Item) => {
    setSelectedItemForEdit(item);
    setIsEditItemModalOpen(true);
  };

  const handleOpenDeleteDialog = (item: Item) => {
    setItemToDelete(item);
    setIsConfirmDeleteDialogOpen(true);
  };

  const confirmDeleteItem = () => {
    if (itemToDelete) {
      onDeleteItemMaster(itemToDelete.id);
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
              onEditItem={handleOpenEditModal}
              onDeleteItem={handleOpenDeleteDialog}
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
      <EditItemModal
        isOpen={isEditItemModalOpen}
        onClose={() => setIsEditItemModalOpen(false)}
        itemToEdit={selectedItemForEdit}
        onEditItem={onEditItemMaster} // Pass the master item edit handler
      />
      <ConfirmDeleteDialog
        isOpen={isConfirmDeleteDialogOpen}
        onClose={() => setIsConfirmDeleteDialogOpen(false)}
        onConfirm={confirmDeleteItem}
        title={`حذف العنصر من المخزون والنظام: ${itemToDelete?.name || ''}`}
        description="هل أنت متأكد أنك تريد حذف هذا العنصر؟ سيتم حذفه من قائمة العناصر الرئيسية والمخزون. لا يمكن التراجع عن هذا الإجراء."
      />
    </div>
  );
}
