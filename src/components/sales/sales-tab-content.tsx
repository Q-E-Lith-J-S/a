'use client';

import type React from 'react';
import { useState } from 'react';
import type { Order, OrderStatus } from '@/types';
import SalesDashboardStats from './sales-dashboard-stats';
import OrderDetailsModal from './order-details-modal';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Info, FileSpreadsheet } from 'lucide-react';

interface SalesTabContentProps {
  orders: Order[];
  onUpdateOrderStatus: (orderId: string, newStatus: OrderStatus) => void;
}

export default function SalesTabContent({ orders, onUpdateOrderStatus }: SalesTabContentProps) {
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedOrderForDetails, setSelectedOrderForDetails] = useState<Order | null>(null);

  const handleOpenDetailsModal = (order: Order) => {
    setSelectedOrderForDetails(order);
    setIsDetailsModalOpen(true);
  };

  const getStatusColor = (status: OrderStatus) => {
    switch (status) {
      case 'pending': return 'bg-yellow-500 hover:bg-yellow-600';
      case 'delivered': return 'bg-green-500 hover:bg-green-600';
      case 'returned': return 'bg-red-500 hover:bg-red-600';
      default: return 'bg-gray-500 hover:bg-gray-600';
    }
  };
  
  const statusTextMap: Record<OrderStatus, string> = {
    pending: 'قيد التوصيل',
    delivered: 'واصل',
    returned: 'راجع',
  };


  return (
    <div className="p-1 md:p-6 bg-card rounded-xl shadow-lg">
      <h2 className="text-3xl font-bold text-card-foreground mb-6 border-b pb-4 font-headline">المبيعات والإحصائيات</h2>
      
      <SalesDashboardStats orders={orders} />

      <h3 className="text-2xl font-bold text-card-foreground mb-4 mt-8 font-headline">قائمة الطلبات</h3>
      {orders.length > 0 ? (
        <div className="overflow-x-auto rounded-lg shadow-md border border-border">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>اسم الزبون</TableHead>
                <TableHead>جهة البيع</TableHead>
                <TableHead>السعر الإجمالي</TableHead>
                <TableHead>الربح</TableHead>
                <TableHead>تاريخ الطلب</TableHead>
                <TableHead>الحالة</TableHead>
                <TableHead className="text-center">تفاصيل</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order.id} className="hover:bg-muted/50">
                  <TableCell className="font-medium">{order.customerName}</TableCell>
                  <TableCell>{order.saleChannel === 'client' ? 'عميل' : 'زبون'}</TableCell>
                  <TableCell>{order.totalSalePrice.toLocaleString()} د.ع</TableCell>
                  <TableCell className={`font-semibold ${order.totalProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {order.totalProfit.toLocaleString()} د.ع
                  </TableCell>
                  <TableCell>{new Date(order.createdAt).toLocaleString('ar-EG')}</TableCell>
                  <TableCell>
                    <Select 
                        dir="rtl"
                        value={order.deliveryStatus} 
                        onValueChange={(newStatus: OrderStatus) => onUpdateOrderStatus(order.id, newStatus)}
                    >
                        <SelectTrigger className={`w-[130px] text-xs text-white font-semibold border-0 ${getStatusColor(order.deliveryStatus)} focus:ring-0`}>
                            <SelectValue placeholder="تغيير الحالة" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="pending">قيد التوصيل</SelectItem>
                            <SelectItem value="delivered">واصل</SelectItem>
                            <SelectItem value="returned">راجع</SelectItem>
                        </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-center">
                    <Button variant="ghost" size="icon" onClick={() => handleOpenDetailsModal(order)}>
                      <Info className="h-5 w-5 text-primary" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="col-span-full text-center py-12 text-muted-foreground">
          <FileSpreadsheet className="mx-auto h-16 w-16 mb-4" />
          <p className="text-xl">لا توجد طلبات بعد.</p>
          <p>قم بإنشاء طلبات جديدة من تبويب "المخزون" لعرضها هنا.</p>
        </div>
      )}

      <OrderDetailsModal
        order={selectedOrderForDetails}
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
      />
    </div>
  );
}
