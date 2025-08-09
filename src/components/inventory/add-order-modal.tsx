
'use client';

import type React from 'react';
import { useState, type FormEvent, useEffect, useMemo, useCallback } from 'react';
import type { Item, Order, OrderItem, Customer, UserRole } from '@/types';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Checkbox } from "@/components/ui/checkbox";
import { PlusCircle, Trash2, Check, ChevronsUpDown, PackagePlus, Upload, Edit } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import Image from 'next/image';


interface AddOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventoryItems: Item[];
  customers: Customer[];
  onAddOrder: (orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalItemSalePrice' | 'storeId'> & { imageFiles?: File[] }) => void;
  initialCartItems?: OrderItem[];
  setCart: (cart: Map<string, number>) => void;
  clearCartAndState: () => void;
}

interface SelectedProductForOrder extends OrderItem {
  maxQuantity?: number;
}

// Persistent state outside component to survive unmounts
let persistentFormData: any = {};
let persistentSelectedProducts: SelectedProductForOrder[] = [];

export default function AddOrderModal({ 
    isOpen, onClose, inventoryItems, customers, onAddOrder, 
    initialCartItems = [], setCart, clearCartAndState 
}: AddOrderModalProps) {
  const { toast } = useToast();
  const { user, currentUserRole, activeUserCustomerId } = useAuth();

  // Primary recipient fields
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientAddress, setRecipientAddress] = useState('');
  
  // Client-specific fields
  const [selectedClientId, setSelectedClientId] = useState<string | undefined>(undefined);
  
  const [saleChannel, setSaleChannel] = useState<'customer' | 'client'>('customer');
  const [selectedProducts, setSelectedProducts] = useState<SelectedProductForOrder[]>([]);

  const [discount, setDiscount] = useState('');
  const [manualTotalSalePrice, setManualTotalSalePrice] = useState('');
  const [notes, setNotes] = useState('');
  const [orderImageFiles, setOrderImageFiles] = useState<File[]>([]);

  const [calculatedSubtotal, setCalculatedSubtotal] = useState(0);
  const [priceAfterDiscount, setPriceAfterDiscount] = useState(0);

  // Secondary Sale State
  const [isSecondarySale, setIsSecondarySale] = useState(false);
  const [finalBuyerName, setFinalBuyerName] = useState('');
  const [finalBuyerPhone, setFinalBuyerPhone] = useState('');
  const [finalBuyerAddress, setFinalBuyerAddress] = useState('');
  const [primaryClientSalePriceToSecondaryInput, setPrimaryClientSalePriceToSecondaryInput] = useState('');
  const [secondarySaleDiscountInput, setSecondarySaleDiscountInput] = useState('');
  const [calculatedPrimaryClientProfit, setCalculatedPrimaryClientProfit] = useState(0);

  // Combobox states
  const [clientComboboxOpen, setClientComboboxOpen] = useState(false);
  const [secondaryClientComboboxOpen, setSecondaryClientComboboxOpen] = useState(false);

  const [showCustomProductForm, setShowCustomProductForm] = useState(false);
  const [customProductName, setCustomProductName] = useState('');
  const [customProductPurchasePrice, setCustomProductPurchasePrice] = useState('');
  const [customProductSalePrice, setCustomProductSalePrice] = useState('');
  const [customProductQuantity, setCustomProductQuantity] = useState('1');
  
  const saveState = useCallback(() => {
    persistentFormData = {
        recipientName, recipientPhone, recipientAddress,
        selectedClientId, 
        saleChannel, discount, manualTotalSalePrice, notes,
        isSecondarySale, finalBuyerName, finalBuyerPhone, finalBuyerAddress,
        primaryClientSalePriceToSecondaryInput,
        secondarySaleDiscountInput,
    };
    persistentSelectedProducts = selectedProducts;
  }, [
      recipientName, recipientPhone, recipientAddress,
      selectedClientId, 
      saleChannel, discount, manualTotalSalePrice, notes,
      isSecondarySale, finalBuyerName, finalBuyerPhone, finalBuyerAddress,
      primaryClientSalePriceToSecondaryInput, selectedProducts, secondarySaleDiscountInput
  ]);

  const restoreState = () => {
    setRecipientName(persistentFormData.recipientName || '');
    setRecipientPhone(persistentFormData.recipientPhone || '');
    setRecipientAddress(persistentFormData.recipientAddress || '');
    setSelectedClientId(persistentFormData.selectedClientId);
    setSaleChannel(persistentFormData.saleChannel || 'customer');
    setDiscount(persistentFormData.discount || '');
    setManualTotalSalePrice(persistentFormData.manualTotalSalePrice || '');
    setNotes(persistentFormData.notes || '');
    setIsSecondarySale(persistentFormData.isSecondarySale || false);
    setFinalBuyerName(persistentFormData.finalBuyerName || '');
    setFinalBuyerPhone(persistentFormData.finalBuyerPhone || '');
    setFinalBuyerAddress(persistentFormData.finalBuyerAddress || '');
    setPrimaryClientSalePriceToSecondaryInput(persistentFormData.primaryClientSalePriceToSecondaryInput || '');
    setSecondarySaleDiscountInput(persistentFormData.secondarySaleDiscountInput || '');
  };

  const resetAllState = useCallback(() => {
    persistentFormData = {};
    persistentSelectedProducts = [];
    clearCartAndState();
    onClose();
  }, [onClose, clearCartAndState]);

  useEffect(() => {
    if (initialCartItems.length === 0) {
        persistentSelectedProducts = [];
    }
    
    if (isOpen) {
      if (initialCartItems.length > 0) {
        const cartItemsWithMaxQty = initialCartItems.map(item => {
            const inventoryItem = inventoryItems.find(i => i.id === item.itemId);
            return {
                ...item,
                maxQuantity: inventoryItem?.quantityInStock || 0,
            };
        });
        setSelectedProducts(cartItemsWithMaxQty);
        persistentSelectedProducts = cartItemsWithMaxQty; 
      } else {
        setSelectedProducts(persistentSelectedProducts);
      }
      
      restoreState();
      
      const isClientOrAssistant = currentUserRole === 'client' || currentUserRole === 'assistant';
      if (isClientOrAssistant) {
          setSaleChannel('client');
          if (activeUserCustomerId) {
            const clientSelf = customers.find(c => c.id === activeUserCustomerId);
            if (clientSelf) {
                setSelectedClientId(clientSelf.id);
                setRecipientName(clientSelf.name);
                setRecipientPhone(clientSelf.phone || '');
            }
          }
      }
    } else {
        saveState();
    }
  }, [isOpen, initialCartItems, inventoryItems, currentUserRole, activeUserCustomerId, customers]);


  useEffect(() => {
    let subtotal = 0;
    selectedProducts.forEach(prod => { subtotal += prod.priceAtSale * prod.quantity; });
    setCalculatedSubtotal(subtotal);
    const parsedDiscount = parseFloat(discount || '0');
    const currentPriceAfterDiscount = subtotal - parsedDiscount;
    setPriceAfterDiscount(currentPriceAfterDiscount);
    if (!manualTotalSalePrice || parseFloat(manualTotalSalePrice) === (subtotal - (parseFloat(discount || '0') || 0) ) ) {
        setManualTotalSalePrice(currentPriceAfterDiscount >= 0 ? currentPriceAfterDiscount.toFixed(0) : '0');
    }
  }, [selectedProducts, discount, manualTotalSalePrice]);

  useEffect(() => {
    if (saleChannel === 'client' && isSecondarySale) {
      const storeSalePriceToPrimaryClient = parseFloat(manualTotalSalePrice || '0');
      const primaryClientSaleToSecondaryClient = parseFloat(primaryClientSalePriceToSecondaryInput || '0');
      const secondaryDiscount = parseFloat(secondarySaleDiscountInput || '0');

      if (!isNaN(storeSalePriceToPrimaryClient) && !isNaN(primaryClientSaleToSecondaryClient)) {
        setCalculatedPrimaryClientProfit(primaryClientSaleToSecondaryClient - storeSalePriceToPrimaryClient - secondaryDiscount);
      } else { setCalculatedPrimaryClientProfit(0); }
    } else { setCalculatedPrimaryClientProfit(0); }
  }, [saleChannel, isSecondarySale, manualTotalSalePrice, primaryClientSalePriceToSecondaryInput, secondarySaleDiscountInput]);

  const handleAddCustomProductToOrder = () => {
    if (!customProductName.trim() || !customProductPurchasePrice || !customProductSalePrice || !customProductQuantity) {
      toast({ title: "خطأ", description: "يرجى ملء جميع حقول المنتج المخصص.", variant: "destructive" }); return;
    }
    const purchasePrice = parseFloat(customProductPurchasePrice); const salePrice = parseFloat(customProductSalePrice); const quantity = parseInt(customProductQuantity, 10);
    if (isNaN(purchasePrice) || isNaN(salePrice) || isNaN(quantity) || quantity <= 0) {
      toast({ title: "خطأ", description: "قيم رقمية صالحة للأسعار والكمية مطلوبة.", variant: "destructive" }); return;
    }
    setSelectedProducts(prev => [...prev, {
      itemName: customProductName.trim(), quantity: quantity, priceAtSale: salePrice, purchasePriceAtSale: purchasePrice, isCustom: true,
    }]);
    setCustomProductName(''); setCustomProductPurchasePrice(''); setCustomProductSalePrice(''); setCustomProductQuantity('1'); setShowCustomProductForm(false);
  };

  const handleRemoveProductFromOrder = (index: number) => setSelectedProducts(prev => prev.filter((_, i) => i !== index));

  const handleSaleChannelChange = (value: 'client' | 'customer') => {
    setSaleChannel(value);
    setRecipientName(''); setRecipientPhone(''); setRecipientAddress('');
    setFinalBuyerName(''); setFinalBuyerPhone(''); setFinalBuyerAddress('');
    setIsSecondarySale(false);
    setSelectedClientId(undefined);

    setSelectedProducts(prev => prev.map(p => {
        if (p.isCustom || !p.itemId) return p;
        const inventoryItem = inventoryItems.find(item => item.id === p.itemId);
        if (inventoryItem) {
            let newPrice = value === 'client' ? inventoryItem.clientSalePrice : inventoryItem.customerSalePrice;
            if (currentUserRole === 'client' && value === 'client') {
              newPrice = inventoryItem.clientSalePrice;
            }
            return { ...p, priceAtSale: newPrice };
        }
        return p;
    }));
  };

  const handlePrimaryClientSelection = (clientId: string) => {
    const client = customers.find(c => c.id === clientId);
    if (client) { 
      setSelectedClientId(client.id); 
      setRecipientName(client.name); 
      setRecipientPhone(client.phone || ''); 
      setRecipientAddress(client.address || '');
    }
    setClientComboboxOpen(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!user) { toast({ title: "خطأ", description: "المستخدم أو المتجر غير محدد.", variant: "destructive"}); return; }
    if (selectedProducts.length === 0) { toast({ title: "خطأ", description: "اختر منتجًا واحدًا على الأقل.", variant: "destructive" }); return; }
    
    let isRecipientValid = true;
    let recipientInvalidMessage = "";
    if (saleChannel === 'customer') {
        if (!recipientName.trim()) { isRecipientValid = false; recipientInvalidMessage = "اسم الزبون المباشر مطلوب."; }
        else if (recipientPhone.trim() && !/^07[0-9]{9}$/.test(recipientPhone.trim())) { isRecipientValid = false; recipientInvalidMessage = "رقم هاتف الزبون المباشر غير صالح.";}
    } else { // saleChannel is 'client'
        if (!recipientName.trim() && !selectedClientId) { isRecipientValid = false; recipientInvalidMessage = "يجب اختيار عميل وسيط أو إدخال اسمه."; }
        else if (recipientPhone.trim() && !/^07[0-9]{9}$/.test(recipientPhone.trim())) { isRecipientValid = false; recipientInvalidMessage = "رقم هاتف العميل الوسيط غير صالح.";}
    }
    if (!isRecipientValid) { toast({ title: "خطأ", description: recipientInvalidMessage, variant: "destructive"}); return; }
    
    if (isSecondarySale) {
        if (!finalBuyerName.trim()) { toast({ title: "خطأ", description: "اسم المستلم النهائي مطلوب عند إعادة البيع.", variant: "destructive"}); return; }
        if (finalBuyerPhone.trim() && !/^07[0-9]{9}$/.test(finalBuyerPhone.trim())) { toast({ title: "خطأ", description: "رقم هاتف المستلم النهائي غير صالح.", variant: "destructive"}); return; }
        if (!primaryClientSalePriceToSecondaryInput) { toast({ title: "خطأ", description: "سعر بيع العميل الأول للثاني مطلوب.", variant: "destructive" }); return; }
    }

    const finalTotalSalePriceForOrder = parseFloat(manualTotalSalePrice) || priceAfterDiscount;
    const orderDiscountAmount = parseFloat(discount || '0');
    if (isNaN(finalTotalSalePriceForOrder) || isNaN(orderDiscountAmount)) { toast({ title: "خطأ", description: "قيم السعر أو الخصم غير صالحة.", variant: "destructive" }); return; }

    const orderPayload: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalItemSalePrice' | 'storeId'> & { imageFiles?: File[] } = {
      orderPlacerUserId: user.uid,
      finalBuyerName: isSecondarySale ? finalBuyerName.trim() : recipientName.trim(), 
      finalBuyerPhone: isSecondarySale ? finalBuyerPhone.trim() : recipientPhone.trim() || undefined, 
      finalBuyerAddress: isSecondarySale ? finalBuyerAddress.trim() : recipientAddress.trim() || undefined,
      saleChannel, items: selectedProducts.map(({maxQuantity, ...itemData}) => itemData),
      totalSalePrice: finalTotalSalePriceForOrder < 0 ? 0 : finalTotalSalePriceForOrder,
      discountAmount: orderDiscountAmount > 0 ? orderDiscountAmount : undefined,
      deliveryStatus: 'pending', divisionStatus: 'not_divided', notes: notes.trim() || undefined,
      imageFiles: orderImageFiles.length > 0 ? orderImageFiles : undefined,
      isSecondarySale: isSecondarySale,
    };

    if (saleChannel === 'client') {
      orderPayload.selectedCustomerId = selectedClientId;
      orderPayload.recipientName = recipientName.trim() || undefined;
      orderPayload.recipientPhone = recipientPhone.trim() || undefined;
      if (isSecondarySale) {
        orderPayload.primaryClientSalePriceToSecondary = parseFloat(primaryClientSalePriceToSecondaryInput);
        const secondaryDiscount = parseFloat(secondarySaleDiscountInput || '0');
        if (secondaryDiscount > 0) {
            orderPayload.secondarySaleDiscount = secondaryDiscount;
        }
      }
    }
    
    onAddOrder(orderPayload);
    resetAllState();
  };

  const availableClientsForCombobox = useMemo(() => {
    return customers.map(cust => ({ value: cust.id, label: `${cust.name} (${cust.phone || 'لا يوجد هاتف'})` }));
  }, [customers]);

  const canChangeSaleChannel = currentUserRole === 'owner' || currentUserRole === 'admin';
  const showResellCheckbox = currentUserRole === 'assistant' || currentUserRole === 'admin' || currentUserRole === 'owner';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="font-headline">إضافة طلب جديد</DialogTitle>
          <DialogDescription>قم بتفاصيل الطلب والمستلم النهائي. الأسعار تتغير بناءً على جهة البيع.</DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-200px)] p-1">
        <form onSubmit={handleSubmit} className="grid gap-4 py-4" id="addOrderForm">

          {canChangeSaleChannel && (
            <div>
              <Label htmlFor="saleChannel">جهة البيع <span className="text-red-500">*</span></Label>
              <Select dir="rtl" value={saleChannel} onValueChange={(value) => handleSaleChannelChange(value as 'client' | 'customer')}>
                <SelectTrigger id="saleChannel"><SelectValue placeholder="اختر جهة البيع" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="customer">زبون مباشر (سعر الزبون)</SelectItem>
                  <SelectItem value="client">عميل وسيط (سعر العميل)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {saleChannel === 'client' && (
            <div className="p-3 my-2 bg-muted/30 rounded-lg border space-y-3">
              <h4 className="text-md font-semibold">تفاصيل العميل الوسيط (الأول):</h4>
              <Popover open={clientComboboxOpen} onOpenChange={setClientComboboxOpen}>
                  <PopoverTrigger asChild>
                    <Button id="client-combobox-add" variant="outline" role="combobox" className="w-full justify-between" disabled={!canChangeSaleChannel}>
                      {selectedClientId && availableClientsForCombobox.find(c => c.value === selectedClientId)
                        ? availableClientsForCombobox.find(c => c.value === selectedClientId)?.label
                        : (recipientName ? `${recipientName} (مدخل يدويًا)` : "اختر العميل الأول أو أدخل بياناته...")}
                      <ChevronsUpDown className="me-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                    <Command filter={(value, search) => !!availableClientsForCombobox.find(c => c.value === value)?.label.toLowerCase().includes(search.toLowerCase())}>
                      <CommandInput placeholder="ابحث عن عميل..." />
                      <CommandList><CommandEmpty>لا يوجد عملاء.</CommandEmpty>
                        <CommandGroup>
                          {availableClientsForCombobox.map(cust => (
                            <CommandItem key={cust.value} value={cust.value} onSelect={() => handlePrimaryClientSelection(cust.value)}>
                              <Check className={cn("mr-2 h-4 w-4", selectedClientId === cust.value ? "opacity-100" : "opacity-0")} /> {cust.label}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              <div><Label htmlFor="clientNameInputForm">اسم العميل <span className="text-red-500">*</span></Label><Input id="clientNameInputForm" value={recipientName} onChange={(e) => { setRecipientName(e.target.value); if(selectedClientId) setSelectedClientId(undefined); }} disabled={!canChangeSaleChannel}/></div>
              <div><Label htmlFor="clientPhoneInputForm">هاتف العميل</Label><Input id="clientPhoneInputForm" type="tel" value={recipientPhone} onChange={(e) => { setRecipientPhone(e.target.value); if(selectedClientId) setSelectedClientId(undefined); }} disabled={!canChangeSaleChannel}/></div>
              <div><Label htmlFor="clientAddressInputForm">عنوان العميل</Label><Textarea id="clientAddressInputForm" value={recipientAddress} onChange={(e) => { setRecipientAddress(e.target.value); if(selectedClientId) setSelectedClientId(undefined); }} disabled={!canChangeSaleChannel}/></div>

               {showResellCheckbox && (
                <div className="flex items-center space-x-2 rtl:space-x-reverse pt-2">
                      <Checkbox id="isSecondarySaleForm" checked={isSecondarySale} onCheckedChange={(checked) => setIsSecondarySale(Boolean(checked))} />
                      <Label htmlFor="isSecondarySaleForm">هل سيبيع هذا العميل الطلب لعميل آخر؟</Label>
                  </div>
               )}
            </div>
          )}
          
          {saleChannel === 'customer' && (
             <div className="p-3 my-2 bg-background rounded-lg border border-primary/50 space-y-3">
                 <h4 className="text-md font-semibold text-primary">تفاصيل الزبون المباشر:</h4>
                <div><Label htmlFor="finalBuyerNameForm">الاسم <span className="text-red-500">*</span></Label><Input id="finalBuyerNameForm" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} required/></div>
                <div><Label htmlFor="finalBuyerPhoneForm">الهاتف</Label><Input id="finalBuyerPhoneForm" type="tel" value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} /></div>
                <div><Label htmlFor="finalBuyerAddressForm">العنوان</Label><Textarea id="finalBuyerAddressForm" value={recipientAddress} onChange={(e) => setRecipientAddress(e.target.value)} /></div>
            </div>
          )}

          {isSecondarySale && (
              <div className="p-4 border rounded-md bg-blue-50 space-y-3 mt-2">
                <h4 className="text-md font-semibold text-blue-700">تفاصيل المستلم النهائي (العميل الثاني):</h4>
                <div><Label htmlFor="secondaryClientNameInputForm">اسم المستلم النهائي <span className="text-red-500">*</span></Label><Input id="secondaryClientNameInputForm" value={finalBuyerName} onChange={(e) => { setFinalBuyerName(e.target.value); }} /></div>
                <div><Label htmlFor="secondaryClientPhoneInputForm">هاتف المستلم النهائي</Label><Input id="secondaryClientPhoneInputForm" type="tel" value={finalBuyerPhone} onChange={(e) => { setFinalBuyerPhone(e.target.value); }}/></div>
                <div><Label htmlFor="secondaryClientAddressInputForm">عنوان المستلم النهائي</Label><Textarea id="secondaryClientAddressInputForm" value={finalBuyerAddress} onChange={(e) => { setFinalBuyerAddress(e.target.value); }}/></div>
                <div><Label htmlFor="primaryClientSalePriceToSecondaryInputForm">سعر بيع العميل الأول للثاني <span className="text-red-500">*</span></Label><Input id="primaryClientSalePriceToSecondaryInputForm" type="number" value={primaryClientSalePriceToSecondaryInput} onChange={(e) => setPrimaryClientSalePriceToSecondaryInput(e.target.value)} required={isSecondarySale} min="0"/></div>
                <div><Label htmlFor="secondarySaleDiscountInputForm">خصم العميل الأول للثاني (اختياري)</Label><Input id="secondarySaleDiscountInputForm" type="number" value={secondarySaleDiscountInput} onChange={(e) => setSecondarySaleDiscountInput(e.target.value)} min="0"/></div>
                <div className="font-semibold text-blue-700">ربح العميل الأول المتوقع: {calculatedPrimaryClientProfit.toLocaleString()} د.ع</div>
              </div>
          )}

          <div className="border rounded-lg p-4 bg-muted/50 space-y-3">
            <h4 className="text-md font-semibold">المنتجات <span className="text-red-500">*</span></h4>
            {selectedProducts.map((prod, index) => (
              <div key={prod.itemId || `custom-${index}`} className="flex items-center justify-between gap-2 p-2 border-b">
                <div className="flex-1">
                  <span className="text-sm font-medium">{prod.itemName} {prod.isCustom && <span className="text-xs text-blue-500">(مخصص)</span>}</span>
                  <p className="text-xs text-muted-foreground">الكمية: {prod.quantity} | سعر البيع: {prod.priceAtSale.toLocaleString()} د.ع</p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => handleRemoveProductFromOrder(index)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            ))}
             <Button type="button" variant="outline" onClick={() => { saveState(); onClose(); }} className="w-full">
                <Edit className="ms-2 h-4 w-4" /> إضافة أو تعديل المنتجات من المخزون
            </Button>
            <div className="mt-3">
                <Button type="button" variant="outline" onClick={() => setShowCustomProductForm(!showCustomProductForm)} className="w-full"> <PackagePlus className="ms-2 h-4 w-4" /> {showCustomProductForm ? 'إلغاء منتج مخصص' : 'إضافة منتج مخصص'} </Button>
                {showCustomProductForm && (
                    <div className="mt-3 p-3 border rounded-md bg-background space-y-2">
                        <h5 className="text-sm">تفاصيل المنتج المخصص:</h5>
                        <div><Label htmlFor="customProductNameForm">الاسم</Label><Input id="customProductNameForm" value={customProductName} onChange={e => setCustomProductName(e.target.value)} /></div>
                        <div className="grid grid-cols-3 gap-2">
                            <div><Label htmlFor="customProductPurchasePriceForm">سعر الشراء</Label><Input id="customProductPurchasePriceForm" type="number" value={customProductPurchasePrice} onChange={e => setCustomProductPurchasePrice(e.target.value)} /></div>
                            <div><Label htmlFor="customProductSalePriceForm">سعر البيع</Label><Input id="customProductSalePriceForm" type="number" value={customProductSalePrice} onChange={e => setCustomProductSalePrice(e.target.value)} /></div>
                            <div><Label htmlFor="customProductQuantityForm">الكمية</Label><Input id="customProductQuantityForm" type="number" value={customProductQuantity} onChange={e => setCustomProductQuantity(e.target.value)} min="1" /></div>
                        </div>
                        <Button type="button" onClick={handleAddCustomProductToOrder} size="sm">إضافة المنتج المخصص</Button>
                    </div>
                )}
            </div>
          </div>
          <div>
            <Label htmlFor="orderImages">إرفاق صور للطلب (اختياري)</Label>
            <Input
              id="orderImages"
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => setOrderImageFiles(e.target.files ? Array.from(e.target.files) : [])}
              className="mt-1 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
            />
            {orderImageFiles.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                    {orderImageFiles.map((file, index) => (
                        <div key={index} className="relative w-16 h-16">
                            <Image src={URL.createObjectURL(file)} alt={file.name} layout="fill" className="rounded-md object-cover" />
                        </div>
                    ))}
                </div>
            )}
          </div>
          <div><Label htmlFor="calculatedSubtotalDisplayForm">المجموع الفرعي</Label><Input id="calculatedSubtotalDisplayForm" type="text" value={`${calculatedSubtotal.toLocaleString()} د.ع`} readOnly className="bg-muted/30" /></div>
          <div><Label htmlFor="discountForm">الخصم (اختياري)</Label><Input id="discountForm" type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} min="0"/></div>
          <div><Label htmlFor="manualTotalSalePriceForm">مجموع سعر البيع النهائي (المحسوب: <span className="font-bold text-primary">{priceAfterDiscount >= 0 ? priceAfterDiscount.toLocaleString() : '0'} د.ع</span>)</Label><Input id="manualTotalSalePriceForm" type="number" value={manualTotalSalePrice} onChange={(e) => setManualTotalSalePrice(e.target.value)} min="0"/></div>
          <div><Label htmlFor="notesForm">ملاحظات (اختياري)</Label><Textarea id="notesForm" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        </form>
        </ScrollArea>
        <DialogFooter className="pt-4 border-t">
            <Button type="button" variant="outline" onClick={resetAllState}>إلغاء وإفراغ الطلب</Button>
            <Button type="submit" form="addOrderForm">إنشاء الطلب</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
