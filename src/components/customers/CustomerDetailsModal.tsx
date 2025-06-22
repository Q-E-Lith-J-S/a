
'use client';

import type React from 'react';
import { useMemo } from 'react';
import type { Customer, CustomerTransaction, Order, CustomerTransactionStatus } from '@/types';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from '@/components/ui/badge';
import { Separator } from '../ui/separator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Package, FileText, TrendingUp, DollarSign, ShoppingCart, ListChecks } from 'lucide-react';

interface CustomerDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: Customer | null;
  transactions: CustomerTransaction[];
  ordersAsClient: Order[];
  isLoading: boolean;
}

const formatCurrency = (amount: number | undefined) => {
  if (typeof amount !== 'number' || isNaN(amount)) return '0 د.ع';
  return `${amount.toLocaleString()} د.ع`;
};

const formatDate = (dateString: string | undefined) => {
  if (!dateString) return 'N/A';
  return new Date(dateString).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
};

const getOrderStatusBadgeClass = (status: CustomerTransactionStatus | undefined) => {
  if (status === 'تم التوصيل') return 'bg-green-100 text-green-800';
  if (status === 'راجع') return 'bg-red-100 text-red-800';
  if (status === 'قيد المعالجة') return 'bg-yellow-100 text-yellow-800';
  return 'bg-gray-100 text-gray-800';
};

const getDeliveryStatusBadgeClass = (status: string | undefined) => {
    if (status === 'delivered') return 'bg-green-100 text-green-800';
    if (status === 'returned') return 'bg-red-100 text-red-800';
    if (status === 'pending') return 'bg-yellow-100 text-yellow-800';
    return 'bg-gray-100 text-gray-800';
};

const deliveryStatusTextMap: Record<string, string> = {
  pending: 'قيد التوصيل',
  delivered: 'واصل',
  returned: 'راجع',
};


export default function CustomerDetailsModal({
  isOpen,
  onClose,
  customer,
  transactions,
  ordersAsClient,
  isLoading,
}: CustomerDetailsModalProps) {

  const financialSummaryFromTransactions = useMemo(() => {
    if (!transactions || transactions.length === 0) {
      return { totalTraderProfit: 0, totalCustomerProfit: 0, totalValueToFinalBuyer: 0, count: 0 };
    }
    return transactions.reduce((acc, tx) => {
      acc.totalTraderProfit += tx.traderProfit || 0;
      acc.totalCustomerProfit += tx.customerProfit || 0;
      acc.totalValueToFinalBuyer += tx.totalValueToBuyer || 0;
      acc.count += 1;
      return acc;
    }, { totalTraderProfit: 0, totalCustomerProfit: 0, totalValueToFinalBuyer: 0, count: 0 });
  }, [transactions]);

  const financialSummaryFromOrdersAsClient = useMemo(() => {
    if (!ordersAsClient || ordersAsClient.length === 0) {
      return {
        totalStoreSaleToClient: 0,
        totalStoreProfitFromClient: 0,
        totalClientResaleValue: 0,
        totalClientProfitFromResale: 0,
        count: 0,
        resaleOrdersCount: 0,
      };
    }
    return ordersAsClient.reduce((acc, order) => {
      acc.totalStoreSaleToClient += order.totalSalePrice || 0;
      acc.totalStoreProfitFromClient += order.totalProfit || 0;
      acc.count += 1;

      if (order.isIntermediarySale && typeof order.intermediaryResalePrice === 'number') {
        acc.totalClientResaleValue += order.intermediaryResalePrice;
        const clientCostForThisOrder = (order.totalSalePrice || 0) + (order.intermediaryDeliveryFee || 0);
        acc.totalClientProfitFromResale += (order.intermediaryResalePrice - clientCostForThisOrder);
        acc.resaleOrdersCount += 1;
      }
      return acc;
    }, {
      totalStoreSaleToClient: 0,
      totalStoreProfitFromClient: 0,
      totalClientResaleValue: 0,
      totalClientProfitFromResale: 0,
      count: 0,
      resaleOrdersCount: 0,
    });
  }, [ordersAsClient]);


  if (!customer && !isLoading) return null;

  const renderCustomerInfo = () => {
    if (!customer) return null;
    return (
      <div className="p-4 border rounded-lg bg-muted/30 mb-4">
        <h3 className="text-lg font-semibold mb-2 text-primary flex items-center">
          <DollarSign className="ms-2 h-5 w-5"/> معلومات العميل
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <p><strong>الاسم:</strong> {customer.name}</p>
          <p><strong>الهاتف:</strong> {customer.phone}</p>
          <p><strong>العنوان:</strong> {customer.address || '-'}</p>
          <p><strong>الحالة:</strong> {customer.status}</p>
          <p><strong>نوع التوصيل المفضل:</strong> {customer.deliveryType || '-'}</p>
          <p><strong>المنطقة/المحافظة:</strong> {customer.region || '-'}</p>
          <p><strong>تاريخ الإنشاء:</strong> {formatDate(customer.createdAt)}</p>
          <p><strong>آخر تحديث:</strong> {customer.updatedAt ? formatDate(customer.updatedAt) : '-'}</p>
          <p><strong>آخر معاملة/طلب:</strong> {customer.lastTransactionDate ? formatDate(customer.lastTransactionDate) : 'لا يوجد'}</p>
        </div>
      </div>
    );
  };

  const renderFinancialSummaries = () => {
    return (
        <div className="space-y-4">
            <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-md font-semibold flex items-center text-primary">
                        <TrendingUp className="ms-2 h-5 w-5"/>
                        ملخص الإحصائيات من المعاملات المالية (النظام القديم)
                    </CardTitle>
                </CardHeader>
                <CardContent className="text-sm space-y-1">
                    <p><strong>عدد المعاملات:</strong> {financialSummaryFromTransactions.count}</p>
                    <p><strong>إجمالي ربح المتجر (منها):</strong> <span className="font-bold text-green-600">{formatCurrency(financialSummaryFromTransactions.totalTraderProfit)}</span></p>
                    <p><strong>إجمالي ربح العميل (منها):</strong> <span className="font-bold text-blue-600">{formatCurrency(financialSummaryFromTransactions.totalCustomerProfit)}</span></p>
                    <p><strong>إجمالي قيمة البيع للزبائن النهائين (عبرها):</strong> {formatCurrency(financialSummaryFromTransactions.totalValueToFinalBuyer)}</p>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-md font-semibold flex items-center text-primary">
                        <ShoppingCart className="ms-2 h-5 w-5"/>
                        ملخص الإحصائيات من الطلبات كعميل وسيط (النظام الجديد)
                    </CardTitle>
                </CardHeader>
                <CardContent className="text-sm space-y-1">
                    <p><strong>عدد الطلبات الكلي كعميل وسيط:</strong> {financialSummaryFromOrdersAsClient.count}</p>
                    <p><strong>إجمالي مبيعات المتجر لهذا العميل:</strong> {formatCurrency(financialSummaryFromOrdersAsClient.totalStoreSaleToClient)}</p>
                    <p><strong>إجمالي ربح المتجر من هذا العميل:</strong> <span className="font-bold text-green-600">{formatCurrency(financialSummaryFromOrdersAsClient.totalStoreProfitFromClient)}</span></p>
                    <Separator className="my-2"/>
                    <p><strong>عدد الطلبات التي أعاد بيعها:</strong> {financialSummaryFromOrdersAsClient.resaleOrdersCount}</p>
                    <p><strong>إجمالي قيمة إعادة البيع للزبائن النهائين (عبره):</strong> {formatCurrency(financialSummaryFromOrdersAsClient.totalClientResaleValue)}</p>
                    <p><strong>إجمالي ربح العميل الصافي من إعادة البيع:</strong> <span className="font-bold text-blue-600">{formatCurrency(financialSummaryFromOrdersAsClient.totalClientProfitFromResale)}</span></p>
                </CardContent>
            </Card>
        </div>
    );
  }

  const renderTransactions = () => {
    if (transactions.length === 0) {
      return <p className="text-muted-foreground text-center py-4">لا توجد معاملات مالية (نظام قديم) مسجلة لهذا العميل.</p>;
    }
    return (
      <div className="max-h-60 overflow-y-auto border rounded-md">
        <Table>
          <TableHeader className="sticky top-0 bg-muted/50 z-10">
            <TableRow>
              <TableHead>التاريخ</TableHead>
              <TableHead>الوصف</TableHead>
              <TableHead>ربح المتجر</TableHead>
              <TableHead>ربح العميل</TableHead>
              <TableHead>الإجمالي للمشتري</TableHead>
              <TableHead>حالة الطلب للنهائي</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.map(tx => (
              <TableRow key={tx.id}>
                <TableCell>{formatDate(tx.date)}</TableCell>
                <TableCell>{tx.description || '-'}</TableCell>
                <TableCell className="text-green-600 font-semibold">{formatCurrency(tx.traderProfit)}</TableCell>
                <TableCell className="text-blue-600 font-semibold">{formatCurrency(tx.customerProfit)}</TableCell>
                <TableCell>{formatCurrency(tx.totalValueToBuyer)}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={getOrderStatusBadgeClass(tx.orderStatus)}>
                    {tx.orderStatus}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  };

  const renderOrdersAsClient = () => {
    if (ordersAsClient.length === 0) {
      return <p className="text-muted-foreground text-center py-4">لا توجد طلبات (نظام جديد) مسجلة لهذا العميل كوسيط.</p>;
    }
    return (
      <div className="max-h-60 overflow-y-auto border rounded-md">
        <Table>
          <TableHeader className="sticky top-0 bg-muted/50 z-10">
            <TableRow>
              <TableHead>تاريخ الطلب</TableHead>
              <TableHead>المستلم النهائي</TableHead>
              <TableHead>إجمالي بيع المتجر للعميل</TableHead>
              <TableHead>ربح المتجر</TableHead>
              <TableHead>حالة توصيل المتجر</TableHead>
              <TableHead>هل أعاد بيعه؟</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ordersAsClient.map(order => (
              <TableRow key={order.id}>
                <TableCell>{formatDate(order.createdAt)}</TableCell>
                <TableCell>{order.finalBuyerName}</TableCell>
                <TableCell>{formatCurrency(order.totalSalePrice)}</TableCell>
                <TableCell className="text-green-600 font-semibold">{formatCurrency(order.totalProfit)}</TableCell>
                <TableCell>
                   <Badge variant="outline" className={getDeliveryStatusBadgeClass(order.deliveryStatus)}>
                     {deliveryStatusTextMap[order.deliveryStatus] || order.deliveryStatus}
                   </Badge>
                </TableCell>
                <TableCell>{order.isIntermediarySale ? 'نعم' : 'لا'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="font-headline">
            تفاصيل العميل: {isLoading ? 'جاري التحميل...' : customer?.name}
          </DialogTitle>
          {customer && <DialogDescription>عرض معلومات العميل، ملخصاته المالية، وسجل معاملاته وطلباته.</DialogDescription>}
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-200px)] p-1">
          {isLoading ? (
            <div className="flex justify-center items-center min-h-[300px]">
              <Loader2 className="h-12 w-12 animate-spin text-primary" />
              <p className="ms-3 text-lg">جاري تحميل التفاصيل...</p>
            </div>
          ) : (
            <div className="space-y-6 py-4">
              {renderCustomerInfo()}
              <Separator />
              {renderFinancialSummaries()}
              <Separator />
              
              <div>
                <h3 className="text-lg font-semibold mb-2 text-primary flex items-center">
                    <FileText className="ms-2 h-5 w-5"/> المعاملات المالية المسجلة (النظام القديم)
                </h3>
                {renderTransactions()}
              </div>

              <Separator />

              <div>
                <h3 className="text-lg font-semibold mb-2 text-primary flex items-center">
                    <Package className="ms-2 h-5 w-5"/> الطلبات كعميل وسيط (النظام الجديد)
                </h3>
                {renderOrdersAsClient()}
              </div>
            </div>
          )}
        </ScrollArea>
        <DialogFooter className="pt-4 border-t">
          <DialogClose asChild>
            <Button type="button" variant="outline">إغلاق</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
