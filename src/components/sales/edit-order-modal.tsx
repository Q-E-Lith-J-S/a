
'use client';

import type React from 'react';
import { useState, type FormEvent, useEffect, useCallback, useMemo } from 'react';
import type { Order, OrderItem, Item, OrderEditFormData } from '@/types';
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
import { cn } from '@/lib/utils';


interface EditOrderModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onEditOrder: (orderId: string, formData: OrderEditFormData) => void;
  inventoryItems: Item[]; 
}

interface EditableOrderItem extends OrderItem {
  originalQuantityForStockCalculation?: number; // Qty of this item in the order when modal opened
  maxInventoryQuantity?: number; // Current stock of this item in inventory
}

export default function EditOrderModal({ order, isOpen, onClose, onEditOrder, inventoryItems }: EditOrderModalProps) {
  const { toast } = useToast();
  const [recipientName, setRecipientName] = useState(''); 
  const [recipientPhone, setRecipientPhone] = useState(''); 
  const [notes, setNotes] = useState('');
  const [discountAmountInput, setDiscountAmountInput] = useState('0');
  const [editedItems, setEditedItems] = useState<EditableOrderItem[]>([]);
  const [saleChannel, setSaleChannel] = useState<'client' | 'customer'>('customer');
  
  const [calculatedSubtotal, setCalculatedSubtotal] = useState(0);
  const [priceAfterDiscount, setPriceAfterDiscount] = useState(0);
  const [manualTotalSalePriceInput, setManualTotalSalePriceInput] = useState('');

  // Custom Product Input State for Edit Modal
  const [showCustomProductFormEdit, setShowCustomProductFormEdit] = useState(false);
  const [customProductNameEdit, setCustomProductNameEdit] = useState('');
  const [customProductPurchasePriceEdit, setCustomProductPurchasePriceEdit] = useState('');
  const [customProductSalePriceEdit, setCustomProductSalePriceEdit] = useState('');
  const [customProductQuantityEdit, setCustomProductQuantityEdit] = useState('1');
  const [productComboboxOpenEdit, setProductComboboxOpenEdit] = useState(false);
  const [productComboboxValueEdit, setProductComboboxValueEdit] = useState("");

  useEffect(() => {
    if (order && isOpen) {
      setRecipientName(order.recipientName || ''); 
      setRecipientPhone(order.recipientPhone || ''); 
      setSaleChannel(order.saleChannel);
      setNotes(order.notes || '');
      setDiscountAmountInput(order.discountAmount?.toString() || '0');
      
      const initialEditableItems = order.items.map(item => {
        const inventoryItem = inventoryItems.find(invItem => invItem.id === item.itemId && !item.isCustom);
        return {
          ...item,
          originalQuantityForStockCalculation: item.quantity,
          maxInventoryQuantity: inventoryItem ? inventoryItem.quantityInStock : 0,
        };
      });
      setEditedItems(initialEditableItems);
      
    } else if (!isOpen) {
      setRecipientName('');
      setRecipientPhone('');
      setNotes('');
      setDiscountAmountInput('0');
      setEditedItems([]);
      setManualTotalSalePriceInput('');
      setSaleChannel('customer');
      setShowCustomProductFormEdit(false);
      setCustomProductNameEdit('');
      setCustomProductPurchasePriceEdit('');
      setCustomProductSalePriceEdit('');
      setCustomProductQuantityEdit('1');
      setProductComboboxValueEdit("");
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

    if (!manualTotalSalePriceInput || parseFloat(manualTotalSalePriceInput) === 0 || parseFloat(manualTotalSalePriceInput) === currentPriceAfterDiscount) {
         setManualTotalSalePriceInput(currentPriceAfterDiscount >= 0 ? currentPriceAfterDiscount.toFixed(0) : '0');
    }

  }, [editedItems, discountAmountInput, manualTotalSalePriceInput]);


  const handleAddProductToOrderEdit = (itemId: string) => {
    if (!order) return;
    const itemToAdd = inventoryItems.find(item => item.id === itemId);
    if (itemToAdd && !editedItems.some(p => p.itemId === itemId && !p.isCustom) && itemToAdd.quantityInStock > 0) {
      setEditedItems(prev => [...prev, {
        itemId: itemToAdd.id,
        itemName: itemToAdd.name,
        quantity: 1,
        priceAtSale: saleChannel === 'client' ? itemToAdd.clientSalePrice : itemToAdd.customerSalePrice,
        purchasePriceAtSale: itemToAdd.purchasePrice,
        imageUrl: itemToAdd.imageUrl,
        isCustom: false,
        originalQuantityForStockCalculation: 0, // New item, was not in order before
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
      originalQuantityForStockCalculation: 0, // New custom item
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
    if (isNaN(newQuantity) || newQuantity < 0) return; // Prevent invalid input

    setEditedItems(prev => prev.map((p, i) => {
      if (i === index) {
        let maxAllowed = Infinity;
        if (!p.isCustom && p.itemId) {
            const inventoryItem = inventoryItems.find(inv => inv.id === p.itemId);
            const originalOrderQty = p.originalQuantityForStockCalculation || 0;
            maxAllowed = (inventoryItem?.quantityInStock || 0) + originalOrderQty;
        }
        const updatedQuantity = Math.max(0, Math.min(newQuantity, maxAllowed));
        return { ...p, quantity: updatedQuantity };
      }
      return p;
    }).filter(p => p.quantity > 0 || (p.itemId && editedItems[index]?.itemId === p.itemId) ) // Keep item if quantity is being edited to 0 for now
    ); 
  };
  
  const finalQuantityCleanup = (items: EditableOrderItem[]) => {
    return items.filter(p => p.quantity > 0);
  }

  const handleSaleChannelChange = (value: 'client' | 'customer') => {
    setSaleChannel(value);
    setEditedItems(prev => prev.map(p => {
        if (p.isCustom) return p; // Don't change price of custom items
        const inventoryItem = inventoryItems.find(item => item.id === p.itemId);
        if (inventoryItem) {
            return { ...p, priceAtSale: value === 'client' ? inventoryItem.clientSalePrice : inventoryItem.customerSalePrice };
        }
        return p;
    }));
  };


  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!order) return;

    const finalItemsForOrder = finalQuantityCleanup(editedItems).map(({maxInventoryQuantity, originalQuantityForStockCalculation, ...itemData}) => itemData);

    if (!recipientName || finalItemsForOrder.length === 0) {
      toast({
        title: "خطأ في الإدخال",
        description: "اسم المستلم مطلوب ويجب أن يحتوي الطلب على منتج واحد على الأقل.",
        variant: "destructive",
      });
      return;
    }
     if (recipientPhone.trim() && !/^07[0-9]{9,}$/.test(recipientPhone.trim())) {
        toast({
            title: "خطأ في رقم الهاتف",
            description: "الرجاء إدخال رقم هاتف عراقي صالح (يبدأ بـ 07 ويتكون من 11 رقماً).",
            variant: "destructive"
        });
        return;
    }
    
    const parsedDiscount = parseFloat(discountAmountInput || '0');
    if (isNaN(parsedDiscount) || parsedDiscount < 0) {
        toast({ title: "خطأ", description: "قيمة الخصم يجب أن تكون رقمًا موجبًا أو صفر.", variant: "destructive" });
        return;
    }

    const formData: OrderEditFormData = {
      customerName: recipientName, 
      phoneNumber: recipientPhone || undefined, 
      notes: notes || undefined,
      discountAmount: parsedDiscount,
      items: finalItemsForOrder,
      saleChannel: saleChannel, 
    };

    onEditOrder(order.id, formData);
    onClose(); 
  };
  
  const availableProductsForSelectEdit = useMemo(() => {
    return inventoryItems
      .filter(item => !editedItems.some(sp => sp.itemId === item.id && !sp.isCustom) && item.quantityInStock > 0)
      .map(item => ({
          value: item.id,
          label: `${item.name} (متوفر: ${item.quantityInStock}) (سعر ${saleChannel === 'client' ? 'العميل' : 'الزبون'}: ${saleChannel === 'client' ? item.clientSalePrice.toLocaleString() : item.customerSalePrice.toLocaleString()} د.ع)`
      }));
  }, [inventoryItems, editedItems, saleChannel]);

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
            <div>
                <Label htmlFor="edit-recipientName">اسم المستلم <span className="text-red-500">*</span></Label>
                <Input id="edit-recipientName" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} required />
            </div>

            <div>
                <Label htmlFor="edit-recipientPhone">رقم الهاتف (اختياري)</Label>
                <Input id="edit-recipientPhone" type="tel" value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} placeholder="مثال: 07xxxxxxxxx"/>
            </div>
             <div>
                <Label htmlFor="edit-saleChannel">جهة البيع (لتسعير المنتجات) <span className="text-red-500">*</span></Label>
                <Select dir="rtl" value={saleChannel} onValueChange={handleSaleChannelChange}>
                <SelectTrigger id="edit-saleChannel"><SelectValue placeholder="اختر جهة البيع" /></SelectTrigger>
                <SelectContent>
                    <SelectItem value="customer">زبون (سعر الزبون)</SelectItem>
                    <SelectItem value="client">عميل (سعر العميل)</SelectItem>
                </SelectContent>
                </Select>
            </div>


            <div>
                <Label htmlFor="edit-notes">الملاحظات (اختياري)</Label>
                <Textarea id="edit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            
            {/* Products Section */}
            <div className="border border-border rounded-lg p-4 bg-muted/50 space-y-3 mt-2">
                <h4 className="text-md font-semibold">المنتجات في الطلب <span className="text-red-500">*</span></h4>
                {editedItems.length === 0 && <p className="text-sm text-muted-foreground">لا توجد منتجات في الطلب.</p>}
                {editedItems.map((prod, index) => (
                <div key={prod.itemId || `custom-${index}`} className="flex items-center justify-between gap-2 p-2 border-b">
                    <div className="flex-1">
                        <span className="text-sm font-medium">{prod.itemName} {prod.isCustom && <span className="text-xs text-blue-500">(مخصص)</span>}</span>
                        <p className="text-xs text-muted-foreground">
                           سعر البيع: {prod.priceAtSale.toLocaleString()} د.ع - سعر الشراء: {prod.purchasePriceAtSale.toLocaleString()} د.ع
                           {!prod.isCustom && ` (المخزون الحالي: ${inventoryItems.find(i => i.id === prod.itemId)?.quantityInStock ?? 'N/A'})`}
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
                
                {/* Add Inventory Product */}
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

                {/* Add Custom Product */}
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
                السعر الإجمالي النهائي (المحسوب بعد الخصم: <span className="font-bold text-primary">{priceAfterDiscount >= 0 ? priceAfterDiscount.toLocaleString() : '0'} د.ع</span>)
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

    

