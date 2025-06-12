'use client';

import type React from 'react';
import { useState, type FormEvent, useEffect } from 'react';
import type { Item, Order, OrderItem } from '@/types';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PlusCircle, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface AddOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventoryItems: Item[]; // Items with quantityInStock > 0
  onAddOrder: (orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalSalePrice'>) => void;
}

interface SelectedProductForOrder extends OrderItem {
  maxQuantity: number;
}

export default function AddOrderModal({ isOpen, onClose, inventoryItems, onAddOrder }: AddOrderModalProps) {
  const { toast } = useToast();
  const [customerName, setCustomerName] = useState('');
  const [saleChannel, setSaleChannel] = useState<'client' | 'customer'>('customer');
  const [selectedProducts, setSelectedProducts] = useState<SelectedProductForOrder[]>([]);
  const [manualTotalSalePrice, setManualTotalSalePrice] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [calculatedPrice, setCalculatedPrice] = useState(0);

  useEffect(() => {
    if (isOpen) {
      // Reset form state when modal opens
      setCustomerName('');
      setSaleChannel('customer');
      setSelectedProducts([]);
      setManualTotalSalePrice('');
      setPhoneNumber('');
      setNotes('');
      setCalculatedPrice(0);
    }
  }, [isOpen]);
  
  useEffect(() => {
    let total = 0;
    selectedProducts.forEach(prod => {
      const inventoryItem = inventoryItems.find(item => item.id === prod.itemId);
      if (inventoryItem) {
        const price = saleChannel === 'client' ? inventoryItem.clientSalePrice : inventoryItem.customerSalePrice;
        total += price * prod.quantity;
      }
    });
    setCalculatedPrice(total);
    if (!manualTotalSalePrice || parseFloat(manualTotalSalePrice) === 0) { // only auto-update if manual is not set or 0
      setManualTotalSalePrice(total.toFixed(2));
    }
  }, [selectedProducts, saleChannel, inventoryItems, manualTotalSalePrice]);


  const handleAddProductToOrder = (itemId: string) => {
    const itemToAdd = inventoryItems.find(item => item.id === itemId);
    if (itemToAdd && !selectedProducts.some(p => p.itemId === itemId) && itemToAdd.quantityInStock > 0) {
      setSelectedProducts(prev => [...prev, {
        itemId: itemToAdd.id,
        itemName: itemToAdd.name,
        quantity: 1,
        priceAtSale: saleChannel === 'client' ? itemToAdd.clientSalePrice : itemToAdd.customerSalePrice,
        purchasePriceAtSale: itemToAdd.purchasePrice, // This will be used later for profit calculation
        imageUrl: itemToAdd.imageUrl,
        maxQuantity: itemToAdd.quantityInStock,
      }]);
    }
  };

  const handleRemoveProductFromOrder = (itemId: string) => {
    setSelectedProducts(prev => prev.filter(p => p.itemId !== itemId));
  };

  const handleQuantityChange = (itemId: string, newQuantity: number) => {
    setSelectedProducts(prev => prev.map(p =>
      p.itemId === itemId ? { ...p, quantity: Math.max(0, Math.min(newQuantity, p.maxQuantity)) } : p
    ).filter(p => p.quantity > 0)); // Remove if quantity becomes 0
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!customerName || selectedProducts.length === 0) {
      toast({
        title: "خطأ في الإدخال",
        description: "الرجاء إدخال اسم العميل واختيار منتج واحد على الأقل.",
        variant: "destructive",
      });
      return;
    }

    const finalTotalSalePrice = parseFloat(manualTotalSalePrice) || calculatedPrice;

    onAddOrder({
      customerName,
      saleChannel,
      items: selectedProducts.map(({maxQuantity, ...itemData}) => itemData), // strip maxQuantity before saving
      totalSalePrice: finalTotalSalePrice,
      deliveryStatus: 'pending',
      phoneNumber: phoneNumber || undefined,
      notes: notes || undefined,
    });

    toast({
      title: "تم إنشاء الطلب",
      description: `تم إنشاء طلب جديد للعميل ${customerName}.`,
    });
    onClose();
  };
  
  const availableProductsForSelect = inventoryItems.filter(
    item => !selectedProducts.some(sp => sp.itemId === item.id) && item.quantityInStock > 0
  );


  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-[700px] max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="font-headline">إضافة طلب جديد</DialogTitle>
          <DialogDescription>قم باختيار المنتجات وتحديد الكميات وتفاصيل العميل.</DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-200px)] p-1">
        <form onSubmit={handleSubmit} className="grid gap-4 py-4">
          <div>
            <Label htmlFor="customerName">اسم الزبون <span className="text-red-500">*</span></Label>
            <Input id="customerName" value={customerName} onChange={(e) => setCustomerName(e.target.value)} required />
          </div>

          <div>
            <Label htmlFor="saleChannel">جهة البيع <span className="text-red-500">*</span></Label>
            <Select dir="rtl" value={saleChannel} onValueChange={(value: 'client' | 'customer') => setSaleChannel(value)}>
              <SelectTrigger id="saleChannel">
                <SelectValue placeholder="اختر جهة البيع" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="customer">زبون</SelectItem>
                <SelectItem value="client">عميل</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="border border-border rounded-lg p-4 bg-muted/50 space-y-3">
            <h4 className="text-md font-semibold">المنتجات المختارة <span className="text-red-500">*</span></h4>
            {selectedProducts.length === 0 && <p className="text-sm text-muted-foreground">لم يتم اختيار أي منتجات بعد.</p>}
            {selectedProducts.map(prod => (
              <div key={prod.itemId} className="flex items-center justify-between gap-2 p-2 border-b">
                <span className="text-sm flex-1">{prod.itemName}</span>
                <Input 
                  type="number" 
                  value={prod.quantity} 
                  onChange={(e) => handleQuantityChange(prod.itemId, parseInt(e.target.value))}
                  min="1"
                  max={prod.maxQuantity}
                  className="w-20 text-center"
                />
                <Button variant="ghost" size="icon" onClick={() => handleRemoveProductFromOrder(prod.itemId)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
            {availableProductsForSelect.length > 0 && (
                <Select dir="rtl" onValueChange={(itemId) => itemId && handleAddProductToOrder(itemId)}>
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
            <Label htmlFor="manualTotalSalePrice">
              مجموع سعر البيع (محسوب: <span className="font-bold text-primary">{calculatedPrice.toLocaleString()} د.ع</span>)
            </Label>
            <Input 
              id="manualTotalSalePrice" 
              type="number" 
              value={manualTotalSalePrice} 
              onChange={(e) => setManualTotalSalePrice(e.target.value)} 
              placeholder="تغيير السعر الافتراضي إن أردت"
            />
          </div>

          <div>
            <Label htmlFor="phoneNumber">رقم الهاتف (اختياري)</Label>
            <Input id="phoneNumber" type="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} />
          </div>
          
          <div>
            <Label htmlFor="notes">الملاحظات (اختياري)</Label>
            <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </form>
        </ScrollArea>
        <DialogFooter className="pt-4 border-t">
            <DialogClose asChild>
              <Button type="button" variant="outline">إلغاء</Button>
            </DialogClose>
            <Button type="button" onClick={handleSubmit}>إنشاء الطلب</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
