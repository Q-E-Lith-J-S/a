'use client';

import type React from 'react';
import { useState, type FormEvent, useEffect, useMemo } from 'react';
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
import { PlusCircle, Trash2, Check, ChevronsUpDown, PackagePlus, UserPlus, Upload } from 'lucide-react';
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
}

interface SelectedProductForOrder extends OrderItem {
  maxQuantity?: number; 
}

export default function AddOrderModal({ isOpen, onClose, inventoryItems, customers, onAddOrder, initialCartItems = [] }: AddOrderModalProps) {
  const { toast } = useToast();
  const { user, currentUserRole, activeUserCustomerId } = useAuth();

  const [finalBuyerName, setFinalBuyerName] = useState('');
  const [finalBuyerPhone, setFinalBuyerPhone] = useState('');
  const [finalBuyerAddress, setFinalBuyerAddress] = useState('');
  
  const [selectedClientId, setSelectedClientId] = useState<string | undefined>(undefined);
  const [clientNameInput, setClientNameInput] = useState(''); 
  const [clientPhoneInput, setClientPhoneInput] = useState(''); 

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
  const [secondaryClientId, setSecondaryClientId] = useState<string | undefined>(undefined);
  const [secondaryClientNameInput, setSecondaryClientNameInput] = useState('');
  const [secondaryClientPhoneInput, setSecondaryClientPhoneInput] = useState('');
  const [primaryClientSalePriceToSecondaryInput, setPrimaryClientSalePriceToSecondaryInput] = useState('');
  const [calculatedPrimaryClientProfit, setCalculatedPrimaryClientProfit] = useState(0);
  
  // Combobox states
  const [productComboboxOpen, setProductComboboxOpen] = useState(false);
  const [productComboboxValue, setProductComboboxValue] = useState("");
  const [clientComboboxOpen, setClientComboboxOpen] = useState(false);
  const [secondaryClientComboboxOpen, setSecondaryClientComboboxOpen] = useState(false);

  const [showCustomProductForm, setShowCustomProductForm] = useState(false);
  const [customProductName, setCustomProductName] = useState('');
  const [customProductPurchasePrice, setCustomProductPurchasePrice] = useState('');
  const [customProductSalePrice, setCustomProductSalePrice] = useState('');
  const [customProductQuantity, setCustomProductQuantity] = useState('1');

  const resetForm = () => {
    setFinalBuyerName(''); setFinalBuyerPhone(''); setFinalBuyerAddress('');
    setSelectedClientId(undefined); setClientNameInput(''); setClientPhoneInput('');
    setSaleChannel('customer');
    setSelectedProducts([]);
    setDiscount(''); setManualTotalSalePrice(''); setNotes(''); setOrderImageFiles([]);
    setCalculatedSubtotal(0); setPriceAfterDiscount(0);
    // Reset secondary sale fields
    setIsSecondarySale(false);
    setSecondaryClientId(undefined);
    setSecondaryClientNameInput('');
    setSecondaryClientPhoneInput('');
    setPrimaryClientSalePriceToSecondaryInput('');
    setCalculatedPrimaryClientProfit(0);
    // Reset other states
    setProductComboboxValue(""); setShowCustomProductForm(false);
    setCustomProductName(''); setCustomProductPurchasePrice(''); setCustomProductSalePrice(''); setCustomProductQuantity('1');
  };

  useEffect(() => {
    if (isOpen) {
      resetForm();
      if (initialCartItems.length > 0) {
        const cartItemsWithMaxQty = initialCartItems.map(item => {
            const inventoryItem = inventoryItems.find(i => i.id === item.itemId);
            return {
                ...item,
                maxQuantity: inventoryItem?.quantityInStock || 0,
            };
        });
        setSelectedProducts(cartItemsWithMaxQty);
      }
      
      const isClientOrAssistant = currentUserRole === 'client' || currentUserRole === 'assistant';
      if (isClientOrAssistant) {
          setSaleChannel('client');
          if (activeUserCustomerId) {
            const clientSelf = customers.find(c => c.id === activeUserCustomerId);
            if (clientSelf) {
                setSelectedClientId(clientSelf.id);
                setClientNameInput(clientSelf.name);
                setClientPhoneInput(clientSelf.phone || '');
            }
          }
      }
    }
  }, [isOpen, currentUserRole, activeUserCustomerId, customers, initialCartItems, inventoryItems]);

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
      
      if (!isNaN(storeSalePriceToPrimaryClient) && !isNaN(primaryClientSaleToSecondaryClient)) {
        setCalculatedPrimaryClientProfit(primaryClientSaleToSecondaryClient - storeSalePriceToPrimaryClient);
      } else { setCalculatedPrimaryClientProfit(0); }
    } else { setCalculatedPrimaryClientProfit(0); }
  }, [saleChannel, isSecondarySale, manualTotalSalePrice, primaryClientSalePriceToSecondaryInput]);

  const handleAddProductToOrder = (itemId: string) => {
    const itemToAdd = inventoryItems.find(item => item.id === itemId);
    if (itemToAdd && !selectedProducts.some(p => p.itemId === itemId && !p.isCustom) && itemToAdd.quantityInStock > 0) {
      let priceForThisChannel = itemToAdd.customerSalePrice; 
      if (saleChannel === 'client') {
        priceForThisChannel = (currentUserRole === 'client') ? itemToAdd.customerSalePrice : itemToAdd.clientSalePrice;
      }
      
      setSelectedProducts(prev => [...prev, {
        itemId: itemToAdd.id, itemName: itemToAdd.name, quantity: 1,
        priceAtSale: priceForThisChannel,
        purchasePriceAtSale: itemToAdd.purchasePrice,
        imageUrl: itemToAdd.imageUrls?.[0], maxQuantity: itemToAdd.quantityInStock, isCustom: false,
      }]);
      setProductComboboxValue(""); setProductComboboxOpen(false);
    }
  };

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
  const handleQuantityChange = (index: number, newQuantity: number) => {
    setSelectedProducts(prev => prev.map((p, i) => {
      if (i === index) {
        const updatedQuantity = Math.max(0, Math.min(newQuantity, p.isCustom ? Infinity : (p.maxQuantity || 0) ));
        return { ...p, quantity: updatedQuantity };
      }
      return p;
    }).filter(p => p.quantity > 0));
  };

  const handleSaleChannelChange = (value: 'client' | 'customer') => {
    setSaleChannel(value);
    setSelectedProducts(prev => prev.map(p => {
        if (p.isCustom || !p.itemId) return p; 
        const inventoryItem = inventoryItems.find(item => item.id === p.itemId);
        if (inventoryItem) {
            let newPrice = value === 'client' ? inventoryItem.clientSalePrice : inventoryItem.customerSalePrice;
            if (currentUserRole === 'client' && value === 'client') {
              newPrice = inventoryItem.customerSalePrice;
            }
            return { ...p, priceAtSale: newPrice };
        }
        return p;
    }));
    if (value === 'customer' && currentUserRole !== 'client' && currentUserRole !== 'assistant') { 
      setSelectedClientId(undefined); setClientNameInput(''); setClientPhoneInput('');
      setIsSecondarySale(false);
      setSecondaryClientId(undefined);
      setSecondaryClientNameInput('');
      setSecondaryClientPhoneInput('');
      setPrimaryClientSalePriceToSecondaryInput('');
    }
  };

  const handlePrimaryClientSelection = (clientId: string) => {
    const client = customers.find(c => c.id === clientId);
    if (client) { setSelectedClientId(client.id); setClientNameInput(client.name); setClientPhoneInput(client.phone || ''); }
    setClientComboboxOpen(false);
  };
  
  const handleSecondaryClientSelection = (clientId: string) => {
    const client = customers.find(c => c.id === clientId);
    if (client) { setSecondaryClientId(client.id); setSecondaryClientNameInput(client.name); setSecondaryClientPhoneInput(client.phone || ''); }
    setSecondaryClientComboboxOpen(false);
  };


  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!user) { toast({ title: "خطأ", description: "المستخدم أو المتجر غير محدد.", variant: "destructive"}); return; }
    if (!finalBuyerName.trim()) { toast({ title: "خطأ", description: "اسم مستلم الطلب النهائي مطلوب.", variant: "destructive"}); return; }
    if (selectedProducts.length === 0) { toast({ title: "خطأ", description: "اختر منتجًا واحدًا على الأقل.", variant: "destructive" }); return; }
    if (finalBuyerPhone.trim() && !/^07[0-9]{9}$/.test(finalBuyerPhone.trim())) { toast({ title: "خطأ", description: "رقم هاتف المستلم النهائي غير صالح.", variant: "destructive"}); return; }
    
    if (saleChannel === 'client') {
      if (clientPhoneInput.trim() && !/^07[0-9]{9}$/.test(clientPhoneInput.trim())) { toast({ title: "خطأ", description: "رقم هاتف العميل الوسيط غير صالح.", variant: "destructive"}); return; }
      if (!selectedClientId && !clientNameInput.trim()) {
          toast({ title: "خطأ", description: "الرجاء اختيار عميل وسيط أو إدخال اسمه لطلبات العملاء.", variant: "destructive" }); return;
      }
    }

    const finalTotalSalePriceForOrder = parseFloat(manualTotalSalePrice) || priceAfterDiscount;
    const orderDiscountAmount = parseFloat(discount || '0');
    if (isNaN(finalTotalSalePriceForOrder) || isNaN(orderDiscountAmount)) { toast({ title: "خطأ", description: "قيم السعر أو الخصم غير صالحة.", variant: "destructive" }); return; }

    const orderPayload: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalItemSalePrice' | 'storeId'> & { imageFiles?: File[] } = {
      orderPlacerUserId: user.uid,
      finalBuyerName: finalBuyerName.trim(), finalBuyerPhone: finalBuyerPhone.trim() || undefined, finalBuyerAddress: finalBuyerAddress.trim() || undefined,
      saleChannel, items: selectedProducts.map(({maxQuantity, ...itemData}) => itemData), 
      totalSalePrice: finalTotalSalePriceForOrder < 0 ? 0 : finalTotalSalePriceForOrder,
      discountAmount: orderDiscountAmount > 0 ? orderDiscountAmount : undefined,
      deliveryStatus: 'pending', divisionStatus: 'not_divided', notes: notes.trim() || undefined,
      imageFiles: orderImageFiles.length > 0 ? orderImageFiles : undefined,
    };

    if (saleChannel === 'client') {
      orderPayload.selectedCustomerId = selectedClientId; 
      orderPayload.recipientName = clientNameInput.trim() || undefined; 
      orderPayload.recipientPhone = clientPhoneInput.trim() || undefined;
      orderPayload.isSecondarySale = isSecondarySale;
      if (isSecondarySale) {
        if (!primaryClientSalePriceToSecondaryInput) { toast({ title: "خطأ", description: "سعر بيع العميل الأول للثاني مطلوب.", variant: "destructive" }); return; }
        if (!secondaryClientNameInput.trim() && !secondaryClientId) { toast({ title: "خطأ", description: "الرجاء اختيار العميل الثاني أو إدخال اسمه.", variant: "destructive" }); return; }
        if (secondaryClientPhoneInput.trim() && !/^07[0-9]{9}$/.test(secondaryClientPhoneInput.trim())) { toast({ title: "خطأ", description: "رقم هاتف العميل الثاني غير صالح.", variant: "destructive"}); return; }
        
        orderPayload.primaryClientSalePriceToSecondary = parseFloat(primaryClientSalePriceToSecondaryInput);
        orderPayload.secondaryClientId = secondaryClientId;
        orderPayload.secondaryClientName = secondaryClientNameInput.trim() || undefined;
        orderPayload.secondaryClientPhone = secondaryClientPhoneInput.trim() || undefined;
      }
    }
    onAddOrder(orderPayload); onClose();
  };

  const availableProductsForCombobox = useMemo(() => {
    return inventoryItems
      .filter(item => !selectedProducts.some(sp => sp.itemId === item.id && !sp.isCustom) && item.quantityInStock > 0)
      .map(item => ({ 
        value: item.id, 
        label: `${item.name} (متوفر: ${item.quantityInStock}) (سعر البيع: ${
            saleChannel === 'client' 
              ? (currentUserRole === 'client' ? item.customerSalePrice.toLocaleString() : item.clientSalePrice.toLocaleString()) 
              : item.customerSalePrice.toLocaleString()
          } د.ع)` 
      }));
  }, [inventoryItems, selectedProducts, saleChannel, currentUserRole]);

  const availableClientsForCombobox = useMemo(() => { 
    return customers.map(cust => ({ value: cust.id, label: `${cust.name} (${cust.phone || 'لا يوجد هاتف'})` }));
  }, [customers]);

  const canChangeSaleChannel = currentUserRole === 'owner' || currentUserRole === 'admin';
  const showResellCheckbox = currentUserRole === 'assistant' || currentUserRole === 'admin' || currentUserRole === 'owner';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); setProductComboboxOpen(false); setClientComboboxOpen(false); setSecondaryClientComboboxOpen(false) }} dir="rtl">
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
                        : (clientNameInput ? `${clientNameInput} (مدخل يدويًا)` : "اختر العميل الأول أو أدخل بياناته...")}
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
              <div><Label htmlFor="clientNameInputForm">اسم العميل الوسيط (الأول)</Label><Input id="clientNameInputForm" value={clientNameInput} onChange={(e) => { setClientNameInput(e.target.value); if(selectedClientId) setSelectedClientId(undefined); }} disabled={!canChangeSaleChannel}/></div>
              <div><Label htmlFor="clientPhoneInputForm">هاتف العميل الوسيط (الأول)</Label><Input id="clientPhoneInputForm" type="tel" value={clientPhoneInput} onChange={(e) => { setClientPhoneInput(e.target.value); if(selectedClientId) setSelectedClientId(undefined); }} disabled={!canChangeSaleChannel}/></div>
               
               {showResellCheckbox && (
                <div className="flex items-center space-x-2 rtl:space-x-reverse pt-2">
                      <Checkbox id="isSecondarySaleForm" checked={isSecondarySale} onCheckedChange={(checked) => setIsSecondarySale(Boolean(checked))} disabled={!clientNameInput.trim() && !selectedClientId} />
                      <Label htmlFor="isSecondarySaleForm">هل سيبيع هذا العميل الطلب لعميل آخر؟</Label>
                  </div>
               )}

                {isSecondarySale && showResellCheckbox && (clientNameInput.trim() || selectedClientId) && (
                    <div className="p-4 border rounded-md bg-blue-50 space-y-3 mt-2">
                      <h4 className="text-md font-semibold text-blue-700">تفاصيل العميل الثاني:</h4>
                       <Popover open={secondaryClientComboboxOpen} onOpenChange={setSecondaryClientComboboxOpen}>
                          <PopoverTrigger asChild>
                            <Button variant="outline" role="combobox" className="w-full justify-between">
                              {secondaryClientId && availableClientsForCombobox.find(c => c.value === secondaryClientId)
                                ? availableClientsForCombobox.find(c => c.value === secondaryClientId)?.label 
                                : (secondaryClientNameInput ? `${secondaryClientNameInput} (مدخل يدويًا)` : "اختر العميل الثاني أو أدخل بياناته...")}
                              <ChevronsUpDown className="me-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                             <Command filter={(value, search) => !!availableClientsForCombobox.find(c => c.value === value)?.label.toLowerCase().includes(search.toLowerCase())}>
                              <CommandInput placeholder="ابحث عن العميل الثاني..." />
                              <CommandList><CommandEmpty>لا يوجد عملاء.</CommandEmpty>
                                <CommandGroup>
                                  {availableClientsForCombobox.map(cust => (
                                    <CommandItem key={cust.value} value={cust.value} onSelect={() => handleSecondaryClientSelection(cust.value)}>
                                      <Check className={cn("mr-2 h-4 w-4", secondaryClientId === cust.value ? "opacity-100" : "opacity-0")} /> {cust.label}
                                    </CommandItem>
                                  ))}
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                      <div><Label htmlFor="secondaryClientNameInputForm">اسم العميل الثاني</Label><Input id="secondaryClientNameInputForm" value={secondaryClientNameInput} onChange={(e) => { setSecondaryClientNameInput(e.target.value); if(secondaryClientId) setSecondaryClientId(undefined); }} /></div>
                      <div><Label htmlFor="secondaryClientPhoneInputForm">هاتف العميل الثاني</Label><Input id="secondaryClientPhoneInputForm" type="tel" value={secondaryClientPhoneInput} onChange={(e) => { setSecondaryClientPhoneInput(e.target.value); if(secondaryClientId) setSecondaryClientId(undefined); }}/></div>
                      <div><Label htmlFor="primaryClientSalePriceToSecondaryInputForm">سعر بيع العميل الأول للثاني <span className="text-red-500">*</span></Label><Input id="primaryClientSalePriceToSecondaryInputForm" type="number" value={primaryClientSalePriceToSecondaryInput} onChange={(e) => setPrimaryClientSalePriceToSecondaryInput(e.target.value)} required={isSecondarySale} min="0"/></div>
                      <div className="font-semibold text-blue-700">ربح العميل الأول المتوقع: {calculatedPrimaryClientProfit.toLocaleString()} د.ع</div>
                    </div>
                )}
            </div>
          )}

          <div className="p-3 my-2 bg-background rounded-lg border border-primary/50 space-y-3">
             <h4 className="text-md font-semibold text-primary">تفاصيل مستلم الطلب النهائي:</h4>
            <div><Label htmlFor="finalBuyerNameForm">الاسم <span className="text-red-500">*</span></Label><Input id="finalBuyerNameForm" value={finalBuyerName} onChange={(e) => setFinalBuyerName(e.target.value)} required/></div>
            <div><Label htmlFor="finalBuyerPhoneForm">الهاتف (اختياري)</Label><Input id="finalBuyerPhoneForm" type="tel" value={finalBuyerPhone} onChange={(e) => setFinalBuyerPhone(e.target.value)} /></div>
            <div><Label htmlFor="finalBuyerAddressForm">العنوان (اختياري)</Label><Textarea id="finalBuyerAddressForm" value={finalBuyerAddress} onChange={(e) => setFinalBuyerAddress(e.target.value)} /></div>
          </div>
          
          <div className="border rounded-lg p-4 bg-muted/50 space-y-3">
            <h4 className="text-md font-semibold">المنتجات <span className="text-red-500">*</span></h4>
            {selectedProducts.map((prod, index) => (
              <div key={prod.itemId || `custom-${index}`} className="flex items-center justify-between gap-2 p-2 border-b">
                <div className="flex-1">
                  <span className="text-sm font-medium">{prod.itemName} {prod.isCustom && <span className="text-xs text-blue-500">(مخصص)</span>}</span>
                  <p className="text-xs text-muted-foreground">سعر البيع: {prod.priceAtSale.toLocaleString()} د.ع</p>
                </div>
                <Input type="number" value={prod.quantity} onChange={(e) => handleQuantityChange(index, parseInt(e.target.value))} min="1" max={prod.isCustom ? undefined : prod.maxQuantity} className="w-20"/>
                <Button variant="ghost" size="icon" onClick={() => handleRemoveProductFromOrder(index)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            ))}
            <div className="mt-2">
                 <Label htmlFor="product-combobox-add">إضافة منتج من المخزون</Label>
                <Popover open={productComboboxOpen} onOpenChange={setProductComboboxOpen}>
                    <PopoverTrigger asChild><Button id="product-combobox-add" variant="outline" role="combobox" className="w-full justify-between">{productComboboxValue && availableProductsForCombobox.find((p) => p.value === productComboboxValue)?.label || "اختر منتجًا..."}<ChevronsUpDown className="me-2 h-4 w-4 shrink-0 opacity-50" /></Button></PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                        <Command filter={(value, search) => !!availableProductsForCombobox.find(p => p.value === value)?.label.toLowerCase().includes(search.toLowerCase())}>
                        <CommandInput placeholder="ابحث عن منتج..." value={productComboboxValue} onValueChange={setProductComboboxValue} />
                        <CommandList><CommandEmpty>لا يوجد منتجات.</CommandEmpty>
                            <CommandGroup>{availableProductsForCombobox.map((p) => (<CommandItem key={p.value} value={p.value} onSelect={() => handleAddProductToOrder(p.value)}><Check className={cn("mr-2 h-4 w-4", selectedProducts.some(sp => sp.itemId === p.value) ? "opacity-100" : "opacity-0")}/>{p.label}</CommandItem>))}</CommandGroup>
                        </CommandList>
                        </Command>
                    </PopoverContent>
                </Popover>
            </div>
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
            <DialogClose asChild><Button type="button" variant="outline">إلغاء</Button></DialogClose>
            <Button type="submit" form="addOrderForm">إنشاء الطلب</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
