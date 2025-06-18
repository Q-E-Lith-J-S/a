
'use client';

import type React from 'react';
import { useState, type FormEvent, useEffect, useMemo } from 'react';
import type { Item, Order, OrderItem, Customer, CustomerTransactionStatus } from '@/types';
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
import { PlusCircle, Trash2, Check, ChevronsUpDown, PackagePlus, UserPlus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';


interface AddOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventoryItems: Item[];
  customers: Customer[]; 
  onAddOrder: (orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalItemSalePrice' | 'storeId'>) => void;
}

interface SelectedProductForOrder extends OrderItem {
  maxQuantity?: number; 
}

const endBuyerOrderStatuses: CustomerTransactionStatus[] = ['قيد المعالجة', 'تم التوصيل', 'راجع'];


export default function AddOrderModal({ isOpen, onClose, inventoryItems, customers, onAddOrder }: AddOrderModalProps) {
  const { toast } = useToast();

  // Intermediary Client State (if saleChannel is 'client')
  const [selectedClientId, setSelectedClientId] = useState<string | undefined>(undefined);
  const [clientNameInput, setClientNameInput] = useState(''); 
  const [clientPhoneInput, setClientPhoneInput] = useState(''); 

  // Final Buyer State (Always visible)
  const [finalBuyerName, setFinalBuyerName] = useState('');
  const [finalBuyerPhone, setFinalBuyerPhone] = useState('');
  const [finalBuyerAddress, setFinalBuyerAddress] = useState('');

  // Item Selection State
  const [saleChannel, setSaleChannel] = useState<'customer' | 'client'>('customer'); 
  const [selectedProducts, setSelectedProducts] = useState<SelectedProductForOrder[]>([]);

  // Pricing and Notes State
  const [discount, setDiscount] = useState('');
  const [manualTotalSalePrice, setManualTotalSalePrice] = useState('');
  const [notes, setNotes] = useState('');

  // Calculated display values
  const [calculatedSubtotal, setCalculatedSubtotal] = useState(0);
  const [priceAfterDiscount, setPriceAfterDiscount] = useState(0);

  // Intermediary Resale State (only if saleChannel is 'client')
  const [isIntermediarySale, setIsIntermediarySale] = useState(false);
  const [intermediaryResalePrice, setIntermediaryResalePrice] = useState('');
  const [intermediaryDeliveryFee, setIntermediaryDeliveryFee] = useState('');
  const [intermediaryOrderStatus, setIntermediaryOrderStatus] = useState<CustomerTransactionStatus>('قيد المعالجة');
  const [calculatedIntermediaryProfit, setCalculatedIntermediaryProfit] = useState(0);

  // Combobox states
  const [productComboboxOpen, setProductComboboxOpen] = useState(false);
  const [productComboboxValue, setProductComboboxValue] = useState("");
  const [clientComboboxOpen, setClientComboboxOpen] = useState(false);

  // Custom Product Input State
  const [showCustomProductForm, setShowCustomProductForm] = useState(false);
  const [customProductName, setCustomProductName] = useState('');
  const [customProductPurchasePrice, setCustomProductPurchasePrice] = useState('');
  const [customProductSalePrice, setCustomProductSalePrice] = useState('');
  const [customProductQuantity, setCustomProductQuantity] = useState('1');


  const resetForm = () => {
    setSelectedClientId(undefined);
    setClientNameInput('');
    setClientPhoneInput('');
    setFinalBuyerName('');
    setFinalBuyerPhone('');
    setFinalBuyerAddress('');
    setSaleChannel('customer');
    setSelectedProducts([]);
    setDiscount('');
    setManualTotalSalePrice('');
    setNotes('');
    setCalculatedSubtotal(0);
    setPriceAfterDiscount(0);
    setIsIntermediarySale(false);
    setIntermediaryResalePrice('');
    setIntermediaryDeliveryFee('');
    setIntermediaryOrderStatus('قيد المعالجة');
    setCalculatedIntermediaryProfit(0);
    setProductComboboxValue("");
    setShowCustomProductForm(false);
    setCustomProductName('');
    setCustomProductPurchasePrice('');
    setCustomProductSalePrice('');
    setCustomProductQuantity('1');
  };

  useEffect(() => {
    if (isOpen) {
      resetForm();
    }
  }, [isOpen]);

  useEffect(() => {
    let subtotal = 0;
    selectedProducts.forEach(prod => {
      subtotal += prod.priceAtSale * prod.quantity;
    });
    setCalculatedSubtotal(subtotal);

    const parsedDiscount = parseFloat(discount || '0');
    const currentPriceAfterDiscount = subtotal - parsedDiscount;
    setPriceAfterDiscount(currentPriceAfterDiscount);

    if (!manualTotalSalePrice || parseFloat(manualTotalSalePrice) === (subtotal - (parseFloat(discount || '0') || 0) ) ) {
        setManualTotalSalePrice(currentPriceAfterDiscount >= 0 ? currentPriceAfterDiscount.toFixed(0) : '0');
    }
  }, [selectedProducts, discount, manualTotalSalePrice]);

  useEffect(() => {
    // Calculate intermediary profit only if it's an intermediary sale and all relevant prices are entered
    if (saleChannel === 'client' && isIntermediarySale) {
      const storeSalePriceToClientNum = parseFloat(manualTotalSalePrice || '0'); 
      const clientResaleToFinalBuyerNum = parseFloat(intermediaryResalePrice || '0');
      const clientDeliveryFeeToFinalBuyerNum = parseFloat(intermediaryDeliveryFee || '0');
      
      // Ensure all numbers are valid for calculation
      if (!isNaN(storeSalePriceToClientNum) && !isNaN(clientResaleToFinalBuyerNum) && !isNaN(clientDeliveryFeeToFinalBuyerNum)) {
        setCalculatedIntermediaryProfit(clientResaleToFinalBuyerNum - storeSalePriceToClientNum - clientDeliveryFeeToFinalBuyerNum);
      } else {
        setCalculatedIntermediaryProfit(0); // Or some indicator of incomplete data
      }
    } else {
      setCalculatedIntermediaryProfit(0);
    }
  }, [saleChannel, isIntermediarySale, manualTotalSalePrice, intermediaryResalePrice, intermediaryDeliveryFee]);


  const handleAddProductToOrder = (itemId: string) => {
    const itemToAdd = inventoryItems.find(item => item.id === itemId);
    if (itemToAdd && !selectedProducts.some(p => p.itemId === itemId && !p.isCustom) && itemToAdd.quantityInStock > 0) {
      setSelectedProducts(prev => [...prev, {
        itemId: itemToAdd.id,
        itemName: itemToAdd.name,
        quantity: 1,
        priceAtSale: saleChannel === 'client' ? itemToAdd.clientSalePrice : itemToAdd.customerSalePrice,
        purchasePriceAtSale: itemToAdd.purchasePrice,
        imageUrl: itemToAdd.imageUrl,
        maxQuantity: itemToAdd.quantityInStock,
        isCustom: false,
      }]);
      setProductComboboxValue(""); 
      setProductComboboxOpen(false);
    }
  };

  const handleAddCustomProductToOrder = () => {
    if (!customProductName.trim() || !customProductPurchasePrice || !customProductSalePrice || !customProductQuantity) {
      toast({ title: "خطأ", description: "يرجى ملء جميع حقول المنتج المخصص.", variant: "destructive" });
      return;
    }
    const purchasePrice = parseFloat(customProductPurchasePrice);
    const salePrice = parseFloat(customProductSalePrice);
    const quantity = parseInt(customProductQuantity, 10);

    if (isNaN(purchasePrice) || isNaN(salePrice) || isNaN(quantity) || quantity <= 0) {
      toast({ title: "خطأ", description: "الرجاء إدخال قيم رقمية صالحة للأسعار والكمية للمنتج المخصص.", variant: "destructive" });
      return;
    }

    setSelectedProducts(prev => [...prev, {
      itemName: customProductName.trim(),
      quantity: quantity,
      priceAtSale: salePrice,
      purchasePriceAtSale: purchasePrice,
      isCustom: true,
    }]);

    setCustomProductName('');
    setCustomProductPurchasePrice('');
    setCustomProductSalePrice('');
    setCustomProductQuantity('1');
    setShowCustomProductForm(false);
  };


  const handleRemoveProductFromOrder = (index: number) => {
    setSelectedProducts(prev => prev.filter((_, i) => i !== index));
  };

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
            return { ...p, priceAtSale: value === 'client' ? inventoryItem.clientSalePrice : inventoryItem.customerSalePrice };
        }
        return p;
    }));

    if (value === 'customer') {
      // Reset client-specific fields when switching to direct customer
      setSelectedClientId(undefined);
      setClientNameInput('');
      setClientPhoneInput('');
      setIsIntermediarySale(false); 
      setIntermediaryResalePrice('');
      setIntermediaryDeliveryFee('');
      setIntermediaryOrderStatus('قيد المعالجة');
      setCalculatedIntermediaryProfit(0);
    }
  };

  const handleClientSelection = (clientId: string) => {
    const client = customers.find(c => c.id === clientId);
    if (client) {
      setSelectedClientId(client.id);
      setClientNameInput(client.name); 
      setClientPhoneInput(client.phone || ''); 
    }
    setClientComboboxOpen(false);
  };


  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!finalBuyerName.trim()) {
      toast({ title: "خطأ في الإدخال", description: "الرجاء إدخال اسم مستلم الطلب النهائي.", variant: "destructive"});
      return;
    }
    if (selectedProducts.length === 0) {
      toast({ title: "خطأ في الإدخال", description: "الرجاء اختيار منتج واحد على الأقل.", variant: "destructive" });
      return;
    }
    
    if (finalBuyerPhone.trim() && !/^07[0-9]{9,}$/.test(finalBuyerPhone.trim())) {
        toast({ title: "خطأ في رقم هاتف المستلم النهائي", description: "الرجاء إدخال رقم هاتف عراقي صالح للمستلم النهائي.", variant: "destructive"});
        return;
    }
    if (saleChannel === 'client' && clientPhoneInput.trim() && !/^07[0-9]{9,}$/.test(clientPhoneInput.trim())) {
        toast({ title: "خطأ في رقم هاتف العميل الوسيط", description: "الرجاء إدخال رقم هاتف عراقي صالح للعميل الوسيط.", variant: "destructive"});
        return;
    }


    const finalTotalSalePriceForOrder = parseFloat(manualTotalSalePrice) || priceAfterDiscount;
    const orderDiscountAmount = parseFloat(discount || '0');

    if (isNaN(finalTotalSalePriceForOrder) || isNaN(orderDiscountAmount)) {
        toast({ title: "خطأ", description: "قيم السعر أو الخصم غير صالحة.", variant: "destructive" });
        return;
    }

    const orderPayload: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalItemSalePrice' | 'storeId'> = {
      finalBuyerName: finalBuyerName.trim(),
      finalBuyerPhone: finalBuyerPhone.trim() || undefined,
      finalBuyerAddress: finalBuyerAddress.trim() || undefined,
      
      saleChannel,
      items: selectedProducts.map(({maxQuantity, ...itemData}) => itemData), 
      totalSalePrice: finalTotalSalePriceForOrder < 0 ? 0 : finalTotalSalePriceForOrder,
      discountAmount: orderDiscountAmount > 0 ? orderDiscountAmount : undefined,
      deliveryStatus: 'pending',
      divisionStatus: 'not_divided',
      notes: notes.trim() || undefined,
    };

    if (saleChannel === 'client') {
      orderPayload.selectedCustomerId = selectedClientId; // Can be undefined if clientNameInput is manual
      orderPayload.recipientName = clientNameInput.trim() || undefined; 
      orderPayload.recipientPhone = clientPhoneInput.trim() || undefined;
      orderPayload.isIntermediarySale = isIntermediarySale;

      if (isIntermediarySale) {
        if (!intermediaryResalePrice) {
          toast({ title: "خطأ في بيانات الوسيط", description: "الرجاء إدخال سعر بيع الوسيط للمشتري النهائي.", variant: "destructive" });
          return;
        }
        orderPayload.intermediaryResalePrice = parseFloat(intermediaryResalePrice);
        orderPayload.intermediaryDeliveryFee = parseFloat(intermediaryDeliveryFee || '0');
        orderPayload.intermediaryOrderStatus = intermediaryOrderStatus;
      }
    }

    onAddOrder(orderPayload);
    toast({ title: "تم إنشاء الطلب", description: `تم إنشاء طلب جديد للمستلم ${orderPayload.finalBuyerName}.` });
    onClose();
  };

  const availableProductsForCombobox = useMemo(() => {
    return inventoryItems
      .filter(item => !selectedProducts.some(sp => sp.itemId === item.id && !sp.isCustom) && item.quantityInStock > 0)
      .map(item => ({
          value: item.id,
          label: `${item.name} (متوفر: ${item.quantityInStock}) (سعر ${saleChannel === 'client' ? 'العميل' : 'الزبون'}: ${saleChannel === 'client' ? item.clientSalePrice.toLocaleString() : item.customerSalePrice.toLocaleString()} د.ع)`
      }));
  }, [inventoryItems, selectedProducts, saleChannel]);

  const availableClientsForCombobox = useMemo(() => { 
    return customers.map(cust => ({ value: cust.id, label: `${cust.name} (${cust.phone})` }));
  }, [customers]);


  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); setProductComboboxOpen(false); setClientComboboxOpen(false); }} dir="rtl">
      <DialogContent className="sm:max-w-[700px] max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="font-headline">إضافة طلب جديد</DialogTitle>
          <DialogDescription>قم بتفاصيل الطلب والمستلم النهائي. الأسعار تتغير بناءً على جهة البيع.</DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-200px)] p-1">
        <form onSubmit={handleSubmit} className="grid gap-4 py-4" id="addOrderForm">

          <div>
            <Label htmlFor="saleChannel">جهة البيع (لتسعير المنتجات وتحديد تفاصيل إضافية) <span className="text-red-500">*</span></Label>
            <Select dir="rtl" value={saleChannel} onValueChange={handleSaleChannelChange}>
              <SelectTrigger id="saleChannel"><SelectValue placeholder="اختر جهة البيع" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="customer">زبون مباشر (سعر الزبون)</SelectItem>
                <SelectItem value="client">عميل وسيط (سعر العميل)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          {/* Final Buyer Details - Always Visible */}
          <div className="p-3 my-2 bg-background rounded-lg border border-primary/50 space-y-3">
             <h4 className="text-md font-semibold text-primary">تفاصيل مستلم الطلب النهائي:</h4>
            <div>
              <Label htmlFor="finalBuyerName">اسم مستلم الطلب النهائي <span className="text-red-500">*</span></Label>
              <Input id="finalBuyerName" value={finalBuyerName} onChange={(e) => setFinalBuyerName(e.target.value)} placeholder="اسم الشخص الذي سيتسلم الطلب" required/>
            </div>
            <div>
              <Label htmlFor="finalBuyerPhone">هاتف مستلم الطلب النهائي (اختياري)</Label>
              <Input id="finalBuyerPhone" type="tel" value={finalBuyerPhone} onChange={(e) => setFinalBuyerPhone(e.target.value)} placeholder="رقم الهاتف (مثال: 07xxxxxxxxx)" />
            </div>
            <div>
              <Label htmlFor="finalBuyerAddress">عنوان مستلم الطلب النهائي (اختياري)</Label>
              <Textarea id="finalBuyerAddress" value={finalBuyerAddress} onChange={(e) => setFinalBuyerAddress(e.target.value)} placeholder="العنوان التفصيلي للمستلم النهائي"/>
            </div>
          </div>

          {/* Client (Intermediary) Details - Only if saleChannel is 'client' */}
          {saleChannel === 'client' && (
            <div className="p-3 my-2 bg-muted/30 rounded-lg border space-y-3">
              <h4 className="text-md font-semibold">تفاصيل العميل الوسيط (اختياري):</h4>
              <div>
                <Label htmlFor="client-combobox">اختيار عميل وسيط مسجل (لتعبئة البيانات أدناه)</Label>
                <Popover open={clientComboboxOpen} onOpenChange={setClientComboboxOpen}>
                  <PopoverTrigger asChild>
                    <Button id="client-combobox" variant="outline" role="combobox" aria-expanded={clientComboboxOpen} className="w-full justify-between">
                      {selectedClientId && availableClientsForCombobox.find(c => c.value === selectedClientId)
                        ? availableClientsForCombobox.find(c => c.value === selectedClientId)?.label 
                        : (clientNameInput ? `${clientNameInput} (مدخل يدويًا)` : "اختر عميلاً وسيطًا أو أدخل بياناته أدناه...")}
                      <ChevronsUpDown className="me-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                    <Command filter={(value, search) => availableClientsForCombobox.find(c => c.value === value)?.label.toLowerCase().includes(search.toLowerCase()) ? 1 : 0}>
                      <CommandInput placeholder="ابحث عن عميل وسيط..." />
                      <CommandList><CommandEmpty>لم يتم العثور على عملاء وسطاء.</CommandEmpty>
                        <CommandGroup>
                          {availableClientsForCombobox.map(cust => (
                            <CommandItem key={cust.value} value={cust.value} onSelect={() => handleClientSelection(cust.value)}>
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
                <Label htmlFor="clientNameInput">اسم العميل الوسيط (إن لم يكن من القائمة أو للتأكيد)</Label>
                <Input id="clientNameInput" value={clientNameInput} onChange={(e) => { setClientNameInput(e.target.value); if(selectedClientId) setSelectedClientId(undefined); }} placeholder="اسم العميل الوسيط"/>
              </div>
              <div>
                <Label htmlFor="clientPhoneInput">هاتف العميل الوسيط</Label>
                <Input id="clientPhoneInput" type="tel" value={clientPhoneInput} onChange={(e) => { setClientPhoneInput(e.target.value); if(selectedClientId) setSelectedClientId(undefined); }} placeholder="رقم هاتف العميل الوسيط"/>
              </div>
            </div>
          )}


          {/* Products Section */}
          <div className="border border-border rounded-lg p-4 bg-muted/50 space-y-3">
            <h4 className="text-md font-semibold">المنتجات المختارة <span className="text-red-500">*</span></h4>
            {selectedProducts.length === 0 && <p className="text-sm text-muted-foreground">لم يتم اختيار أي منتجات بعد.</p>}
            {selectedProducts.map((prod, index) => (
              <div key={prod.itemId || `custom-${index}`} className="flex items-center justify-between gap-2 p-2 border-b">
                <div className="flex-1">
                  <span className="text-sm font-medium">{prod.itemName} {prod.isCustom && <span className="text-xs text-blue-500">(مخصص)</span>}</span>
                  <p className="text-xs text-muted-foreground">سعر البيع: {prod.priceAtSale.toLocaleString()} د.ع - سعر الشراء: {prod.purchasePriceAtSale.toLocaleString()} د.ع</p>
                </div>
                <Input type="number" value={prod.quantity} onChange={(e) => handleQuantityChange(index, parseInt(e.target.value))} min="1" max={prod.isCustom ? undefined : prod.maxQuantity} className="w-20 text-center"/>
                <Button variant="ghost" size="icon" onClick={() => handleRemoveProductFromOrder(index)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            ))}

            <div className="mt-2">
                 <Label htmlFor="product-combobox">إضافة منتج من المخزون</Label>
                <Popover open={productComboboxOpen} onOpenChange={setProductComboboxOpen}>
                    <PopoverTrigger asChild>
                        <Button id="product-combobox" variant="outline" role="combobox" aria-expanded={productComboboxOpen} className="w-full justify-between">
                        {productComboboxValue && availableProductsForCombobox.find((product) => product.value === productComboboxValue)
                            ? availableProductsForCombobox.find((product) => product.value === productComboboxValue)?.label
                            : "اختر منتجًا من المخزون أو ابحث..."}
                        <ChevronsUpDown className="me-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                        <Command filter={(value, search) => availableProductsForCombobox.find(p => p.value === value)?.label.toLowerCase().includes(search.toLowerCase()) ? 1 : 0}>
                        <CommandInput placeholder="ابحث عن منتج..." value={productComboboxValue} onValueChange={setProductComboboxValue} />
                        <CommandList><CommandEmpty>لم يتم العثور على منتجات.</CommandEmpty>
                            <CommandGroup>
                            {availableProductsForCombobox.map((product) => (
                                <CommandItem key={product.value} value={product.value} onSelect={() => { handleAddProductToOrder(product.value); }}>
                                <Check className={cn("mr-2 h-4 w-4", selectedProducts.some(sp => sp.itemId === product.value) ? "opacity-100" : "opacity-0")}/>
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
                <Button type="button" variant="outline" onClick={() => setShowCustomProductForm(!showCustomProductForm)} className="w-full">
                    <PackagePlus className="ms-2 h-4 w-4" />
                    {showCustomProductForm ? 'إلغاء إضافة منتج مخصص' : 'إضافة منتج مخصص (لمرة واحدة)'}
                </Button>
                {showCustomProductForm && (
                    <div className="mt-3 p-3 border rounded-md bg-background space-y-2">
                        <h5 className="text-sm font-medium">تفاصيل المنتج المخصص:</h5>
                        <div><Label htmlFor="customProductName">اسم المنتج المخصص</Label><Input id="customProductName" value={customProductName} onChange={e => setCustomProductName(e.target.value)} /></div>
                        <div className="grid grid-cols-3 gap-2">
                            <div><Label htmlFor="customProductPurchasePrice">سعر الشراء</Label><Input id="customProductPurchasePrice" type="number" value={customProductPurchasePrice} onChange={e => setCustomProductPurchasePrice(e.target.value)} /></div>
                            <div><Label htmlFor="customProductSalePrice">سعر البيع</Label><Input id="customProductSalePrice" type="number" value={customProductSalePrice} onChange={e => setCustomProductSalePrice(e.target.value)} /></div>
                            <div><Label htmlFor="customProductQuantity">الكمية</Label><Input id="customProductQuantity" type="number" value={customProductQuantity} onChange={e => setCustomProductQuantity(e.target.value)} min="1" /></div>
                        </div>
                        <Button type="button" onClick={handleAddCustomProductToOrder} size="sm" className="mt-2">إضافة المنتج المخصص للطلب</Button>
                    </div>
                )}
            </div>
          </div>

          <div><Label htmlFor="calculatedSubtotalDisplay">المجموع الفرعي (محسوب للمتجر)</Label><Input id="calculatedSubtotalDisplay" type="text" value={`${calculatedSubtotal.toLocaleString()} د.ع`} readOnly className="bg-muted/30" /></div>
          <div><Label htmlFor="discount">خصم المتجر (اختياري)</Label><Input id="discount" type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="أدخل قيمة الخصم" min="0"/></div>
          <div><Label htmlFor="manualTotalSalePrice">مجموع سعر بيع المتجر النهائي (المحسوب: <span className="font-bold text-primary">{priceAfterDiscount >= 0 ? priceAfterDiscount.toLocaleString() : '0'} د.ع</span>)</Label><Input id="manualTotalSalePrice" type="number" value={manualTotalSalePrice} onChange={(e) => setManualTotalSalePrice(e.target.value)} placeholder="يمكنك تغيير السعر النهائي هنا" min="0"/></div>
          <div><Label htmlFor="notes">ملاحظات الطلب (للمتجر - اختياري)</Label><Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>

          {/* Intermediary (Client's) Resale Section - Only if saleChannel is 'client' */}
          {saleChannel === 'client' && (
            <div className="space-y-2 mt-4 border-t pt-4">
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <Checkbox
                    id="isIntermediarySale"
                    checked={isIntermediarySale}
                    onCheckedChange={(checked) => setIsIntermediarySale(Boolean(checked))}
                    disabled={!clientNameInput.trim() && !selectedClientId} // Disable if no client chosen/entered
                />
                <Label htmlFor="isIntermediarySale" className="text-sm font-medium">
                    هل هذا العميل الوسيط سيقوم بإعادة بيع هذا الطلب للمستلم النهائي المذكور أعلاه؟
                </Label>
              </div>
            
              {isIntermediarySale && (clientNameInput.trim() || selectedClientId) && (
                <div className="p-4 border rounded-md bg-blue-50 space-y-3 mt-2">
                  <h4 className="text-md font-semibold text-blue-700">تفاصيل إعادة بيع الوسيط (للمستلم النهائي المذكور أعلاه):</h4>
                  <div><Label htmlFor="intermediaryResalePrice">إجمالي سعر بيع الوسيط للمستلم النهائي <span className="text-red-500">*</span></Label><Input id="intermediaryResalePrice" type="number" value={intermediaryResalePrice} onChange={(e) => setIntermediaryResalePrice(e.target.value)} required={isIntermediarySale} min="0"/></div>
                  <div><Label htmlFor="intermediaryDeliveryFee">رسوم توصيل الوسيط للمستلم النهائي (إن وجدت)</Label><Input id="intermediaryDeliveryFee" type="number" value={intermediaryDeliveryFee} onChange={(e) => setIntermediaryDeliveryFee(e.target.value)} min="0"/></div>
                  <div><Label htmlFor="intermediaryOrderStatus">حالة طلب الوسيط مع المستلم النهائي</Label>
                    <Select dir="rtl" value={intermediaryOrderStatus} onValueChange={(value: CustomerTransactionStatus) => setIntermediaryOrderStatus(value)} required={isIntermediarySale}>
                      <SelectTrigger><SelectValue placeholder="اختر الحالة" /></SelectTrigger>
                      <SelectContent>{endBuyerOrderStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="font-semibold text-blue-700">ربح الوسيط المتوقع: {calculatedIntermediaryProfit.toLocaleString()} د.ع</div>
                </div>
              )}
            </div>
          )}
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

