
'use client';

import type React from 'react';
import { useState, type FormEvent, useEffect, useCallback } from 'react';
import type { Order, OrderItem, Item, OrderEditFormData } from '@/types';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface EditOrderModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onEditOrder: (orderId: string, formData: OrderEditFormData) => void;
  inventoryItems: Item[]; 
}

interface EditableOrderItem extends OrderItem {
  maxQuantity?: number; 
}

export default function EditOrderModal({ order, isOpen, onClose, onEditOrder, inventoryItems }: EditOrderModalProps) {
  const { toast } = useToast();
  const [recipientName, setRecipientName] = useState(''); // Changed from customerName
  const [recipientPhone, setRecipientPhone] = useState(''); // Changed from phoneNumber
  const [notes, setNotes] = useState('');
  const [discountAmountInput, setDiscountAmountInput] = useState('0');
  const [editedItems, setEditedItems] = useState<EditableOrderItem[]>([]);
  const [saleChannel, setSaleChannel] = useState<'client' | 'customer'>('customer');
  
  const [calculatedSubtotal, setCalculatedSubtotal] = useState(0);
  const [priceAfterDiscount, setPriceAfterDiscount] = useState(0);
  const [manualTotalSalePriceInput, setManualTotalSalePriceInput] = useState('');

  useEffect(() => {
    if (order && isOpen) {
      setRecipientName(order.recipientName || order.customerName || ''); // Use recipientName first
      setRecipientPhone(order.recipientPhone || order.phoneNumber || ''); // Use recipientPhone first
      setSaleChannel(order.saleChannel);
      setNotes(order.notes || '');
      setDiscountAmountInput(order.discountAmount?.toString() || '0');
      
      const initialEditableItems = order.items.map(item => {
        const inventoryItem = inventoryItems.find(invItem => invItem.id === item.itemId);
        return {
          ...item,
          maxQuantity: inventoryItem ? inventoryItem.quantityInStock + item.quantity : item.quantity,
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

    if (!manualTotalSalePriceInput || parseFloat(manualTotalSalePriceInput) === 0) {
         setManualTotalSalePriceInput(currentPriceAfterDiscount >= 0 ? currentPriceAfterDiscount.toFixed(0) : '0');
    }

  }, [editedItems, discountAmountInput, manualTotalSalePriceInput]);


  const handleAddProductToOrder = (itemId: string) => {
    if (!order) return;
    const itemToAdd = inventoryItems.find(item => item.id === itemId);
    if (itemToAdd && !editedItems.some(p => p.itemId === itemId) && itemToAdd.quantityInStock > 0) {
      setEditedItems(prev => [...prev, {
        itemId: itemToAdd.id,
        itemName: itemToAdd.name,
        quantity: 1,
        priceAtSale: saleChannel === 'client' ? itemToAdd.clientSalePrice : itemToAdd.customerSalePrice,
        purchasePriceAtSale: itemToAdd.purchasePrice,
        imageUrl: itemToAdd.imageUrl,
        maxQuantity: itemToAdd.quantityInStock,
      }]);
    }
  };

  const handleRemoveProductFromOrder = (itemId: string) => {
    setEditedItems(prev => prev.filter(p => p.itemId !== itemId));
  };

  const handleQuantityChange = (itemId: string, newQuantityStr: string) => {
    const newQuantity = parseInt(newQuantityStr);
    setEditedItems(prev => prev.map(p => {
      if (p.itemId === itemId) {
        const maxQty = p.maxQuantity ?? 0; 
        const updatedQuantity = Math.max(0, Math.min(isNaN(newQuantity) ? 0 : newQuantity, maxQty));
        return { ...p, quantity: updatedQuantity };
      }
      return p;
    }).filter(p => p.quantity > 0 || p.itemId === itemId)); 
  };
  
  const finalQuantityCleanup = (items: EditableOrderItem[]) => {
    return items.filter(p => p.quantity > 0);
  }

  const handleSaleChannelChange = (value: 'client' | 'customer') => {
    setSaleChannel(value);
    setEditedItems(prev => prev.map(p => {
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

    if (!recipientName || editedItems.filter(i => i.quantity > 0).length === 0) {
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
    
    const finalItemsForOrder = finalQuantityCleanup(editedItems).map(({maxQuantity, ...itemData}) => itemData);

    const parsedDiscount = parseFloat(discountAmountInput || '0');
    if (isNaN(parsedDiscount) || parsedDiscount < 0) {
        toast({ title: "خطأ", description: "قيمة الخصم يجب أن تكون رقمًا موجبًا أو صفر.", variant: "destructive" });
        return;
    }

    const formData: OrderEditFormData = {
      customerName: recipientName, // Mapped from recipientName
      phoneNumber: recipientPhone || undefined, // Mapped from recipientPhone
      notes: notes || undefined,
      discountAmount: parsedDiscount,
      items: finalItemsForOrder,
      saleChannel: saleChannel, 
    };

    onEditOrder(order.id, formData);
    onClose(); 
  };
  
  const availableProductsForSelect = inventoryItems.filter(
    item => !editedItems.some(sp => sp.itemId === item.id) && item.quantityInStock > 0
  );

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
            
            <div className="border border-border rounded-lg p-4 bg-muted/50 space-y-3 mt-2">
                <h4 className="text-md font-semibold">المنتجات في الطلب <span className="text-red-500">*</span></h4>
                {editedItems.length === 0 && <p className="text-sm text-muted-foreground">لا توجد منتجات في الطلب.</p>}
                {editedItems.map(prod => (
                <div key={prod.itemId} className="flex items-center justify-between gap-2 p-2 border-b">
                    <span className="text-sm flex-1">{prod.itemName} (المتوفر: {prod.maxQuantity ?? 'N/A'})</span>
                    <Input 
                    type="number" 
                    value={prod.quantity.toString()} 
                    onChange={(e) => handleQuantityChange(prod.itemId, e.target.value)}
                    min="0" 
                    max={prod.maxQuantity}
                    className="w-20 text-center"
                    />
                    <Button variant="ghost" size="icon" onClick={() => handleRemoveProductFromOrder(prod.itemId)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                </div>
                ))}
                {availableProductsForSelect.length > 0 && (
                    <Select dir="rtl" onValueChange={(itemId) => itemId && handleAddProductToOrder(itemId)} value="">
                        <SelectTrigger>
                            <SelectValue placeholder="أضف منتجًا من المخزون..." />
                        </SelectTrigger>
                        <SelectContent>
                            {availableProductsForSelect.map(item => (
                            <SelectItem key={item.id} value={item.id}>
                                {item.name} ({item.quantityInStock} متوفر)
                            </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}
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

    
