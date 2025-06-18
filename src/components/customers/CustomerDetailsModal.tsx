
'use client';

import type React from 'react';
import type { Customer, CustomerTransaction, Order } from '@/types';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from '@/components/ui/badge';
import { Separator } from '../ui/separator';
import { Loader2, Package, FileText } from 'lucide-react';

interface CustomerDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: Customer | null;
  transactions: CustomerTransaction[];
  ordersAsClient: Order[];
  isLoading: boolean;
}

const formatCurrency = (amount: number | undefined) => {
  if (typeof amount !== 'number') return 'N/A';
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
  if (!customer && !isLoading) return null;

  const renderCustomerInfo = () => {
    if (!customer) return null;
    return (
      <div className="p-4 border rounded-lg bg-muted/30 mb-4">
        <h3 className="text-lg font-semibold mb-2 text-primary">معلومات العميل</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <p><strong>الاسم:</strong> {customer.name}</p>
          <p><strong>الهاتف:</strong> {customer.phone}</p>
          <p><strong>العنوان:</strong> {customer.address || '-'}</p>
          <p><strong>الحالة:</strong> {customer.status}</p>
          <p><strong>نوع التوصيل المفضل:</strong> {customer.deliveryType || '-'}</p>
          <p><strong>المنطقة/المحافظة:</strong> {customer.region || '-'}</p>
          <p><strong>تاريخ الإنشاء:</strong> {formatDate(customer.createdAt)}</p>
          <p><strong>آخر تحديث:</strong> {customer.updatedAt ? formatDate(customer.updatedAt) : '-'}</p>
          <p><strong>آخر معاملة:</strong> {customer.lastTransactionDate ? formatDate(customer.lastTransactionDate) : 'لا يوجد'}</p>
        </div>
      </div>
    );
  };

  const renderTransactions = () => {
    if (transactions.length === 0) {
      return <p className="text-muted-foreground text-center py-4">لا توجد معاملات مالية مسجلة لهذا العميل.</p>;
    }
    return (
      <div className="max-h-60 overflow-y-auto border rounded-md">
        <Table>
          <TableHeader className="sticky top-0 bg-muted/50 z-10">
            <TableRow>
              <TableHead>التاريخ</TableHead>
              <TableHead>الوصف</TableHead>
              <TableHead>ربح التاجر</TableHead>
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
      return <p className="text-muted-foreground text-center py-4">لا توجد طلبات مسجلة لهذا العميل كوسيط.</p>;
    }
    return (
      <div className="max-h-60 overflow-y-auto border rounded-md">
        <Table>
          <TableHeader className="sticky top-0 bg-muted/50 z-10">
            <TableRow>
              <TableHead>تاريخ الطلب</TableHead>
              <TableHead>المستلم النهائي</TableHead>
              <TableHead>إجمالي البيع للعميل</TableHead>
              <TableHead>ربح المتجر</TableHead>
              <TableHead>حالة التوصيل للمتجر</TableHead>
              {/* Optionally add more relevant order details here */}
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
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
      <DialogContent className="sm:max-w-3xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="font-headline">
            تفاصيل العميل: {isLoading ? 'جاري التحميل...' : customer?.name}
          </DialogTitle>
          {customer && <DialogDescription>عرض معلومات العميل وسجل معاملاته وطلباته.</DialogDescription>}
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
              
              <div>
                <h3 className="text-lg font-semibold mb-2 text-primary flex items-center">
                    <FileText className="ms-2 h-5 w-5"/> المعاملات المالية المسجلة
                </h3>
                {renderTransactions()}
              </div>

              <Separator />

              <div>
                <h3 className="text-lg font-semibold mb-2 text-primary flex items-center">
                    <Package className="ms-2 h-5 w-5"/> الطلبات كعميل وسيط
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
