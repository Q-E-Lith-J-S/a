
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
import { PlusCircle, Trash2, Check, ChevronsUpDown, PackagePlus, X } from 'lucide-react';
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
  maxQuantity?: number; // Only for inventory items
}

const endBuyerOrderStatuses: CustomerTransactionStatus[] = ['قيد المعالجة', 'تم التوصيل', 'راجع'];


export default function AddOrderModal({ isOpen, onClose, inventoryItems, customers, onAddOrder }: AddOrderModalProps) {
  const { toast } = useToast();

  // Order Recipient State
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | undefined>(undefined);
  const [manualRecipientName, setManualRecipientName] = useState('');
  const [manualRecipientPhone, setManualRecipientPhone] = useState('');

  // Item Selection State
  const [saleChannel, setSaleChannel] = useState<'client' | 'customer'>('customer');
  const [selectedProducts, setSelectedProducts] = useState<SelectedProductForOrder[]>([]);

  // Pricing and Notes State
  const [discount, setDiscount] = useState('');
  const [manualTotalSalePrice, setManualTotalSalePrice] = useState('');
  const [notes, setNotes] = useState('');

  // Calculated display values
  const [calculatedSubtotal, setCalculatedSubtotal] = useState(0);
  const [priceAfterDiscount, setPriceAfterDiscount] = useState(0);

  // Intermediary Sale State
  const [isIntermediarySale, setIsIntermediarySale] = useState(false);
  const [finalBuyerName, setFinalBuyerName] = useState('');
  const [finalBuyerPhone, setFinalBuyerPhone] = useState('');
  const [finalBuyerAddress, setFinalBuyerAddress] = useState('');
  const [intermediaryResalePrice, setIntermediaryResalePrice] = useState('');
  const [intermediaryDeliveryFee, setIntermediaryDeliveryFee] = useState('');
  const [intermediaryOrderStatus, setIntermediaryOrderStatus] = useState<CustomerTransactionStatus>('قيد المعالجة');
  const [calculatedIntermediaryProfit, setCalculatedIntermediaryProfit] = useState(0);

  // Combobox states
  const [productComboboxOpen, setProductComboboxOpen] = useState(false);
  const [productComboboxValue, setProductComboboxValue] = useState("");
  const [customerComboboxOpen, setCustomerComboboxOpen] = useState(false);

  // Custom Product Input State
  const [showCustomProductForm, setShowCustomProductForm] = useState(false);
  const [customProductName, setCustomProductName] = useState('');
  const [customProductPurchasePrice, setCustomProductPurchasePrice] = useState('');
  const [customProductSalePrice, setCustomProductSalePrice] = useState('');
  const [customProductQuantity, setCustomProductQuantity] = useState('1');


  const resetForm = () => {
    setSelectedCustomerId(undefined);
    setManualRecipientName('');
    setManualRecipientPhone('');
    setSaleChannel('customer');
    setSelectedProducts([]);
    setDiscount('');
    setManualTotalSalePrice('');
    setNotes('');
    setCalculatedSubtotal(0);
    setPriceAfterDiscount(0);
    setIsIntermediarySale(false);
    setFinalBuyerName('');
    setFinalBuyerPhone('');
    setFinalBuyerAddress('');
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
    if (saleChannel === 'client' && isIntermediarySale) {
      const storeSalePriceNum = parseFloat(manualTotalSalePrice || '0');
      const resalePriceNum = parseFloat(intermediaryResalePrice || '0');
      const deliveryFeeNum = parseFloat(intermediaryDeliveryFee || '0');
      setCalculatedIntermediaryProfit(resalePriceNum - storeSalePriceNum - deliveryFeeNum);
    } else {
      setCalculatedIntermediaryProfit(0);
    }
  }, [isIntermediarySale, manualTotalSalePrice, intermediaryResalePrice, intermediaryDeliveryFee, saleChannel]);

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

    // Reset custom product form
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
        if (p.isCustom) return p; // Don't change price of custom items
        const inventoryItem = inventoryItems.find(item => item.id === p.itemId);
        if (inventoryItem) {
            return { ...p, priceAtSale: value === 'client' ? inventoryItem.clientSalePrice : inventoryItem.customerSalePrice };
        }
        return p;
    }));

    if (value === 'customer') {
      setSelectedCustomerId(undefined); // Clear selected customer
      // Do NOT clear manualRecipientName or manualRecipientPhone if they were typed
      setIsIntermediarySale(false); // Hide and reset intermediary sale details
      setFinalBuyerName('');
      setFinalBuyerPhone('');
      setFinalBuyerAddress('');
      setIntermediaryResalePrice('');
      setIntermediaryDeliveryFee('');
      setIntermediaryOrderStatus('قيد المعالجة');
    }
  };

  const handleCustomerSelection = (customerId: string) => {
    const customer = customers.find(c => c.id === customerId);
    if (customer) {
      setSelectedCustomerId(customer.id);
      setManualRecipientName(customer.name);
      setManualRecipientPhone(customer.phone || '');
    }
    setCustomerComboboxOpen(false);
  };


  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!manualRecipientName.trim() || selectedProducts.length === 0) {
      toast({
        title: "خطأ في الإدخال",
        description: "الرجاء إدخال اسم مستلم الطلب واختيار منتج واحد على الأقل.",
        variant: "destructive",
      });
      return;
    }
     if (manualRecipientPhone.trim() && !/^07[0-9]{9,}$/.test(manualRecipientPhone.trim())) {
        toast({
            title: "خطأ في رقم الهاتف",
            description: "الرجاء إدخال رقم هاتف عراقي صالح (يبدأ بـ 07 ويتكون من 11 رقماً) للمستلم.",
            variant: "destructive"
        });
        return;
    }

    const finalTotalSalePriceForOrder = parseFloat(manualTotalSalePrice) || priceAfterDiscount;
    const orderDiscountAmount = parseFloat(discount || '0');

    if (isNaN(finalTotalSalePriceForOrder) || isNaN(orderDiscountAmount)) {
        toast({ title: "خطأ", description: "قيم السعر أو الخصم غير صالحة.", variant: "destructive" });
        return;
    }

    const orderPayload: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalItemSalePrice' | 'storeId'> = {
      recipientName: manualRecipientName.trim(),
      recipientPhone: manualRecipientPhone.trim() || undefined,
      selectedCustomerId: saleChannel === 'client' ? selectedCustomerId : undefined,
      saleChannel,
      items: selectedProducts.map(({maxQuantity, ...itemData}) => itemData), // Remove maxQuantity before saving
      totalSalePrice: finalTotalSalePriceForOrder < 0 ? 0 : finalTotalSalePriceForOrder,
      discountAmount: orderDiscountAmount > 0 ? orderDiscountAmount : undefined,
      deliveryStatus: 'pending',
      divisionStatus: 'not_divided',
      notes: notes.trim() || undefined,
      isIntermediarySale: saleChannel === 'client' ? isIntermediarySale : false,
    };

    if (orderPayload.isIntermediarySale && saleChannel === 'client') {
      if (!finalBuyerName.trim() || !intermediaryResalePrice) {
        toast({ title: "خطأ في بيانات الوسيط", description: "الرجاء إدخال اسم المشتري النهائي وسعر بيع الوسيط.", variant: "destructive" });
        return;
      }
       if (finalBuyerPhone.trim() && !/^07[0-9]{9,}$/.test(finalBuyerPhone.trim())) {
            toast({
                title: "خطأ في رقم هاتف المشتري النهائي",
                description: "الرجاء إدخال رقم هاتف عراقي صالح (يبدأ بـ 07 ويتكون من 11 رقماً).",
                variant: "destructive"
            });
            return;
        }
      orderPayload.finalBuyerName = finalBuyerName.trim();
      orderPayload.finalBuyerPhone = finalBuyerPhone.trim() || undefined;
      orderPayload.finalBuyerAddress = finalBuyerAddress.trim() || undefined;
      orderPayload.intermediaryResalePrice = parseFloat(intermediaryResalePrice);
      orderPayload.intermediaryDeliveryFee = parseFloat(intermediaryDeliveryFee || '0');
      orderPayload.intermediaryOrderStatus = intermediaryOrderStatus;
    }

    onAddOrder(orderPayload);
    toast({ title: "تم إنشاء الطلب", description: `تم إنشاء طلب جديد للمستلم ${orderPayload.recipientName}.` });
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

  const availableCustomersForCombobox = useMemo(() => {
    return customers.map(cust => ({ value: cust.id, label: `${cust.name} (${cust.phone})` }));
  }, [customers]);


  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); setProductComboboxOpen(false); setCustomerComboboxOpen(false); }} dir="rtl">
      <DialogContent className="sm:max-w-[700px] max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="font-headline">إضافة طلب جديد</DialogTitle>
          <DialogDescription>قم باختيار المنتجات وتفاصيل المستلم.</DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-200px)] p-1">
        <form onSubmit={handleSubmit} className="grid gap-4 py-4" id="addOrderForm">

          <div>
            <Label htmlFor="saleChannel">جهة البيع (لتسعير المنتجات وتفاصيل المستلم) <span className="text-red-500">*</span></Label>
            <Select dir="rtl" value={saleChannel} onValueChange={handleSaleChannelChange}>
              <SelectTrigger id="saleChannel"><SelectValue placeholder="اختر جهة البيع" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="customer">زبون مباشر (سعر الزبون)</SelectItem>
                <SelectItem value="client">عميل مسجل (سعر العميل)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Customer selection only if saleChannel is 'client' */}
          {saleChannel === 'client' && (
            <div className="p-3 my-2 bg-muted/30 rounded-lg border space-y-2">
              <Label htmlFor="customer-combobox">اختيار عميل مسجل (لتعبئة بيانات المستلم)</Label>
              <Popover open={customerComboboxOpen} onOpenChange={setCustomerComboboxOpen}>
                <PopoverTrigger asChild>
                  <Button id="customer-combobox" variant="outline" role="combobox" aria-expanded={customerComboboxOpen} className="w-full justify-between">
                    {selectedCustomerId ? availableCustomersForCombobox.find(c => c.value === selectedCustomerId)?.label : "اختر عميلاً لتعبئة البيانات أو أدخل يدويًا أدناه..."}
                    <ChevronsUpDown className="me-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                  <Command filter={(value, search) => availableCustomersForCombobox.find(c => c.value === value)?.label.toLowerCase().includes(search.toLowerCase()) ? 1 : 0}>
                    <CommandInput placeholder="ابحث عن عميل..." />
                    <CommandList><CommandEmpty>لم يتم العثور على عملاء.</CommandEmpty>
                      <CommandGroup>
                        {availableCustomersForCombobox.map(cust => (
                          <CommandItem key={cust.value} value={cust.value} onSelect={() => handleCustomerSelection(cust.value)}>
                            <Check className={cn("mr-2 h-4 w-4", selectedCustomerId === cust.value ? "opacity-100" : "opacity-0")} />
                            {cust.label}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              {selectedCustomerId && <p className="text-xs text-muted-foreground text-center">تم اختيار العميل: {manualRecipientName}. يمكنك تعديل الاسم/الهاتف أدناه إذا لزم الأمر.</p>}
            </div>
          )}

          {/* Recipient details - always visible, label changes based on context */}
          <div>
            <Label htmlFor="manualRecipientName">
              {saleChannel === 'client' ? 'اسم العميل المستلم (محدد أو يدوي)' : 'اسم مستلم الطلب (الزبون)'}
              <span className="text-red-500"> *</span>
            </Label>
            <Input
              id="manualRecipientName"
              value={manualRecipientName}
              onChange={(e) => setManualRecipientName(e.target.value)}
              placeholder={saleChannel === 'client' ? "اسم العميل (من القائمة أو جديد)" : "اسم الزبون"}
            />
          </div>

          <div>
            <Label htmlFor="manualRecipientPhone">
              {saleChannel === 'client' ? 'هاتف العميل المستلم (محدد أو يدوي)' : 'هاتف مستلم الطلب (الزبون)'} (اختياري)
            </Label>
            <Input
              id="manualRecipientPhone"
              type="tel"
              value={manualRecipientPhone}
              onChange={(e) => setManualRecipientPhone(e.target.value)}
              placeholder="رقم الهاتف (مثال: 07xxxxxxxxx)"
            />
          </div>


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

            {/* Add Inventory Product */}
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

            {/* Add Custom Product */}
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

          {/* Intermediary Sale Section - Only if saleChannel is 'client' */}
          {saleChannel === 'client' && (
            <div className="space-y-2 mt-4 border-t pt-4">
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <Checkbox
                    id="isIntermediarySale"
                    checked={isIntermediarySale}
                    onCheckedChange={(checked) => setIsIntermediarySale(Boolean(checked))}
                />
                <Label htmlFor="isIntermediarySale" className="text-sm font-medium">هل هذا العميل وسيط وسيقوم بإعادة بيع هذا الطلب؟</Label>
              </div>
            </div>
          )}

          {saleChannel === 'client' && isIntermediarySale && (
            <div className="p-4 border rounded-md bg-blue-50 space-y-3 mt-2">
              <h4 className="text-md font-semibold text-blue-700">تفاصيل إعادة بيع الوسيط:</h4>
              <div><Label htmlFor="finalBuyerName">اسم المشتري النهائي <span className="text-red-500">*</span></Label><Input id="finalBuyerName" value={finalBuyerName} onChange={(e) => setFinalBuyerName(e.target.value)} required={isIntermediarySale} /></div>
              <div><Label htmlFor="finalBuyerPhone">هاتف المشتري النهائي</Label><Input id="finalBuyerPhone" type="tel" value={finalBuyerPhone} onChange={(e) => setFinalBuyerPhone(e.target.value)} placeholder="مثال: 07xxxxxxxxx" /></div>
              <div><Label htmlFor="finalBuyerAddress">عنوان المشتري النهائي</Label><Textarea id="finalBuyerAddress" value={finalBuyerAddress} onChange={(e) => setFinalBuyerAddress(e.target.value)} /></div>
              <div><Label htmlFor="intermediaryResalePrice">إجمالي سعر بيع الوسيط للمشتري النهائي <span className="text-red-500">*</span></Label><Input id="intermediaryResalePrice" type="number" value={intermediaryResalePrice} onChange={(e) => setIntermediaryResalePrice(e.target.value)} required={isIntermediarySale} min="0"/></div>
              <div><Label htmlFor="intermediaryDeliveryFee">رسوم توصيل الوسيط للمشتري النهائي (إن وجدت)</Label><Input id="intermediaryDeliveryFee" type="number" value={intermediaryDeliveryFee} onChange={(e) => setIntermediaryDeliveryFee(e.target.value)} min="0"/></div>
              <div><Label htmlFor="intermediaryOrderStatus">حالة طلب الوسيط مع المشتري النهائي</Label>
                <Select dir="rtl" value={intermediaryOrderStatus} onValueChange={(value: CustomerTransactionStatus) => setIntermediaryOrderStatus(value)} required={isIntermediarySale}>
                  <SelectTrigger><SelectValue placeholder="اختر الحالة" /></SelectTrigger>
                  <SelectContent>{endBuyerOrderStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="font-semibold text-blue-700">ربح الوسيط المتوقع: {calculatedIntermediaryProfit.toLocaleString()} د.ع</div>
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
