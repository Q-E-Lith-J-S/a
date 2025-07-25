
'use client';

import type React from 'react';
import { useState, useMemo } from 'react';
import type { Item, ItemPatchData, ItemFormData, UserRole } from '@/types';
import ItemCard from './item-card';
import AddItemModal from './add-item-modal';
import PurchaseItemModal from './purchase-item-modal';
import EditItemModal from './edit-item-modal';
import ConfirmDeleteDialog from '../shared/confirm-delete-dialog';
import ItemDetailsModal from './item-details-modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Plus, PackageOpen, Search, XCircle, CalendarDays } from 'lucide-react';
import { Calendar } from "@/components/ui/calendar"; 
import { format, startOfDay, endOfDay } from 'date-fns'; 
import Fuse from 'fuse.js';
import { useAuth } from '@/contexts/AuthContext';


interface ItemsTabContentProps {
  items: Item[];
  onAddItem: (itemData: ItemFormData) => void; 
  onPurchaseItem: (item: Item, quantity: number) => void;
  onEditItem: (itemId: string, itemData: ItemPatchData) => void;
  onDeleteItem: (itemId: string) => void;
  canAddItem: boolean;
  canEditItems: boolean;
  canDeleteItems: boolean;
}

const fuseOptions = {
  keys: ['name'],
  threshold: 0.4, // Adjust for more or less strictness
  includeScore: true,
};

export default function ItemsTabContent({ 
  items, onAddItem, onPurchaseItem, onEditItem, onDeleteItem,
  canAddItem, canEditItems, canDeleteItems 
}: ItemsTabContentProps) {
  const { currentUserRole, currentUserPermissions } = useAuth();
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [selectedItemForPurchase, setSelectedItemForPurchase] = useState<Item | null>(null);
  
  const [isEditItemModalOpen, setIsEditItemModalOpen] = useState(false);
  const [selectedItemForEdit, setSelectedItemForEdit] = useState<Item | null>(null);

  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedItemForDetails, setSelectedItemForDetails] = useState<Item | null>(null);

  const [isConfirmDeleteDialogOpen, setIsConfirmDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<Item | null>(null);

  const [itemNameSearch, setItemNameSearch] = useState('');
  const [minPurchasePrice, setMinPurchasePrice] = useState('');
  const [maxPurchasePrice, setMaxPurchasePrice] = useState('');
  const [minClientSalePrice, setMinClientSalePrice] = useState('');
  const [maxClientSalePrice, setMaxClientSalePrice] = useState('');
  const [minCustomerSalePrice, setMinCustomerSalePrice] = useState('');
  const [maxCustomerSalePrice, setMaxCustomerSalePrice] = useState('');
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined); 
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined); 
  const [isFilterPopoverOpen, setIsFilterPopoverOpen] = useState(false);

  const handleOpenPurchaseModal = (item: Item) => {
    setSelectedItemForPurchase(item);
    setIsPurchaseModalOpen(true);
  };

  const handleOpenEditModal = (item: Item) => {
    if (!canEditItems) return;
    setSelectedItemForEdit(item);
    setIsEditItemModalOpen(true);
  };
  
  const handleOpenDetailsModal = (item: Item) => {
    setSelectedItemForDetails(item);
    setIsDetailsModalOpen(true);
  };

  const handleOpenDeleteDialog = (item: Item) => {
    if (!canDeleteItems) return;
    setItemToDelete(item);
    setIsConfirmDeleteDialogOpen(true);
  };

  const confirmDeleteItem = () => {
    if (itemToDelete) {
      onDeleteItem(itemToDelete.id);
    }
  };

  const clearAllFilters = (closePopover = true) => {
    setItemNameSearch('');
    setMinPurchasePrice(''); setMaxPurchasePrice('');
    setMinClientSalePrice(''); setMaxClientSalePrice('');
    setMinCustomerSalePrice(''); setMaxCustomerSalePrice('');
    setDateFrom(undefined); setDateTo(undefined);
    if (closePopover) setIsFilterPopoverOpen(false);
  };

  const activeFilterCount = [
    itemNameSearch, minPurchasePrice, maxPurchasePrice,
    minClientSalePrice, maxClientSalePrice, minCustomerSalePrice, maxCustomerSalePrice,
    dateFrom, dateTo
  ].filter(Boolean).length;

  const displayedItems = useMemo(() => {
    let filteredItems = items.filter(item => {
      const minPP = minPurchasePrice ? parseFloat(minPurchasePrice) : -Infinity;
      const maxPP = maxPurchasePrice ? parseFloat(maxPurchasePrice) : Infinity;
      const purchasePriceMatch = item.purchasePrice >= minPP && item.purchasePrice <= maxPP;
      
      const minCSP = minClientSalePrice ? parseFloat(minClientSalePrice) : -Infinity;
      const maxCSP = maxClientSalePrice ? parseFloat(maxClientSalePrice) : Infinity;
      const clientSalePriceMatch = item.clientSalePrice >= minCSP && item.clientSalePrice <= maxCSP;

      const minCustSP = minCustomerSalePrice ? parseFloat(minCustomerSalePrice) : -Infinity;
      const maxCustSP = maxCustomerSalePrice ? parseFloat(maxCustomerSalePrice) : Infinity;
      const customerSalePriceMatch = item.customerSalePrice >= minCustSP && item.customerSalePrice <= maxCustSP;

      const itemDate = new Date(item.createdAt);
      const dateFromMatch = dateFrom ? itemDate >= startOfDay(dateFrom) : true;
      const dateToMatch = dateTo ? itemDate <= endOfDay(dateTo) : true;
      
      return purchasePriceMatch && clientSalePriceMatch && customerSalePriceMatch && dateFromMatch && dateToMatch;
    });

    if (itemNameSearch.trim()) {
      const fuse = new Fuse(filteredItems, fuseOptions);
      return fuse.search(itemNameSearch.trim()).map(result => result.item);
    }

    return filteredItems;
  }, [items, itemNameSearch, minPurchasePrice, maxPurchasePrice, minClientSalePrice, maxClientSalePrice, minCustomerSalePrice, maxCustomerSalePrice, dateFrom, dateTo]);

  return (
    <div className="space-y-4">
       <div className="sticky top-[64px] z-30 bg-background/95 backdrop-blur-sm -mx-4 sm:-mx-6 px-4 sm:px-6 py-4 border-b">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                <h2 className="text-2xl font-bold text-card-foreground font-headline">العناصر</h2>
                <div className="flex items-center gap-2">
                <Popover open={isFilterPopoverOpen} onOpenChange={setIsFilterPopoverOpen}>
                    <PopoverTrigger asChild>
                    <Button variant="outline">
                        <Search className="ms-2 h-4 w-4" /> بحث وفلترة {activeFilterCount > 0 && `(${activeFilterCount})`}
                    </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80" align="end">
                    <div className="grid gap-4 max-h-[70vh] overflow-y-auto p-4">
                        <div className="space-y-2"><h4 className="font-medium">فلاتر العناصر</h4><p className="text-sm text-muted-foreground">عين الفلاتر.</p></div>
                        <div className="grid gap-2">
                        <div><Label htmlFor="itemNameSearchFltr">اسم العنصر</Label><Input id="itemNameSearchFltr" value={itemNameSearch} onChange={(e) => setItemNameSearch(e.target.value)} /></div>
                        <div className="grid grid-cols-2 gap-2">
                            <div><Label htmlFor="minPPFltr">أقل سعر شراء</Label><Input id="minPPFltr" type="number" value={minPurchasePrice} onChange={(e) => setMinPurchasePrice(e.target.value)} /></div>
                            <div><Label htmlFor="maxPPFltr">أقصى سعر شراء</Label><Input id="maxPPFltr" type="number" value={maxPurchasePrice} onChange={(e) => setMaxPurchasePrice(e.target.value)} /></div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div><Label htmlFor="minCSPFltr">أقل سعر عميل</Label><Input id="minCSPFltr" type="number" value={minClientSalePrice} onChange={(e) => setMinClientSalePrice(e.target.value)} /></div>
                            <div><Label htmlFor="maxCSPFltr">أقصى سعر عميل</Label><Input id="maxCSPFltr" type="number" value={maxClientSalePrice} onChange={(e) => setMaxClientSalePrice(e.target.value)} /></div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div><Label htmlFor="minCustSPFltr">أقل سعر زبون</Label><Input id="minCustSPFltr" type="number" value={minCustomerSalePrice} onChange={(e) => setMinCustomerSalePrice(e.target.value)} /></div>
                            <div><Label htmlFor="maxCustSPFltr">أقصى سعر زبون</Label><Input id="maxCustSPFltr" type="number" value={maxCustomerSalePrice} onChange={(e) => setMaxCustomerSalePrice(e.target.value)} /></div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div><Label htmlFor="dateFromFilterItems">من تاريخ</Label><Popover><PopoverTrigger asChild><Button id="dateFromFilterItems" variant={"outline"} className={`w-full ${!dateFrom && "text-muted-foreground"}`}><CalendarDays className="ml-2 h-4 w-4" />{dateFrom ? format(dateFrom, "dd/MM/yy") : "اختر تاريخ"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} initialFocus dir="rtl"/></PopoverContent></Popover></div>
                            <div><Label htmlFor="dateToFilterItems">إلى تاريخ</Label><Popover><PopoverTrigger asChild><Button id="dateToFilterItems" variant={"outline"} className={`w-full ${!dateTo && "text-muted-foreground"}`}><CalendarDays className="ml-2 h-4 w-4" />{dateTo ? format(dateTo, "dd/MM/yy") : "اختر تاريخ"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={dateTo} onSelect={setDateTo} initialFocus dir="rtl" disabled={{ before: dateFrom }}/></PopoverContent></Popover></div>
                        </div>
                        <Button onClick={() => clearAllFilters(true)} variant="ghost" className="text-red-600 hover:text-red-700"><XCircle className="ms-2 h-4 w-4" /> مسح الفلاتر</Button>
                        </div>
                    </div>
                    </PopoverContent>
                </Popover>
                {canAddItem && (
                    <Button onClick={() => setIsAddItemModalOpen(true)}> <Plus className="ms-2 h-4 w-4" /> إضافة عنصر </Button>
                )}
                </div>
            </div>
      </div>


      {displayedItems.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
          {displayedItems.map((item) => (
            <ItemCard 
              key={item.id} item={item} 
              onPurchase={handleOpenPurchaseModal}
              onEdit={handleOpenEditModal}
              onDelete={handleOpenDeleteDialog}
              onViewDetails={handleOpenDetailsModal}
              canEdit={canEditItems}
              canDelete={canDeleteItems}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          <PackageOpen className="mx-auto h-16 w-16 mb-4" />
          <p className="text-xl">{items.length === 0 ? 'لا توجد عناصر.' : 'لا عناصر تطابق الفلترة.'}</p>
        </div>
      )}

      {canAddItem && <AddItemModal isOpen={isAddItemModalOpen} onClose={() => setIsAddItemModalOpen(false)} onAddItem={onAddItem} />}
      <PurchaseItemModal item={selectedItemForPurchase} isOpen={isPurchaseModalOpen} onClose={() => setIsPurchaseModalOpen(false)} onConfirmPurchase={onPurchaseItem} />
      {canEditItems && <EditItemModal isOpen={isEditItemModalOpen} onClose={() => setIsEditItemModalOpen(false)} itemToEdit={selectedItemForEdit} onEditItem={onEditItem} />}
      <ItemDetailsModal 
        isOpen={isDetailsModalOpen} 
        onClose={() => setIsDetailsModalOpen(false)} 
        item={selectedItemForDetails}
        currentUserRole={currentUserRole}
        canSeePurchasePrices={currentUserPermissions?.canSeePurchasePrices ?? false}
      />
      {canDeleteItems && <ConfirmDeleteDialog isOpen={isConfirmDeleteDialogOpen} onClose={() => setIsConfirmDeleteDialogOpen(false)} onConfirm={confirmDeleteItem} title={`حذف: ${itemToDelete?.name || ''}`} description="متأكد من حذف العنصر؟" />}
    </div>
  );
}
