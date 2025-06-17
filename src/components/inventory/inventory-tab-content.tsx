
'use client';

import type React from 'react';
import { useState, useMemo } from 'react';
import type { Item, Order, ItemPatchData } from '@/types';
import InventoryItemCard from './inventory-item-card';
import AddOrderModal from './add-order-modal';
import EditItemModal from '../items/edit-item-modal';
import ConfirmDeleteDialog from '../shared/confirm-delete-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PlusCircle, Warehouse, Search, XCircle } from 'lucide-react';

interface InventoryTabContentProps {
  inventoryItems: Item[]; // All items from Firestore
  onAddOrder: (orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalSalePrice'>) => void;
  onEditItem: (itemId: string, itemData: ItemPatchData) => void;
  onSetStockToZero: (itemId: string) => void; 
}

export default function InventoryTabContent({ 
  inventoryItems: allItems, // Renamed for clarity
  onAddOrder, 
  onEditItem,
  onSetStockToZero 
}: InventoryTabContentProps) {
  const [isAddOrderModalOpen, setIsAddOrderModalOpen] = useState(false);
  const [isEditItemModalOpen, setIsEditItemModalOpen] = useState(false);
  const [selectedItemForEdit, setSelectedItemForEdit] = useState<Item | null>(null);
  const [isConfirmRemoveInventoryDialogOpen, setIsConfirmRemoveInventoryDialogOpen] = useState(false);
  const [itemToRemoveFromInventory, setItemToRemoveFromInventory] = useState<Item | null>(null);

  // Filter states
  const [itemNameSearch, setItemNameSearch] = useState('');
  const [minPurchasePrice, setMinPurchasePrice] = useState('');
  const [maxPurchasePrice, setMaxPurchasePrice] = useState('');
  const [minClientSalePrice, setMinClientSalePrice] = useState('');
  const [maxClientSalePrice, setMaxClientSalePrice] = useState('');
  const [minCustomerSalePrice, setMinCustomerSalePrice] = useState('');
  const [maxCustomerSalePrice, setMaxCustomerSalePrice] = useState('');
  const [minQuantityInStock, setMinQuantityInStock] = useState('');
  const [maxQuantityInStock, setMaxQuantityInStock] = useState('');
  const [isFilterPopoverOpen, setIsFilterPopoverOpen] = useState(false);


  const handleOpenEditItemModal = (item: Item) => {
    setSelectedItemForEdit(item);
    setIsEditItemModalOpen(true);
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

  const clearAllFilters = () => {
    setItemNameSearch('');
    setMinPurchasePrice('');
    setMaxPurchasePrice('');
    setMinClientSalePrice('');
    setMaxClientSalePrice('');
    setMinCustomerSalePrice('');
    setMaxCustomerSalePrice('');
    setMinQuantityInStock('');
    setMaxQuantityInStock('');
  };

  const activeFilterCount = [
    itemNameSearch,
    minPurchasePrice, maxPurchasePrice,
    minClientSalePrice, maxClientSalePrice,
    minCustomerSalePrice, maxCustomerSalePrice,
    minQuantityInStock, maxQuantityInStock
  ].filter(Boolean).length;

  const displayedInventoryItems = useMemo(() => {
    // Inventory tab usually shows items with quantity > 0, but filtering might change this perception.
    // For now, we filter allItems and the card itself can show "0 in stock" if needed.
    // Or, we could add an initial filter: item.quantityInStock > 0 if that's the fixed requirement.
    // Let's filter allItems based on user criteria, and rely on card for 0 stock display.
    return allItems.filter(item => {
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

      const quantityNum = item.quantityInStock;
      const minQty = minQuantityInStock ? parseInt(minQuantityInStock, 10) : -Infinity;
      const maxQty = maxQuantityInStock ? parseInt(maxQuantityInStock, 10) : Infinity;
      const quantityMatch = quantityNum >= minQty && quantityNum <= maxQty;

      return nameMatch && purchasePriceMatch && clientSalePriceMatch && customerSalePriceMatch && quantityMatch;
    });
  }, [allItems, itemNameSearch, minPurchasePrice, maxPurchasePrice, minClientSalePrice, maxClientSalePrice, minCustomerSalePrice, maxCustomerSalePrice, minQuantityInStock, maxQuantityInStock]);
  
  const itemsAvailableForOrder = useMemo(() => allItems.filter(item => item.quantityInStock > 0), [allItems]);


  return (
    <div className="p-1 md:p-6 bg-card rounded-xl shadow-lg">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 border-b pb-4">
        <h2 className="text-3xl font-bold text-card-foreground font-headline">المخزون</h2>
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
                    <h4 className="font-medium leading-none">فلاتر المخزون</h4>
                    <p className="text-sm text-muted-foreground">
                        قم بتعيين الفلاتر لعرض منتجات محددة.
                    </p>
                    </div>
                    <div className="grid gap-2">
                    <div>
                        <Label htmlFor="invItemNameSearch">اسم المنتج</Label>
                        <Input id="invItemNameSearch" value={itemNameSearch} onChange={(e) => setItemNameSearch(e.target.value)} placeholder="ابحث بالاسم..." />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                        <Label htmlFor="invMinPurchasePrice">أقل سعر شراء</Label>
                        <Input id="invMinPurchasePrice" type="number" value={minPurchasePrice} onChange={(e) => setMinPurchasePrice(e.target.value)} placeholder="من..." />
                        </div>
                        <div>
                        <Label htmlFor="invMaxPurchasePrice">أقصى سعر شراء</Label>
                        <Input id="invMaxPurchasePrice" type="number" value={maxPurchasePrice} onChange={(e) => setMaxPurchasePrice(e.target.value)} placeholder="إلى..." />
                        </div>
                    </div>
                     <div className="grid grid-cols-2 gap-2">
                        <div>
                        <Label htmlFor="invMinClientSalePrice">أقل سعر عميل</Label>
                        <Input id="invMinClientSalePrice" type="number" value={minClientSalePrice} onChange={(e) => setMinClientSalePrice(e.target.value)} placeholder="من..." />
                        </div>
                        <div>
                        <Label htmlFor="invMaxClientSalePrice">أقصى سعر عميل</Label>
                        <Input id="invMaxClientSalePrice" type="number" value={maxClientSalePrice} onChange={(e) => setMaxClientSalePrice(e.target.value)} placeholder="إلى..." />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                        <Label htmlFor="invMinCustomerSalePrice">أقل سعر زبون</Label>
                        <Input id="invMinCustomerSalePrice" type="number" value={minCustomerSalePrice} onChange={(e) => setMinCustomerSalePrice(e.target.value)} placeholder="من..." />
                        </div>
                        <div>
                        <Label htmlFor="invMaxCustomerSalePrice">أقصى سعر زبون</Label>
                        <Input id="invMaxCustomerSalePrice" type="number" value={maxCustomerSalePrice} onChange={(e) => setMaxCustomerSalePrice(e.target.value)} placeholder="إلى..." />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                        <Label htmlFor="invMinQuantity">أقل كمية</Label>
                        <Input id="invMinQuantity" type="number" value={minQuantityInStock} onChange={(e) => setMinQuantityInStock(e.target.value)} placeholder="من..." />
                        </div>
                        <div>
                        <Label htmlFor="invMaxQuantity">أقصى كمية</Label>
                        <Input id="invMaxQuantity" type="number" value={maxQuantityInStock} onChange={(e) => setMaxQuantityInStock(e.target.value)} placeholder="إلى..." />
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
            <Button 
            onClick={() => setIsAddOrderModalOpen(true)} 
            disabled={itemsAvailableForOrder.length === 0}
            >
            <PlusCircle className="ms-2 h-4 w-4" />
            إضافة طلب جديد
            </Button>
        </div>
      </div>

      {displayedInventoryItems.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {displayedInventoryItems.map((item) => (
            <InventoryItemCard 
              key={item.id} 
              item={item}
              onEditItemDetails={handleOpenEditItemModal}
              onRemoveFromInventory={handleOpenRemoveInventoryDialog}
            />
          ))}
        </div>
      ) : (
        <div className="col-span-full text-center py-12 text-muted-foreground">
          <Warehouse className="mx-auto h-16 w-16 mb-4" />
          <p className="text-xl">
            {allItems.length === 0 ? 'المخزون فارغ حالياً.' : 'لا توجد منتجات تطابق معايير البحث أو الفلترة الحالية.'}
          </p>
          <p>
            {allItems.length === 0 ? 'قم بشراء عناصر من تبويب "العناصر" لإضافتها إلى المخزون.' : 'جرّب تعديل الفلاتر أو إضافة/شراء عناصر جديدة.'}
          </p>
        </div>
      )}

      <AddOrderModal
        isOpen={isAddOrderModalOpen}
        onClose={() => setIsAddOrderModalOpen(false)}
        inventoryItems={itemsAvailableForOrder}
        onAddOrder={onAddOrder}
      />
      <EditItemModal
        itemToEdit={selectedItemForEdit}
        isOpen={isEditItemModalOpen}
        onClose={() => setIsEditItemModalOpen(false)}
        onEditItem={onEditItem}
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
