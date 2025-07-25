'use client';

import type React from 'react';
import { useState, useMemo, useCallback } from 'react';
import type { Item, Order, ItemPatchData, Customer, UserRole, OrderItem } from '@/types';
import InventoryItemCard from './inventory-item-card';
import AddOrderModal from './add-order-modal';
import EditItemModal from '../items/edit-item-modal';
import ConfirmDeleteDialog from '../shared/confirm-delete-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PlusCircle, Warehouse, Search, XCircle, CalendarDays, ShoppingCart, Ban } from 'lucide-react';
import { Calendar } from "@/components/ui/calendar";
import { format, startOfDay, endOfDay } from 'date-fns';
import Fuse from 'fuse.js';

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

const fuseOptions = {
  keys: ['name'],
  threshold: 0.4,
  includeScore: true,
};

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

  const [cart, setCart] = useState<Map<string, number>>(new Map());

  const [itemNameSearch, setItemNameSearch] = useState('');
  const [minPurchasePrice, setMinPurchasePrice] = useState('');
  const [maxPurchasePrice, setMaxPurchasePrice] = useState('');
  const [minClientSalePrice, setMinClientSalePrice] = useState('');
  const [maxClientSalePrice, setMaxClientSalePrice] = useState('');
  const [minCustomerSalePrice, setMinCustomerSalePrice] = useState('');
  const [maxCustomerSalePrice, setMaxCustomerSalePrice] = useState('');
  const [minQuantityInStock, setMinQuantityInStock] = useState('');
  const [maxQuantityInStock, setMaxQuantityInStock] = useState('');
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined);
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined);
  const [isFilterPopoverOpen, setIsFilterPopoverOpen] = useState(false);

  const handleAddToCart = useCallback((item: Item, quantity: number) => {
    setCart(prevCart => {
        const newCart = new Map(prevCart);
        if (quantity > 0) {
            newCart.set(item.id, Math.min(quantity, item.quantityInStock));
        } else {
            newCart.delete(item.id);
        }
        return newCart;
    });
  }, []);

  const handleOpenOrderModal = () => {
    setIsAddOrderModalOpen(true);
  };

  const handleAddOrderAndClearCart = (orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalItemSalePrice' | 'storeId' | 'recipientName'> & { recipientName?: string; }): void => {
    onAddOrder(orderData);
    setCart(new Map()); // Clear cart after successful order
  }
  
  const handleClearCart = () => {
    setCart(new Map());
    // Directly call the modal's reset logic through a prop if possible
    // For now, we rely on the modal's own reset logic.
    // To ensure full reset, we can manually trigger a state-clearing function
    // in the AddOrderModal if we pass one down.
    // For now, setting cart to empty is the main task.
    // The AddOrderModal's `resetAllState` should also clear its own persistent state.
    // We will ensure the modal's `resetAllState` is called correctly.
    // A simple way is to pass a reset trigger to the modal.
    // Let's refine `add-order-modal` to handle this.
    
    // The issue is that the modal's *internal persistent state* is not cleared.
    // Let's create a clear function inside the modal and pass it up or handle it within.
    // We will pass the cart itself. If the cart is empty, the modal will reset its state.
  }

  const handleOpenEditItemModal = (item: Item) => {
    if (!canEditItems) return;
    setSelectedItemForEdit(item);
    setIsEditItemModalOpen(true);
  };

  const handleOpenRemoveInventoryDialog = (item: Item) => {
    if (!canEditItems) return;
    setItemToRemoveFromInventory(item);
    setIsConfirmRemoveInventoryDialogOpen(true);
  };

  const confirmRemoveItemFromInventory = () => {
    if (itemToRemoveFromInventory) {
      onSetStockToZero(itemToRemoveFromInventory.id);
      setCart(prevCart => {
        const newCart = new Map(prevCart);
        newCart.delete(itemToRemoveFromInventory.id);
        return newCart;
      });
    }
  };

  const clearAllFilters = () => {
    setItemNameSearch(''); setMinPurchasePrice(''); setMaxPurchasePrice('');
    setMinClientSalePrice(''); setMaxClientSalePrice('');
    setMinCustomerSalePrice(''); setMaxCustomerSalePrice('');
    setMinQuantityInStock(''); setMaxQuantityInStock('');
    setDateFrom(undefined); setDateTo(undefined);
  };

  const activeFilterCount = [
    itemNameSearch, minPurchasePrice, maxPurchasePrice, minClientSalePrice, maxClientSalePrice,
    minCustomerSalePrice, maxCustomerSalePrice, minQuantityInStock, maxQuantityInStock,
    dateFrom, dateTo
  ].filter(Boolean).length;

  const displayedInventoryItems = useMemo(() => {
    let filteredItems = allItems.filter(item => {
      const minPP = minPurchasePrice ? parseFloat(minPurchasePrice) : -Infinity;
      const maxPP = maxPurchasePrice ? parseFloat(maxPurchasePrice) : Infinity;
      const purchasePriceMatch = canSeePurchasePrices ? (item.purchasePrice >= minPP && item.purchasePrice <= maxPP) : true;
      const minCSP = minClientSalePrice ? parseFloat(minClientSalePrice) : -Infinity;
      const maxCSP = maxClientSalePrice ? parseFloat(maxClientSalePrice) : Infinity;
      const clientSalePriceMatch = item.clientSalePrice >= minCSP && item.clientSalePrice <= maxCSP;
      const minCustSP = minCustomerSalePrice ? parseFloat(minCustomerSalePrice) : -Infinity;
      const maxCustSP = maxCustomerSalePrice ? parseFloat(maxCustomerSalePrice) : Infinity;
      const customerSalePriceMatch = item.customerSalePrice >= minCustSP && item.customerSalePrice <= maxCustSP;
      const minQty = minQuantityInStock ? parseInt(minQuantityInStock, 10) : -Infinity;
      const maxQty = maxQuantityInStock ? parseInt(maxQuantityInStock, 10) : Infinity;
      const quantityMatch = item.quantityInStock >= minQty && item.quantityInStock <= maxQty;

      const itemDate = new Date(item.createdAt);
      const dateFromMatch = dateFrom ? itemDate >= startOfDay(dateFrom) : true;
      const dateToMatch = dateTo ? itemDate <= endOfDay(dateTo) : true;

      return purchasePriceMatch && clientSalePriceMatch && customerSalePriceMatch && quantityMatch && dateFromMatch && dateToMatch;
    });

    if (itemNameSearch.trim()) {
      const fuse = new Fuse(filteredItems, fuseOptions);
      return fuse.search(itemNameSearch.trim()).map(result => result.item);
    }

    return filteredItems;
  }, [allItems, itemNameSearch, minPurchasePrice, maxPurchasePrice, minClientSalePrice, maxClientSalePrice, minCustomerSalePrice, maxCustomerSalePrice, minQuantityInStock, maxQuantityInStock, dateFrom, dateTo, canSeePurchasePrices]);

  const cartItemsForModal: OrderItem[] = useMemo(() => {
    const items: OrderItem[] = [];
    cart.forEach((quantity, itemId) => {
        const itemDetails = allItems.find(i => i.id === itemId);
        if (itemDetails && quantity > 0) {
            let priceForChannel = itemDetails.customerSalePrice;
            if (currentUserRole === 'assistant' || currentUserRole === 'client') { 
                priceForChannel = itemDetails.clientSalePrice;
            }
            items.push({
                itemId: itemDetails.id,
                itemName: itemDetails.name,
                quantity: quantity,
                priceAtSale: priceForChannel, 
                purchasePriceAtSale: itemDetails.purchasePrice,
                imageUrl: itemDetails.imageUrls?.[0],
                isCustom: false,
            });
        }
    });
    return items;
  }, [cart, allItems, currentUserRole]);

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
                  <ScrollArea className="h-96">
                    <div className="grid gap-4 p-4">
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
                        <div className="grid grid-cols-2 gap-2">
                            <div><Label htmlFor="dateFromFilterInv">من تاريخ</Label><Popover><PopoverTrigger asChild><Button id="dateFromFilterInv" variant={"outline"} className={`w-full ${!dateFrom && "text-muted-foreground"}`}><CalendarDays className="ml-2 h-4 w-4" />{dateFrom ? format(dateFrom, "dd/MM/yy") : "اختر"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} initialFocus dir="rtl"/></PopoverContent></Popover></div>
                            <div><Label htmlFor="dateToFilterInv">إلى تاريخ</Label><Popover><PopoverTrigger asChild><Button id="dateToFilterInv" variant={"outline"} className={`w-full ${!dateTo && "text-muted-foreground"}`}><CalendarDays className="ml-2 h-4 w-4" />{dateTo ? format(dateTo, "dd/MM/yy") : "اختر"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={dateTo} onSelect={setDateTo} initialFocus dir="rtl" disabled={{ before: dateFrom }}/></PopoverContent></Popover></div>
                        </div>
                        <Button onClick={clearAllFilters} variant="ghost" className="text-red-600 hover:text-red-700"><XCircle className="ms-2 h-4 w-4" /> مسح الفلاتر</Button>
                      </div>
                    </div>
                  </ScrollArea>
                </PopoverContent>
            </Popover>
             {cart.size > 0 && (
                 <Button onClick={handleClearCart} variant="destructive">
                    <Ban className="ms-2 h-4 w-4" /> إلغاء الطلب
                </Button>
            )}
            <Button onClick={handleOpenOrderModal}>
              {cart.size > 0 ? <ShoppingCart className="ms-2 h-4 w-4" /> : <PlusCircle className="ms-2 h-4 w-4" />}
              {cart.size > 0 ? `إكمال الطلب (${cart.size} منتجات)` : 'إضافة طلب جديد'}
            </Button>
        </div>
      </div>

      {displayedInventoryItems.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {displayedInventoryItems.map((item) => (
            <InventoryItemCard
              key={item.id} item={item}
              cartQuantity={cart.get(item.id) || 0}
              onAddToCart={handleAddToCart}
              onEditItemDetails={handleOpenEditItemModal}
              onSetStockToZero={handleOpenRemoveInventoryDialog}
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
        isOpen={isAddOrderModalOpen}
        onClose={() => setIsAddOrderModalOpen(false)}
        inventoryItems={allItems}
        customers={customers}
        onAddOrder={handleAddOrderAndClearCart}
        initialCartItems={cartItemsForModal}
        setCart={setCart}
        clearCartAndState={handleClearCart}
      />
      {canEditItems && <EditItemModal itemToEdit={selectedItemForEdit} isOpen={isEditItemModalOpen} onClose={() => setIsEditItemModalOpen(false)} onEditItem={onEditItem} />}
      {canEditItems && <ConfirmDeleteDialog isOpen={isConfirmRemoveInventoryDialogOpen} onClose={() => setIsConfirmRemoveInventoryDialogOpen(false)} onConfirm={confirmRemoveItemFromInventory} title={`تصفير مخزون: ${itemToRemoveFromInventory?.name || ''}`} description="متأكد من تصفير كمية المنتج؟" confirmButtonText="نعم، قم بالتصفير" />}
    </div>
  );
}
