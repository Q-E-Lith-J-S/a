
'use client';

import type React from 'react';
import { useState, type FormEvent, useEffect, useMemo } from 'react';
import type { Customer, CustomerTransactionFormData, CustomerTransactionStatus } from '@/types';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from '@/hooks/use-toast';

interface AddCustomerTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: Customer | null; // Customer to whom this transaction belongs
  onAddTransaction: (
    customerId: string, 
    transactionData: CustomerTransactionFormData,
    calculatedProfits: { traderProfit: number; customerProfit: number; totalValueToBuyer: number }
  ) => void;
}

const transactionStatuses: CustomerTransactionStatus[] = ['قيد المعالجة', 'تم التوصيل', 'راجع'];

// Helper function to calculate profits (from old system)
const calculateTransactionDerivedValues = (
  itemCost: number,
  mySellingPriceToCustomer: number,
  customerSellingPriceToBuyer: number,
  finalDeliveryFeeToBuyer: number
) => {
  const traderProfit = mySellingPriceToCustomer - itemCost;
  const customerProfit = customerSellingPriceToBuyer - mySellingPriceToCustomer - finalDeliveryFeeToBuyer;
  const totalValueToBuyer = customerSellingPriceToBuyer + finalDeliveryFeeToBuyer;
  return { traderProfit, customerProfit, totalValueToBuyer };
};

const formatCurrency = (amount: number) => {
    return `${amount.toLocaleString()} د.ع`;
};

export default function AddCustomerTransactionModal({ 
    isOpen, 
    onClose, 
    customer, 
    onAddTransaction 
}: AddCustomerTransactionModalProps) {
  const { toast } = useToast();

  // Form state
  const [itemCost, setItemCost] = useState('');
  const [mySellingPriceToCustomer, setMySellingPriceToCustomer] = useState('');
  const [customerSellingPriceToBuyer, setCustomerSellingPriceToBuyer] = useState('');
  const [finalDeliveryFeeToBuyer, setFinalDeliveryFeeToBuyer] = useState('');
  const [transactionDate, setTransactionDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [orderStatus, setOrderStatus] = useState<CustomerTransactionStatus>('قيد المعالجة');

  // Profit preview state
  const [previewTraderProfit, setPreviewTraderProfit] = useState('0 د.ع');
  const [previewCustomerProfit, setPreviewCustomerProfit] = useState('0 د.ع');
  const [previewTotalValueToBuyer, setPreviewTotalValueToBuyer] = useState('0 د.ع');
  const [showProfitPreview, setShowProfitPreview] = useState(false);

  useEffect(() => {
    if (isOpen) {
      // Reset form when modal opens
      setItemCost('');
      setMySellingPriceToCustomer('');
      setCustomerSellingPriceToBuyer('');
      setFinalDeliveryFeeToBuyer('');
      setTransactionDate(new Date().toISOString().split('T')[0]);
      setDescription('');
      setBuyerName('');
      setBuyerPhone('');
      setBuyerAddress('');
      setOrderStatus('قيد المعالجة');
      setShowProfitPreview(false);
    }
  }, [isOpen]);

  useEffect(() => {
    // Update profit preview when relevant fields change
    const cost = parseFloat(itemCost || '0');
    const mySale = parseFloat(mySellingPriceToCustomer || '0');
    const custSale = parseFloat(customerSellingPriceToBuyer || '0');
    const delivery = parseFloat(finalDeliveryFeeToBuyer || '0');

    if (itemCost && mySellingPriceToCustomer && customerSellingPriceToBuyer && finalDeliveryFeeToBuyer) {
      const { traderProfit, customerProfit, totalValueToBuyer } = calculateTransactionDerivedValues(
        cost, mySale, custSale, delivery
      );
      setPreviewTraderProfit(formatCurrency(traderProfit));
      setPreviewCustomerProfit(formatCurrency(customerProfit));
      setPreviewTotalValueToBuyer(formatCurrency(totalValueToBuyer));
      setShowProfitPreview(true);
    } else {
      setShowProfitPreview(false);
    }
  }, [itemCost, mySellingPriceToCustomer, customerSellingPriceToBuyer, finalDeliveryFeeToBuyer]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!customer) return;

    const baseTransactionData: Omit<CustomerTransactionFormData, 'description' | 'buyerName' | 'buyerPhone' | 'buyerAddress'> = {
      itemCost: parseFloat(itemCost || '0'),
      mySellingPriceToCustomer: parseFloat(mySellingPriceToCustomer || '0'),
      customerSellingPriceToBuyer: parseFloat(customerSellingPriceToBuyer || '0'),
      finalDeliveryFeeToBuyer: parseFloat(finalDeliveryFeeToBuyer || '0'),
      date: transactionDate,
      orderStatus,
    };

    const transactionData: CustomerTransactionFormData = { ...baseTransactionData };

    const trimmedDescription = description.trim();
    if (trimmedDescription) {
      transactionData.description = trimmedDescription;
    }
    const trimmedBuyerName = buyerName.trim();
    if (trimmedBuyerName) {
      transactionData.buyerName = trimmedBuyerName;
    }
    const trimmedBuyerPhone = buyerPhone.trim();
    if (trimmedBuyerPhone) {
      transactionData.buyerPhone = trimmedBuyerPhone;
    }
    const trimmedBuyerAddress = buyerAddress.trim();
    if (trimmedBuyerAddress) {
      transactionData.buyerAddress = trimmedBuyerAddress;
    }
    
    // Validation (similar to old system)
    if (isNaN(transactionData.itemCost) || transactionData.itemCost < 0) {
      toast({ title: "خطأ", description: "تكلفة البند يجب أن تكون رقمًا موجبًا.", variant: "destructive" }); return;
    }
    if (isNaN(transactionData.mySellingPriceToCustomer) || transactionData.mySellingPriceToCustomer < 0) {
      toast({ title: "خطأ", description: "سعر بيعك للعميل يجب أن يكون رقمًا موجبًا.", variant: "destructive" }); return;
    }
    if (isNaN(transactionData.customerSellingPriceToBuyer) || transactionData.customerSellingPriceToBuyer < 0) {
      toast({ title: "خطأ", description: "سعر بيع العميل للزبون يجب أن يكون رقمًا موجبًا.", variant: "destructive" }); return;
    }
    if (isNaN(transactionData.finalDeliveryFeeToBuyer) || transactionData.finalDeliveryFeeToBuyer < 0) {
      toast({ title: "خطأ", description: "رسوم التوصيل يجب أن تكون رقمًا موجبًا.", variant: "destructive" }); return;
    }
    if (!transactionData.date) {
      toast({ title: "خطأ", description: "الرجاء إدخال تاريخ المعاملة.", variant: "destructive" }); return;
    }
     if (transactionData.buyerPhone && !/^07[0-9]{9,}$/.test(transactionData.buyerPhone)) {
        toast({ title: "خطأ في رقم الهاتف", description: "الرجاء إدخال رقم هاتف زبون نهائي عراقي صالح (يبدأ بـ 07 ويتكون من 11 رقماً).", variant: "destructive" });
        return;
    }

    const calculatedProfits = calculateTransactionDerivedValues(
        transactionData.itemCost,
        transactionData.mySellingPriceToCustomer,
        transactionData.customerSellingPriceToBuyer,
        transactionData.finalDeliveryFeeToBuyer
    );

    onAddTransaction(customer.id, transactionData, calculatedProfits);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="font-headline">إضافة معاملة جديدة للعميل: {customer?.name}</DialogTitle>
          <DialogDescription>أدخل تفاصيل المعاملة أدناه.</DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-250px)] p-1">
          <form onSubmit={handleSubmit} className="grid gap-4 py-4" id="addCustomerTransactionForm">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="trans-itemCost">تكلفة البند عليك <span className="text-red-500">*</span></Label>
                <Input id="trans-itemCost" type="number" value={itemCost} onChange={(e) => setItemCost(e.target.value)} required step="any" />
              </div>
              <div>
                <Label htmlFor="trans-mySellingPriceToCustomer">سعر بيعك للعميل (الوسيط) <span className="text-red-500">*</span></Label>
                <Input id="trans-mySellingPriceToCustomer" type="number" value={mySellingPriceToCustomer} onChange={(e) => setMySellingPriceToCustomer(e.target.value)} required step="any" />
              </div>
              <div>
                <Label htmlFor="trans-customerSellingPriceToBuyer">سعر بيع العميل للزبون النهائي <span className="text-red-500">*</span></Label>
                <Input id="trans-customerSellingPriceToBuyer" type="number" value={customerSellingPriceToBuyer} onChange={(e) => setCustomerSellingPriceToBuyer(e.target.value)} required step="any" />
              </div>
              <div>
                <Label htmlFor="trans-finalDeliveryFeeToBuyer">رسوم التوصيل النهائية للزبون <span className="text-red-500">*</span></Label>
                <Input id="trans-finalDeliveryFeeToBuyer" type="number" value={finalDeliveryFeeToBuyer} onChange={(e) => setFinalDeliveryFeeToBuyer(e.target.value)} required step="any" />
              </div>
            </div>

            {showProfitPreview && (
              <div className="p-3 my-3 bg-muted/50 rounded-lg border space-y-1 text-sm">
                <h4 className="font-semibold mb-2">نظرة عامة على الأرباح (محسوبة):</h4>
                <p>ربحك (التاجر): <span className="font-bold text-green-600">{previewTraderProfit}</span></p>
                <p>ربح العميل (الوسيط): <span className="font-bold text-blue-600">{previewCustomerProfit}</span></p>
                <p>الإجمالي على الزبون النهائي: <span className="font-bold">{previewTotalValueToBuyer}</span></p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="trans-date">تاريخ المعاملة <span className="text-red-500">*</span></Label>
                <Input id="trans-date" type="date" value={transactionDate} onChange={(e) => setTransactionDate(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="trans-orderStatus">حالة الطلب (مع الزبون النهائي) <span className="text-red-500">*</span></Label>
                <Select dir="rtl" value={orderStatus} onValueChange={(value: CustomerTransactionStatus) => setOrderStatus(value)} required>
                  <SelectTrigger id="trans-orderStatus">
                    <SelectValue placeholder="اختر الحالة" />
                  </SelectTrigger>
                  <SelectContent>
                    {transactionStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <div>
              <Label htmlFor="trans-description">الوصف (اختياري)</Label>
              <Textarea id="trans-description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="مثال: بيع جهاز موبايل، دفعة مقدمة..." />
            </div>

            <h4 className="text-md font-semibold mt-3 border-t pt-3">معلومات الزبون النهائي (اختياري)</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="trans-buyerName">اسم الزبون النهائي</Label>
                <Input id="trans-buyerName" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="trans-buyerPhone">هاتف الزبون النهائي</Label>
                <Input id="trans-buyerPhone" type="tel" value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)} placeholder="مثال: 07xxxxxxxxx" />
              </div>
            </div>
            <div>
              <Label htmlFor="trans-buyerAddress">عنوان الزبون النهائي</Label>
              <Textarea id="trans-buyerAddress" value={buyerAddress} onChange={(e) => setBuyerAddress(e.target.value)} placeholder="مثال: بغداد، الكرادة، قرب تقاطع المسبح" />
            </div>

          </form>
        </ScrollArea>
        <DialogFooter className="pt-4 border-t">
            <DialogClose asChild>
              <Button type="button" variant="outline">إلغاء</Button>
            </DialogClose>
            <Button type="submit" form="addCustomerTransactionForm">إضافة المعاملة</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

        