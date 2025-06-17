
'use client';

import type React from 'react';
import { useState, useMemo } from 'react';
import type { Item, ItemPatchData } from '@/types';
import ItemCard from './item-card';
import AddItemModal from './add-item-modal';
import PurchaseItemModal from './purchase-item-modal';
import EditItemModal from './edit-item-modal';
import ConfirmDeleteDialog from '../shared/confirm-delete-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Plus, PackageOpen, Search, XCircle } from 'lucide-react';

interface ItemsTabContentProps {
  items: Item[];
  onAddItem: (itemData: Omit<Item, 'id' | 'createdAt' | 'quantityInStock'>) => void;
  onPurchaseItem: (item: Item, quantity: number) => void;
  onEditItem: (itemId: string, itemData: ItemPatchData) => void;
  onDeleteItem: (itemId: string) => void;
}

export default function ItemsTabContent({ items, onAddItem, onPurchaseItem, onEditItem, onDeleteItem }: ItemsTabContentProps) {
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [selectedItemForPurchase, setSelectedItemForPurchase] = useState<Item | null>(null);
  
  const [isEditItemModalOpen, setIsEditItemModalOpen] = useState(false);
  const [selectedItemForEdit, setSelectedItemForEdit] = useState<Item | null>(null);

  const [isConfirmDeleteDialogOpen, setIsConfirmDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<Item | null>(null);

  // Filter states
  const [itemNameSearch, setItemNameSearch] = useState('');
  const [minPurchasePrice, setMinPurchasePrice] = useState('');
  const [maxPurchasePrice, setMaxPurchasePrice] = useState('');
  const [minClientSalePrice, setMinClientSalePrice] = useState('');
  const [maxClientSalePrice, setMaxClientSalePrice] = useState('');
  const [minCustomerSalePrice, setMinCustomerSalePrice] = useState('');
  const [maxCustomerSalePrice, setMaxCustomerSalePrice] = useState('');
  const [isFilterPopoverOpen, setIsFilterPopoverOpen] = useState(false);

  const handleOpenPurchaseModal = (item: Item) => {
    setSelectedItemForPurchase(item);
    setIsPurchaseModalOpen(true);
  };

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
      onDeleteItem(itemToDelete.id);
    }
  };

  const clearAllFilters = () => {
    setItemNameSearch('');
    setMinPurchasePrice('');
    setMaxPurchasePrice('');
    setMinClientSalePrice('');
    setMaxClientSalePrice('');
    setMinCustomerSalePrice('');
    setMaxCustomerSalePrice('');
  };

  const activeFilterCount = [
    itemNameSearch,
    minPurchasePrice, maxPurchasePrice,
    minClientSalePrice, maxClientSalePrice,
    minCustomerSalePrice, maxCustomerSalePrice
  ].filter(Boolean).length;

  const displayedItems = useMemo(() => {
    return items.filter(item => {
      const nameMatch = itemNameSearch ? item.name.toLowerCase().includes(itemNameSearch.toLowerCase()) : true;
      
      const purchasePriceNum = item.purchasePrice;
      const minPP = minPurchasePrice ? parseFloat(minPurchasePrice) : -Infinity;
      const maxPP = maxPurchasePrice ? parseFloat(maxPurchasePrice) : Infinity;
      const purchasePriceMatch = purchasePriceNum >= minPP && purchasePriceNum <= maxPP;

      const clientSalePriceNum = item.clientSalePrice;
      const minCSP = minClientSalePrice ? parseFloat(minClientSalePrice) : -Infinity;
      const maxCSP = maxClientSalePrice ? parseFloat(maxClientSalePrice) : Infinity;
      const clientSalePriceMatch = clientSalePriceNum >= minCSP && clientSalePriceNum <= maxCSP;
      
      const customerSalePriceNum = item.customerSalePrice;
      const minCustSP = minCustomerSalePrice ? parseFloat(minCustomerSalePrice) : -Infinity;
      const maxCustSP = maxCustomerSalePrice ? parseFloat(maxCustomerSalePrice) : Infinity;
      const customerSalePriceMatch = customerSalePriceNum >= minCustSP && customerSalePriceNum <= maxCustSP;

      return nameMatch && purchasePriceMatch && clientSalePriceMatch && customerSalePriceMatch;
    });
  }, [items, itemNameSearch, minPurchasePrice, maxPurchasePrice, minClientSalePrice, maxClientSalePrice, minCustomerSalePrice, maxCustomerSalePrice]);

  return (
    <div className="p-1 md:p-6 bg-card rounded-xl shadow-lg">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 border-b pb-4">
        <h2 className="text-3xl font-bold text-card-foreground font-headline">إدارة العناصر</h2>
        <div className="flex items-center gap-2 mt-4 sm:mt-0">
          <Popover open={isFilterPopoverOpen} onOpenChange={setIsFilterPopoverOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline">
                <Search className="ms-2 h-4 w-4" />
                بحث وفلترة {activeFilterCount > 0 && `(${activeFilterCount})`}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80" align="end">
              <div className="grid gap-4">
                <div className="space-y-2">
                  <h4 className="font-medium leading-none">فلاتر العناصر</h4>
                  <p className="text-sm text-muted-foreground">
                    قم بتعيين الفلاتر لعرض عناصر محددة.
                  </p>
                </div>
                <div className="grid gap-2">
                  <div>
                    <Label htmlFor="itemNameSearch">اسم العنصر</Label>
                    <Input id="itemNameSearch" value={itemNameSearch} onChange={(e) => setItemNameSearch(e.target.value)} placeholder="ابحث بالاسم..." />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="minPurchasePrice">أقل سعر شراء</Label>
                      <Input id="minPurchasePrice" type="number" value={minPurchasePrice} onChange={(e) => setMinPurchasePrice(e.target.value)} placeholder="من..." />
                    </div>
                    <div>
                      <Label htmlFor="maxPurchasePrice">أقصى سعر شراء</Label>
                      <Input id="maxPurchasePrice" type="number" value={maxPurchasePrice} onChange={(e) => setMaxPurchasePrice(e.target.value)} placeholder="إلى..." />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="minClientSalePrice">أقل سعر عميل</Label>
                      <Input id="minClientSalePrice" type="number" value={minClientSalePrice} onChange={(e) => setMinClientSalePrice(e.target.value)} placeholder="من..." />
                    </div>
                    <div>
                      <Label htmlFor="maxClientSalePrice">أقصى سعر عميل</Label>
                      <Input id="maxClientSalePrice" type="number" value={maxClientSalePrice} onChange={(e) => setMaxClientSalePrice(e.target.value)} placeholder="إلى..." />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="minCustomerSalePrice">أقل سعر زبون</Label>
                      <Input id="minCustomerSalePrice" type="number" value={minCustomerSalePrice} onChange={(e) => setMinCustomerSalePrice(e.target.value)} placeholder="من..." />
                    </div>
                    <div>
                      <Label htmlFor="maxCustomerSalePrice">أقصى سعر زبون</Label>
                      <Input id="maxCustomerSalePrice" type="number" value={maxCustomerSalePrice} onChange={(e) => setMaxCustomerSalePrice(e.target.value)} placeholder="إلى..." />
                    </div>
                  </div>
                  <Button onClick={clearAllFilters} variant="ghost" className="w-full justify-start text-red-600 hover:text-red-700">
                    <XCircle className="ms-2 h-4 w-4" />
                    مسح كل الفلاتر
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
          <Button onClick={() => setIsAddItemModalOpen(true)}>
            <Plus className="ms-2 h-4 w-4" />
            إضافة عنصر جديد
          </Button>
        </div>
      </div>

      {displayedItems.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {displayedItems.map((item) => (
            <ItemCard 
              key={item.id} 
              item={item} 
              onPurchase={handleOpenPurchaseModal}
              onEdit={handleOpenEditModal}
              onDelete={handleOpenDeleteDialog}
            />
          ))}
        </div>
      ) : (
        <div className="col-span-full text-center py-12 text-muted-foreground">
          <PackageOpen className="mx-auto h-16 w-16 mb-4" />
          <p className="text-xl">
            {items.length === 0 ? 'لا توجد عناصر مضافة بعد.' : 'لا توجد عناصر تطابق معايير البحث أو الفلترة الحالية.'}
          </p>
          <p>
            {items.length === 0 ? 'ابدأ بإضافة عنصر جديد لعرضه هنا.' : 'جرّب تعديل الفلاتر أو إضافة عناصر جديدة.'}
          </p>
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
      <EditItemModal
        isOpen={isEditItemModalOpen}
        onClose={() => setIsEditItemModalOpen(false)}
        itemToEdit={selectedItemForEdit}
        onEditItem={onEditItem}
      />
      <ConfirmDeleteDialog
        isOpen={isConfirmDeleteDialogOpen}
        onClose={() => setIsConfirmDeleteDialogOpen(false)}
        onConfirm={confirmDeleteItem}
        title={`حذف العنصر: ${itemToDelete?.name || ''}`}
        description="هل أنت متأكد أنك تريد حذف هذا العنصر؟ لا يمكن التراجع عن هذا الإجراء."
      />
    </div>
  );
}
