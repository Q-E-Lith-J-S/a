
'use client';

import type React from 'react';
import { useState, useMemo } from 'react';
import type { Item, Order, ItemPatchData, Customer, UserRole } from '@/types'; 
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
  inventoryItems: Item[]; 
  customers: Customer[]; 
  onAddOrder: (orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalItemSalePrice' | 'storeId' | 'recipientName'> & { recipientName?: string } ) => void;
  onEditItem: (itemId: string, itemData: ItemPatchData) => void;
  onSetStockToZero: (itemId: string) => void; 
  currentUserRole: UserRole | null;
  canEditItems: boolean;
  canSeePurchasePrices: boolean;
}

export default function InventoryTabContent({ 
  inventoryItems: allItems, 
  customers, 
  onAddOrder, 
  onEditItem,
  onSetStockToZero,
  currentUserRole,
  canEditItems,
  canSeePurchasePrices
}: InventoryTabContentProps) {
  const [isAddOrderModalOpen, setIsAddOrderModalOpen] = useState(false);
  const [isEditItemModalOpen, setIsEditItemModalOpen] = useState(false);
  const [selectedItemForEdit, setSelectedItemForEdit] = useState<Item | null>(null);
  const [isConfirmRemoveInventoryDialogOpen, setIsConfirmRemoveInventoryDialogOpen] = useState(false);
  const [itemToRemoveFromInventory, setItemToRemoveFromInventory] = useState<Item | null>(null);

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
    if (!canEditItems) return;
    setSelectedItemForEdit(item);
    setIsEditItemModalOpen(true);
  };

  const handleOpenRemoveInventoryDialog = (item: Item) => {
    if (!canEditItems) return; // Only users who can edit items can set stock to zero
    setItemToRemoveFromInventory(item);
    setIsConfirmRemoveInventoryDialogOpen(true);
  };

  const confirmRemoveItemFromInventory = () => {
    if (itemToRemoveFromInventory) {
      onSetStockToZero(itemToRemoveFromInventory.id);
    }
  };

  const clearAllFilters = () => {
    setItemNameSearch(''); setMinPurchasePrice(''); setMaxPurchasePrice('');
    setMinClientSalePrice(''); setMaxClientSalePrice('');
    setMinCustomerSalePrice(''); setMaxCustomerSalePrice('');
    setMinQuantityInStock(''); setMaxQuantityInStock('');
  };

  const activeFilterCount = [
    itemNameSearch, minPurchasePrice, maxPurchasePrice, minClientSalePrice, maxClientSalePrice,
    minCustomerSalePrice, maxCustomerSalePrice, minQuantityInStock, maxQuantityInStock
  ].filter(Boolean).length;

  const displayedInventoryItems = useMemo(() => {
    return allItems.filter(item => {
      const nameMatch = itemNameSearch ? item.name.toLowerCase().includes(itemNameSearch.toLowerCase()) : true;
      const minPP = minPurchasePrice ? parseFloat(minPurchasePrice) : -Infinity;
      const maxPP = maxPurchasePrice ? parseFloat(maxPurchasePrice) : Infinity;
      const purchasePriceMatch = item.purchasePrice >= minPP && item.purchasePrice <= maxPP;
      const minCSP = minClientSalePrice ? parseFloat(minClientSalePrice) : -Infinity;
      const maxCSP = maxClientSalePrice ? parseFloat(maxClientSalePrice) : Infinity;
      const clientSalePriceMatch = item.clientSalePrice >= minCSP && item.clientSalePrice <= maxCSP;
      const minCustSP = minCustomerSalePrice ? parseFloat(minCustomerSalePrice) : -Infinity;
      const maxCustSP = maxCustomerSalePrice ? parseFloat(maxCustomerSalePrice) : Infinity;
      const customerSalePriceMatch = item.customerSalePrice >= minCustSP && item.customerSalePrice <= maxCustSP;
      const minQty = minQuantityInStock ? parseInt(minQuantityInStock, 10) : -Infinity;
      const maxQty = maxQuantityInStock ? parseInt(maxQuantityInStock, 10) : Infinity;
      const quantityMatch = item.quantityInStock >= minQty && item.quantityInStock <= maxQty;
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
                <Button variant="outline"> <Search className="ms-2 h-4 w-4" /> بحث وفلترة {activeFilterCount > 0 && `(${activeFilterCount})`} </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80" align="end">
                <div className="grid gap-4">
                    <div className="space-y-2"><h4 className="font-medium">فلاتر المخزون</h4><p className="text-sm text-muted-foreground">عين الفلاتر.</p></div>
                    <div className="grid gap-2">
                    <div><Label htmlFor="invItemNameSearchFltr">اسم المنتج</Label><Input id="invItemNameSearchFltr" value={itemNameSearch} onChange={(e) => setItemNameSearch(e.target.value)} /></div>
                    {canSeePurchasePrices && (
                        <div className="grid grid-cols-2 gap-2">
                            <div><Label htmlFor="invMinPPFltr">أقل سعر شراء</Label><Input id="invMinPPFltr" type="number" value={minPurchasePrice} onChange={(e) => setMinPurchasePrice(e.target.value)} /></div>
                            <div><Label htmlFor="invMaxPPFltr">أقصى سعر شراء</Label><Input id="invMaxPPFltr" type="number" value={maxPurchasePrice} onChange={(e) => setMaxPurchasePrice(e.target.value)} /></div>
                        </div>
                    )}
                     <div className="grid grid-cols-2 gap-2">
                        <div><Label htmlFor="invMinCSPFltr">أقل سعر عميل</Label><Input id="invMinCSPFltr" type="number" value={minClientSalePrice} onChange={(e) => setMinClientSalePrice(e.target.value)} /></div>
                        <div><Label htmlFor="invMaxCSPFltr">أقصى سعر عميل</Label><Input id="invMaxCSPFltr" type="number" value={maxClientSalePrice} onChange={(e) => setMaxClientSalePrice(e.target.value)} /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <div><Label htmlFor="invMinCustSPFltr">أقل سعر زبون</Label><Input id="invMinCustSPFltr" type="number" value={minCustomerSalePrice} onChange={(e) => setMinCustomerSalePrice(e.target.value)} /></div>
                        <div><Label htmlFor="invMaxCustSPFltr">أقصى سعر زبون</Label><Input id="invMaxCustSPFltr" type="number" value={maxCustomerSalePrice} onChange={(e) => setMaxCustomerSalePrice(e.target.value)} /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <div><Label htmlFor="invMinQtyFltr">أقل كمية</Label><Input id="invMinQtyFltr" type="number" value={minQuantityInStock} onChange={(e) => setMinQuantityInStock(e.target.value)} /></div>
                        <div><Label htmlFor="invMaxQtyFltr">أقصى كمية</Label><Input id="invMaxQtyFltr" type="number" value={maxQuantityInStock} onChange={(e) => setMaxQuantityInStock(e.target.value)} /></div>
                    </div>
                    <Button onClick={clearAllFilters} variant="ghost" className="text-red-600 hover:text-red-700"><XCircle className="ms-2 h-4 w-4" /> مسح الفلاتر</Button>
                    </div>
                </div>
                </PopoverContent>
            </Popover>
            <Button onClick={() => setIsAddOrderModalOpen(true)} disabled={itemsAvailableForOrder.length === 0}>
              <PlusCircle className="ms-2 h-4 w-4" /> إضافة طلب جديد
            </Button>
        </div>
      </div>

      {displayedInventoryItems.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {displayedInventoryItems.map((item) => (
            <InventoryItemCard 
              key={item.id} item={item}
              onEditItemDetails={handleOpenEditItemModal}
              onRemoveFromInventory={handleOpenRemoveInventoryDialog}
              currentUserRole={currentUserRole}
              canEditItems={canEditItems}
              canSeePurchasePrices={canSeePurchasePrices}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          <Warehouse className="mx-auto h-16 w-16 mb-4" />
          <p className="text-xl">{allItems.length === 0 ? 'المخزون فارغ.' : 'لا منتجات تطابق الفلترة.'}</p>
        </div>
      )}

      <AddOrderModal
        isOpen={isAddOrderModalOpen} onClose={() => setIsAddOrderModalOpen(false)}
        inventoryItems={itemsAvailableForOrder} customers={customers} onAddOrder={onAddOrder}
      />
      {canEditItems && <EditItemModal itemToEdit={selectedItemForEdit} isOpen={isEditItemModalOpen} onClose={() => setIsEditItemModalOpen(false)} onEditItem={onEditItem} />}
      {canEditItems && <ConfirmDeleteDialog isOpen={isConfirmRemoveInventoryDialogOpen} onClose={() => setIsConfirmRemoveInventoryDialogOpen(false)} onConfirm={confirmRemoveItemFromInventory} title={`تصفير مخزون: ${itemToRemoveFromInventory?.name || ''}`} description="متأكد من تصفير كمية المنتج؟" confirmButtonText="نعم، قم بالتصفير" />}
    </div>
  );
}
