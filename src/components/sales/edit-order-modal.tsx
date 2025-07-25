
'use client';

import type React from 'react';
import { useState, type FormEvent, useEffect, useCallback, useMemo } from 'react';
import type { Order, OrderItem, Item, OrderEditFormData, Customer, UserRole } from '@/types'; 
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trash2, PackagePlus, Check, ChevronsUpDown } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';


interface EditOrderModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onEditOrder: (orderId: string, formData: OrderEditFormData) => void;
  inventoryItems: Item[]; 
  customers: Customer[]; 
}

interface EditableOrderItem extends OrderItem {
  originalQuantityForStockCalculation?: number; 
  maxInventoryQuantity?: number; 
}


export default function EditOrderModal({ order, isOpen, onClose, onEditOrder, inventoryItems, customers }: EditOrderModalProps) {
  const { toast } = useToast();
  const { currentUserRole } = useAuth();
  
  const [finalBuyerNameInput, setFinalBuyerNameInput] = useState(''); 
  const [finalBuyerPhoneInput, setFinalBuyerPhoneInput] = useState(''); 
  const [finalBuyerAddressInput, setFinalBuyerAddressInput] = useState('');

  const [saleChannel, setSaleChannel] = useState<'client' | 'customer'>('customer');
  const [selectedClientId, setSelectedClientId] = useState<string | undefined>(undefined);
  const [intermediaryClientNameInput, setIntermediaryClientNameInput] = useState('');
  const [intermediaryClientPhoneInput, setIntermediaryClientPhoneInput] = useState('');
  
  // Secondary Sale State
  const [isSecondarySale, setIsSecondarySale] = useState(false);
  const [secondaryClientId, setSecondaryClientId] = useState<string | undefined>(undefined);
  const [secondaryClientNameInput, setSecondaryClientNameInput] = useState('');
  const [secondaryClientPhoneInput, setSecondaryClientPhoneInput] = useState('');
  const [primaryClientSalePriceToSecondaryInput, setPrimaryClientSalePriceToSecondaryInput] = useState('');
  const [calculatedPrimaryClientProfit, setCalculatedPrimaryClientProfit] = useState(0);

  const [notes, setNotes] = useState('');
  const [discountAmountInput, setDiscountAmountInput] = useState('0');
  const [editedItems, setEditedItems] = useState<EditableOrderItem[]>([]);
  const [calculatedSubtotal, setCalculatedSubtotal] = useState(0);
  const [priceAfterDiscount, setPriceAfterDiscount] = useState(0);
  const [manualTotalSalePriceInput, setManualTotalSalePriceInput] = useState(''); 

  const [showCustomProductFormEdit, setShowCustomProductFormEdit] = useState(false);
  const [customProductNameEdit, setCustomProductNameEdit] = useState('');
  const [customProductPurchasePriceEdit, setCustomProductPurchasePriceEdit] = useState('');
  const [customProductSalePriceEdit, setCustomProductSalePriceEdit] = useState('');
  const [customProductQuantityEdit, setCustomProductQuantityEdit] = useState('1');
  const [productComboboxOpenEdit, setProductComboboxOpenEdit] = useState(false);
  const [productComboboxValueEdit, setProductComboboxValueEdit] = useState("");
  const [clientComboboxOpenEdit, setClientComboboxOpenEdit] = useState(false); 
  const [secondaryClientComboboxOpenEdit, setSecondaryClientComboboxOpenEdit] = useState(false); 

  const resetFormStates = () => {
    setFinalBuyerNameInput('');
    setFinalBuyerPhoneInput('');
    setFinalBuyerAddressInput('');
    setSaleChannel('customer');
    setSelectedClientId(undefined);
    setIntermediaryClientNameInput('');
    setIntermediaryClientPhoneInput('');
    setIsSecondarySale(false);
    setSecondaryClientId(undefined);
    setSecondaryClientNameInput('');
    setSecondaryClientPhoneInput('');
    setPrimaryClientSalePriceToSecondaryInput('');
    setCalculatedPrimaryClientProfit(0);
    setNotes('');
    setDiscountAmountInput('0');
    setEditedItems([]);
    setManualTotalSalePriceInput('');
    setShowCustomProductFormEdit(false);
    setCustomProductNameEdit('');
    setCustomProductPurchasePriceEdit('');
    setCustomProductSalePriceEdit('');
    setCustomProductQuantityEdit('1');
    setProductComboboxValueEdit("");
    setClientComboboxOpenEdit(false);
    setSecondaryClientComboboxOpenEdit(false);
  };

  useEffect(() => {
    if (order && isOpen) {
      setFinalBuyerNameInput(order.finalBuyerName || ''); 
      setFinalBuyerPhoneInput(order.finalBuyerPhone || ''); 
      setFinalBuyerAddressInput(order.finalBuyerAddress || '');
      
      setSaleChannel(order.saleChannel);
      setSelectedClientId(order.selectedCustomerId);
      setIntermediaryClientNameInput(order.recipientName || ''); 
      setIntermediaryClientPhoneInput(order.recipientPhone || ''); 

      setIsSecondarySale(order.isSecondarySale || false);
      setSecondaryClientId(order.secondaryClientId);
      setSecondaryClientNameInput(order.secondaryClientName || '');
      setSecondaryClientPhoneInput(order.secondaryClientPhone || '');
      setPrimaryClientSalePriceToSecondaryInput(order.primaryClientSalePriceToSecondary?.toString() || '');

      setNotes(order.notes || '');
      setDiscountAmountInput(order.discountAmount?.toString() || '0');
      
      const initialEditableItems = order.items.map(item => {
        const inventoryItem = inventoryItems.find(invItem => invItem.id === item.itemId && !item.isCustom);
        return {
          ...item,
          originalQuantityForStockCalculation: item.quantity, 
          maxInventoryQuantity: inventoryItem ? (inventoryItem.quantityInStock + item.quantity) : (item.isCustom ? Infinity : 0), 
        };
      });
      setEditedItems(initialEditableItems);
      setManualTotalSalePriceInput(order.totalSalePrice.toString());
      
    } else if (!isOpen) {
      resetFormStates();
    }
  }, [order, isOpen, inventoryItems]);

  useEffect(() => {
    let subtotal = 0;
    editedItems.forEach(prod => {
      subtotal += prod.priceAtSale * prod.quantity;
    });
    setCalculatedSubtotal(subtotal);

    const parsedDiscount = parseFloat(discountAmountInput || '0');
    const currentPriceAfterDiscount = subtotal - parsedDiscount;
    setPriceAfterDiscount(currentPriceAfterDiscount);

     if ( manualTotalSalePriceInput === '' || parseFloat(manualTotalSalePriceInput) === (order?.totalSalePrice || 0) || parseFloat(manualTotalSalePriceInput) === priceAfterDiscount ) {
        setManualTotalSalePriceInput(currentPriceAfterDiscount >= 0 ? currentPriceAfterDiscount.toFixed(0) : '0');
    }
  }, [editedItems, discountAmountInput, order?.totalSalePrice]);

  useEffect(() => {
    if (saleChannel === 'client' && isSecondarySale) {
      const storeSalePriceToPrimaryClient = parseFloat(manualTotalSalePriceInput || '0');
      const primaryClientSaleToSecondaryClient = parseFloat(primaryClientSalePriceToSecondaryInput || '0');
      if (!isNaN(storeSalePriceToPrimaryClient) && !isNaN(primaryClientSaleToSecondaryClient)) {
        setCalculatedPrimaryClientProfit(primaryClientSaleToSecondaryClient - storeSalePriceToPrimaryClient);
      } else {
        setCalculatedPrimaryClientProfit(0);
      }
    } else {
      setCalculatedPrimaryClientProfit(0);
    }
  }, [saleChannel, isSecondarySale, manualTotalSalePriceInput, primaryClientSalePriceToSecondaryInput]);


  const handleAddProductToOrderEdit = (itemId: string) => {
    const itemToAdd = inventoryItems.find(item => item.id === itemId);
    if (itemToAdd && !editedItems.some(p => p.itemId === itemId && !p.isCustom) && itemToAdd.quantityInStock > 0) {
      let priceForThisChannel = itemToAdd.customerSalePrice;
       if (saleChannel === 'client') {
          priceForThisChannel = (currentUserRole === 'client') ? itemToAdd.customerSalePrice : itemToAdd.clientSalePrice;
      }
      setEditedItems(prev => [...prev, {
        itemId: itemToAdd.id,
        itemName: itemToAdd.name,
        quantity: 1,
        priceAtSale: priceForThisChannel,
        purchasePriceAtSale: itemToAdd.purchasePrice,
        imageUrl: itemToAdd.imageUrls?.[0], // Corrected
        isCustom: false,
        originalQuantityForStockCalculation: 0, 
        maxInventoryQuantity: itemToAdd.quantityInStock,
      }]);
      setProductComboboxValueEdit("");
      setProductComboboxOpenEdit(false);
    }
  };
  
  const handleAddCustomProductToOrderEdit = () => {
    if (!customProductNameEdit.trim() || !customProductPurchasePriceEdit || !customProductSalePriceEdit || !customProductQuantityEdit) {
      toast({ title: "خطأ", description: "يرجى ملء جميع حقول المنتج المخصص.", variant: "destructive" });
      return;
    }
    const purchasePrice = parseFloat(customProductPurchasePriceEdit);
    const salePrice = parseFloat(customProductSalePriceEdit);
    const quantity = parseInt(customProductQuantityEdit, 10);

    if (isNaN(purchasePrice) || isNaN(salePrice) || isNaN(quantity) || quantity <= 0) {
      toast({ title: "خطأ", description: "الرجاء إدخال قيم رقمية صالحة للأسعار والكمية للمنتج المخصص.", variant: "destructive" });
      return;
    }

    setEditedItems(prev => [...prev, {
      itemName: customProductNameEdit.trim(),
      quantity: quantity,
      priceAtSale: salePrice,
      purchasePriceAtSale: purchasePrice,
      isCustom: true,
      originalQuantityForStockCalculation: 0, 
    }]);
    
    setCustomProductNameEdit('');
    setCustomProductPurchasePriceEdit('');
    setCustomProductSalePriceEdit('');
    setCustomProductQuantityEdit('1');
    setShowCustomProductFormEdit(false);
  };

  const handleRemoveProductFromOrder = (index: number) => {
    setEditedItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleQuantityChange = (index: number, newQuantityStr: string) => {
    const newQuantity = parseInt(newQuantityStr);
    if (isNaN(newQuantity) || newQuantity < 0) return; 

    setEditedItems(prev => prev.map((p, i) => {
      if (i === index) {
        let maxAllowed = p.isCustom ? Infinity : (p.maxInventoryQuantity || 0);
        const updatedQuantity = Math.max(0, Math.min(newQuantity, maxAllowed));
        return { ...p, quantity: updatedQuantity };
      }
      return p;
    }).filter(p => p.quantity > 0 || (p.itemId && editedItems[index]?.itemId === p.itemId && p.quantity === 0) ) 
    ); 
  };
  
  const finalQuantityCleanup = (items: EditableOrderItem[]) => {
    return items.filter(p => p.quantity > 0);
  }

  const handleSaleChannelChangeEdit = (value: 'client' | 'customer') => {
    setSaleChannel(value);
    setEditedItems(prev => prev.map(p => {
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
    if (value === 'customer') {
      setSelectedClientId(undefined);
      setIntermediaryClientNameInput('');
      setIntermediaryClientPhoneInput('');
      setIsSecondarySale(false);
      setSecondaryClientId(undefined);
      setSecondaryClientNameInput('');
      setSecondaryClientPhoneInput('');
      setPrimaryClientSalePriceToSecondaryInput('');
    }
  };

  const handlePrimaryClientSelectionEdit = (clientId: string) => {
    const client = customers.find(c => c.id === clientId);
    if (client) {
      setSelectedClientId(client.id);
      setIntermediaryClientNameInput(client.name); 
      setIntermediaryClientPhoneInput(client.phone || ''); 
    }
    setClientComboboxOpenEdit(false);
  };
  
  const handleSecondaryClientSelectionEdit = (clientId: string) => {
    const client = customers.find(c => c.id === clientId);
    if (client) {
      setSecondaryClientId(client.id);
      setSecondaryClientNameInput(client.name); 
      setSecondaryClientPhoneInput(client.phone || ''); 
    }
    setSecondaryClientComboboxOpenEdit(false);
  };


  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!order) return;

    const finalItemsForOrder = finalQuantityCleanup(editedItems).map(({maxInventoryQuantity, originalQuantityForStockCalculation, ...itemData}) => itemData);

    if (!finalBuyerNameInput.trim() || finalItemsForOrder.length === 0) {
      toast({
        title: "خطأ في الإدخال",
        description: "اسم مستلم الطلب النهائي مطلوب ويجب أن يحتوي الطلب على منتج واحد على الأقل.",
        variant: "destructive",
      });
      return;
    }
     if (finalBuyerPhoneInput.trim() && !/^07[0-9]{9}$/.test(finalBuyerPhoneInput.trim())) {
        toast({ title: "خطأ في رقم هاتف المستلم النهائي", description: "الرجاء إدخال رقم هاتف عراقي صالح.", variant: "destructive"});
        return;
    }
    if (saleChannel === 'client' && intermediaryClientPhoneInput.trim() && !/^07[0-9]{9}$/.test(intermediaryClientPhoneInput.trim())) {
        toast({ title: "خطأ في رقم هاتف العميل الوسيط", description: "الرجاء إدخال رقم هاتف عراقي صالح.", variant: "destructive"});
        return;
    }
    
    const parsedDiscount = parseFloat(discountAmountInput || '0');
    if (isNaN(parsedDiscount) || parsedDiscount < 0) {
        toast({ title: "خطأ", description: "قيمة الخصم يجب أن تكون رقمًا موجبًا أو صفر.", variant: "destructive" });
        return;
    }

    const formData: OrderEditFormData = {
      finalBuyerName: finalBuyerNameInput.trim(), 
      finalBuyerPhone: finalBuyerPhoneInput.trim() || undefined, 
      finalBuyerAddress: finalBuyerAddressInput.trim() || undefined,
      
      notes: notes.trim() || undefined,
      discountAmount: parsedDiscount,
      items: finalItemsForOrder,
      saleChannel: saleChannel, 
    };
    
    if(saleChannel === 'client') {
        formData.selectedCustomerId = selectedClientId;
        formData.intermediaryClientName = intermediaryClientNameInput.trim() || undefined;
        formData.intermediaryClientPhone = intermediaryClientPhoneInput.trim() || undefined;
        formData.isSecondarySale = isSecondarySale;
        if (isSecondarySale) {
            if (!primaryClientSalePriceToSecondaryInput) { toast({ title: "خطأ", description: "سعر بيع العميل الأول للثاني مطلوب.", variant: "destructive" }); return; }
            if (!secondaryClientNameInput.trim() && !secondaryClientId) { toast({ title: "خطأ", description: "الرجاء اختيار العميل الثاني أو إدخال اسمه.", variant: "destructive" }); return; }
            if (secondaryClientPhoneInput.trim() && !/^07[0-9]{9}$/.test(secondaryClientPhoneInput.trim())) { toast({ title: "خطأ", description: "رقم هاتف العميل الثاني غير صالح.", variant: "destructive"}); return; }
            formData.primaryClientSalePriceToSecondary = parseFloat(primaryClientSalePriceToSecondaryInput);
            formData.secondaryClientId = secondaryClientId;
            formData.secondaryClientName = secondaryClientNameInput.trim() || undefined;
            formData.secondaryClientPhone = secondaryClientPhoneInput.trim() || undefined;
        }
    }

    onEditOrder(order.id, formData);
    onClose(); 
  };
  
  const availableProductsForSelectEdit = useMemo(() => {
    return inventoryItems
      .filter(item => {
        const itemInOrder = editedItems.find(sp => sp.itemId === item.id && !sp.isCustom);
        const currentOrderQtyForItem = itemInOrder?.originalQuantityForStockCalculation || 0;
        const stockAvailableForAdding = item.quantityInStock + currentOrderQtyForItem - (itemInOrder?.quantity || 0);
        return (!itemInOrder || itemInOrder.quantity === 0 || stockAvailableForAdding > 0) && item.quantityInStock > 0 ;
      })
      .map(item => {
        let priceForThisChannel = item.customerSalePrice;
        if (saleChannel === 'client') {
            priceForThisChannel = (currentUserRole === 'client') ? item.customerSalePrice : item.clientSalePrice;
        }
        return {
            value: item.id,
            label: `${item.name} (متوفر: ${item.quantityInStock}) (سعر: ${priceForThisChannel.toLocaleString()} د.ع)`
        }
      });
  }, [inventoryItems, editedItems, saleChannel, currentUserRole]);

  const availableClientsForComboboxEdit = useMemo(() => { 
    return customers.map(cust => ({ value: cust.id, label: `${cust.name} (${cust.phone || 'لا يوجد هاتف'})` }));
  }, [customers]);

  const canChangeSaleChannel = currentUserRole === 'owner' || currentUserRole === 'admin';
  const showResellCheckbox = currentUserRole === 'assistant' || currentUserRole === 'admin' || currentUserRole === 'owner';

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-[700px] max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="font-headline">تعديل الطلب #{order?.id.substring(0, 6)}</DialogTitle>
          <DialogDescription>
            قم بتعديل تفاصيل الطلب والمنتجات أدناه.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-250px)] p-1">
            <form onSubmit={handleSubmit} className="grid gap-4 py-4" id="editOrderFormInternal">
            
            <div className="p-3 my-2 bg-background rounded-lg border border-primary/50 space-y-3">
                <h4 className="text-md font-semibold text-primary">تفاصيل مستلم الطلب النهائي:</h4>
                <div>
                    <Label htmlFor="edit-finalBuyerName">اسم مستلم الطلب النهائي <span className="text-red-500">*</span></Label>
                    <Input id="edit-finalBuyerName" value={finalBuyerNameInput} onChange={(e) => setFinalBuyerNameInput(e.target.value)} required />
                </div>
                <div>
                    <Label htmlFor="edit-finalBuyerPhone">هاتف مستلم الطلب النهائي (اختياري)</Label>
                    <Input id="edit-finalBuyerPhone" type="tel" value={finalBuyerPhoneInput} onChange={(e) => setFinalBuyerPhoneInput(e.target.value)} placeholder="مثال: 07xxxxxxxxx"/>
                </div>
                <div>
                    <Label htmlFor="edit-finalBuyerAddress">عنوان مستلم الطلب النهائي (اختياري)</Label>
                    <Textarea id="edit-finalBuyerAddress" value={finalBuyerAddressInput} onChange={(e) => setFinalBuyerAddressInput(e.target.value)} placeholder="العنوان التفصيلي للمستلم النهائي"/>
                </div>
            </div>

            {canChangeSaleChannel && (
                <div>
                    <Label htmlFor="edit-saleChannel">جهة البيع (لتسعير المنتجات) <span className="text-red-500">*</span></Label>
                    <Select dir="rtl" value={saleChannel} onValueChange={(value) => handleSaleChannelChangeEdit(value as 'client' | 'customer')}>
                    <SelectTrigger id="edit-saleChannel"><SelectValue placeholder="اختر جهة البيع" /></SelectTrigger>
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
                     <div>
                        <Label htmlFor="client-combobox-edit">اختيار العميل الأول المسجل</Label>
                        <Popover open={clientComboboxOpenEdit} onOpenChange={setClientComboboxOpenEdit}>
                        <PopoverTrigger asChild>
                            <Button id="client-combobox-edit" variant="outline" role="combobox" aria-expanded={clientComboboxOpenEdit} className="w-full justify-between" disabled={!canChangeSaleChannel}>
                            {selectedClientId && availableClientsForComboboxEdit.find(c => c.value === selectedClientId)
                                ? availableClientsForComboboxEdit.find(c => c.value === selectedClientId)?.label 
                                : (intermediaryClientNameInput ? `${intermediaryClientNameInput} (مدخل يدويًا)` : "اختر العميل الأول أو أدخل بياناته أدناه...")}
                            <ChevronsUpDown className="me-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                            <Command filter={(value, search) => availableClientsForComboboxEdit.find(c => c.value === value)?.label.toLowerCase().includes(search.toLowerCase()) ? 1 : 0}>
                            <CommandInput placeholder="ابحث عن العميل الأول..." />
                            <CommandList><CommandEmpty>لم يتم العثور على عملاء.</CommandEmpty>
                                <CommandGroup>
                                {availableClientsForComboboxEdit.map(cust => (
                                    <CommandItem key={cust.value} value={cust.value} onSelect={() => handlePrimaryClientSelectionEdit(cust.value)}>
                                    <Check className={cn("mr-2 h-4 w-4", selectedClientId === cust.value ? "opacity-100" : "opacity-0")} />
                                    {cust.label}
                                    </CommandItem>
                                ))}
                                </CommandGroup>
                            </CommandList>
                            </Command>
                        </PopoverContent>
                        </Popover>
                    </div>
                    <div>
                        <Label htmlFor="edit-intermediaryClientName">اسم العميل الأول (محدد أو يدوي)</Label>
                        <Input id="edit-intermediaryClientName" value={intermediaryClientNameInput} onChange={(e) => { setIntermediaryClientNameInput(e.target.value); if(selectedClientId) setSelectedClientId(undefined); }} disabled={!canChangeSaleChannel}/>
                    </div>
                    <div>
                        <Label htmlFor="edit-intermediaryClientPhone">هاتف العميل الأول</Label>
                        <Input id="edit-intermediaryClientPhone" type="tel" value={intermediaryClientPhoneInput} onChange={(e) => { setIntermediaryClientPhoneInput(e.target.value); if(selectedClientId) setSelectedClientId(undefined); }} placeholder="مثال: 07xxxxxxxxx" disabled={!canChangeSaleChannel}/>
                    </div>
                    {showResellCheckbox && (
                        <div className="flex items-center space-x-2 rtl:space-x-reverse pt-2">
                            <Checkbox
                                id="edit-isSecondarySale"
                                checked={isSecondarySale}
                                onCheckedChange={(checked) => setIsSecondarySale(Boolean(checked))}
                            />
                            <Label htmlFor="edit-isSecondarySale" className="text-sm font-medium">
                                هل سيبيع هذا العميل الطلب لعميل آخر؟
                            </Label>
                        </div>
                    )}
                    {isSecondarySale && (
                        <div className="p-3 mt-2 border rounded-md bg-blue-50 space-y-2">
                           <h4 className="text-md font-semibold text-blue-700">تفاصيل العميل الثاني:</h4>
                            <Popover open={secondaryClientComboboxOpenEdit} onOpenChange={setSecondaryClientComboboxOpenEdit}>
                            <PopoverTrigger asChild>
                                <Button variant="outline" role="combobox" className="w-full justify-between">
                                {secondaryClientId && availableClientsForComboboxEdit.find(c => c.value === secondaryClientId)
                                    ? availableClientsForComboboxEdit.find(c => c.value === secondaryClientId)?.label 
                                    : (secondaryClientNameInput ? `${secondaryClientNameInput} (مدخل يدويًا)` : "اختر العميل الثاني أو أدخل بياناته...")}
                                <ChevronsUpDown className="me-2 h-4 w-4 shrink-0 opacity-50" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                <Command filter={(value, search) => !!availableClientsForComboboxEdit.find(c => c.value === value)?.label.toLowerCase().includes(search.toLowerCase())}>
                                <CommandInput placeholder="ابحث عن العميل الثاني..." />
                                <CommandList><CommandEmpty>لا يوجد عملاء.</CommandEmpty>
                                    <CommandGroup>
                                    {availableClientsForComboboxEdit.map(cust => (
                                        <CommandItem key={cust.value} value={cust.value} onSelect={() => handleSecondaryClientSelectionEdit(cust.value)}>
                                        <Check className={cn("mr-2 h-4 w-4", secondaryClientId === cust.value ? "opacity-100" : "opacity-0")} /> {cust.label}
                                        </CommandItem>
                                    ))}
                                    </CommandGroup>
                                </CommandList>
                                </Command>
                            </PopoverContent>
                            </Popover>
                          <div><Label htmlFor="edit-secondaryClientNameInputForm">اسم العميل الثاني</Label><Input id="edit-secondaryClientNameInputForm" value={secondaryClientNameInput} onChange={(e) => { setSecondaryClientNameInput(e.target.value); if(secondaryClientId) setSecondaryClientId(undefined); }} /></div>
                          <div><Label htmlFor="edit-secondaryClientPhoneInputForm">هاتف العميل الثاني</Label><Input id="edit-secondaryClientPhoneInputForm" type="tel" value={secondaryClientPhoneInput} onChange={(e) => { setSecondaryClientPhoneInput(e.target.value); if(secondaryClientId) setSecondaryClientId(undefined); }}/></div>
                          <div><Label htmlFor="edit-primaryClientSalePriceToSecondaryInputForm">سعر بيع العميل الأول للثاني <span className="text-red-500">*</span></Label><Input id="edit-primaryClientSalePriceToSecondaryInputForm" type="number" value={primaryClientSalePriceToSecondaryInput} onChange={(e) => setPrimaryClientSalePriceToSecondaryInput(e.target.value)} required={isSecondarySale} min="0"/></div>
                          <div className="font-semibold text-blue-700">ربح العميل الأول المتوقع: {calculatedPrimaryClientProfit.toLocaleString()} د.ع</div>
                        </div>
                    )}
                </div>
            )}

            <div>
                <Label htmlFor="edit-notes">الملاحظات (اختياري)</Label>
                <Textarea id="edit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            
            <div className="border border-border rounded-lg p-4 bg-muted/50 space-y-3 mt-2">
                <h4 className="text-md font-semibold">المنتجات في الطلب <span className="text-red-500">*</span></h4>
                {editedItems.length === 0 && <p className="text-sm text-muted-foreground">لا توجد منتجات في الطلب.</p>}
                {editedItems.map((prod, index) => (
                <div key={prod.itemId || `custom-${index}-${Math.random()}`} className="flex items-center justify-between gap-2 p-2 border-b">
                    <div className="flex-1">
                        <span className="text-sm font-medium">{prod.itemName} {prod.isCustom && <span className="text-xs text-blue-500">(مخصص)</span>}</span>
                        <p className="text-xs text-muted-foreground">
                           سعر البيع: {prod.priceAtSale.toLocaleString()} د.ع - سعر الشراء: {prod.purchasePriceAtSale.toLocaleString()} د.ع
                           {!prod.isCustom && prod.itemId && ` (المخزون الكلي المتاح لهذا المنتج: ${prod.maxInventoryQuantity ?? 'N/A'})`}
                        </p>
                    </div>
                    <Input 
                        type="number" 
                        value={prod.quantity.toString()} 
                        onChange={(e) => handleQuantityChange(index, e.target.value)}
                        min="0" 
                        className="w-20 text-center"
                    />
                    <Button variant="ghost" size="icon" onClick={() => handleRemoveProductFromOrder(index)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                </div>
                ))}
                
                <div className="mt-2">
                    <Label htmlFor="product-combobox-edit">إضافة منتج من المخزون</Label>
                    <Popover open={productComboboxOpenEdit} onOpenChange={setProductComboboxOpenEdit}>
                        <PopoverTrigger asChild>
                            <Button id="product-combobox-edit" variant="outline" role="combobox" aria-expanded={productComboboxOpenEdit} className="w-full justify-between">
                            {productComboboxValueEdit && availableProductsForSelectEdit.find((product) => product.value === productComboboxValueEdit) 
                                ? availableProductsForSelectEdit.find((product) => product.value === productComboboxValueEdit)?.label 
                                : "اختر منتجًا من المخزون أو ابحث..."}
                            <ChevronsUpDown className="me-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                            <Command filter={(value, search) => availableProductsForSelectEdit.find(p => p.value === value)?.label.toLowerCase().includes(search.toLowerCase()) ? 1 : 0}>
                            <CommandInput placeholder="ابحث عن منتج..." value={productComboboxValueEdit} onValueChange={setProductComboboxValueEdit} />
                            <CommandList><CommandEmpty>لم يتم العثور على منتجات.</CommandEmpty>
                                <CommandGroup>
                                {availableProductsForSelectEdit.map((product) => (
                                    <CommandItem key={product.value} value={product.value} onSelect={() => { handleAddProductToOrderEdit(product.value); }}>
                                    <Check className={cn("mr-2 h-4 w-4", editedItems.some(sp => sp.itemId === product.value) ? "opacity-100" : "opacity-0")}/>
                                    {product.label}
                                    </CommandItem>
                                ))}
                                </CommandGroup>
                            </CommandList>
                            </Command>
                        </PopoverContent>
                    </Popover>
                </div>
                
                <div className="mt-3">
                    <Button type="button" variant="outline" onClick={() => setShowCustomProductFormEdit(!showCustomProductFormEdit)} className="w-full">
                        <PackagePlus className="ms-2 h-4 w-4" />
                        {showCustomProductFormEdit ? 'إلغاء إضافة منتج مخصص' : 'إضافة منتج مخصص (لمرة واحدة)'}
                    </Button>
                    {showCustomProductFormEdit && (
                        <div className="mt-3 p-3 border rounded-md bg-background space-y-2">
                            <h5 className="text-sm font-medium">تفاصيل المنتج المخصص:</h5>
                            <div><Label htmlFor="customProductNameEdit">اسم المنتج المخصص</Label><Input id="customProductNameEdit" value={customProductNameEdit} onChange={e => setCustomProductNameEdit(e.target.value)} /></div>
                            <div className="grid grid-cols-3 gap-2">
                                <div><Label htmlFor="customProductPurchasePriceEdit">سعر الشراء</Label><Input id="customProductPurchasePriceEdit" type="number" value={customProductPurchasePriceEdit} onChange={e => setCustomProductPurchasePriceEdit(e.target.value)} /></div>
                                <div><Label htmlFor="customProductSalePriceEdit">سعر البيع</Label><Input id="customProductSalePriceEdit" type="number" value={customProductSalePriceEdit} onChange={e => setCustomProductSalePriceEdit(e.target.value)} /></div>
                                <div><Label htmlFor="customProductQuantityEdit">الكمية</Label><Input id="customProductQuantityEdit" type="number" value={customProductQuantityEdit} onChange={e => setCustomProductQuantityEdit(e.target.value)} min="1" /></div>
                            </div>
                            <Button type="button" onClick={handleAddCustomProductToOrderEdit} size="sm" className="mt-2">إضافة المنتج المخصص للطلب</Button>
                        </div>
                    )}
                </div>
            </div>
            
            <div>
                <Label htmlFor="edit-calculatedSubtotalDisplay">المجموع الفرعي للمنتجات (محسوب)</Label>
                <Input id="edit-calculatedSubtotalDisplay" type="text" value={`${calculatedSubtotal.toLocaleString()} د.ع`} readOnly className="bg-muted/30 mt-1" />
            </div>

            <div>
                <Label htmlFor="edit-discountAmount">الخصم (اختياري)</Label>
                <Input 
                id="edit-discountAmount" 
                type="number" 
                value={discountAmountInput} 
                onChange={(e) => setDiscountAmountInput(e.target.value)} 
                placeholder="أدخل قيمة الخصم"
                min="0"
                className="mt-1"
                />
            </div>
            
            <div>
                <Label htmlFor="edit-finalPriceDisplay">
                السعر الإجمالي النهائي للمتجر (المحسوب بعد الخصم: <span className="font-bold text-primary">{priceAfterDiscount >= 0 ? priceAfterDiscount.toLocaleString() : '0'} د.ع</span>)
                </Label>
                <Input 
                    id="edit-manualTotalSalePriceInput" 
                    type="number" 
                    value={manualTotalSalePriceInput} 
                    onChange={(e) => setManualTotalSalePriceInput(e.target.value)} 
                    placeholder="يمكنك تغيير السعر النهائي هنا إذا أردت"
                    min="0"
                    className="mt-1"
                />
            </div>

            </form>
        </ScrollArea>
        <DialogFooter className="pt-4 border-t">
            <DialogClose asChild>
              <Button type="button" variant="outline">إلغاء</Button>
            </DialogClose>
            <Button type="submit" form="editOrderFormInternal">حفظ التعديلات</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
