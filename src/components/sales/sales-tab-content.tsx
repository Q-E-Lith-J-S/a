
'use client';

import type React from 'react';
import { useState, useMemo } from 'react';
import type { Order, OrderStatus, OrderDivisionStatus, SalesFilterType, FilterableOrderStatus, FilterableDivisionStatus, Item, OrderEditFormData } from '@/types';
import SalesDashboardStats from './sales-dashboard-stats';
import OrderDetailsModal from './order-details-modal';
import EditOrderModal from './edit-order-modal'; 
import ConfirmDeleteDialog from '../shared/confirm-delete-dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Info, FileSpreadsheet, DivideCircle, CheckCircle2, FilterX, Filter as FilterIcon, Trash2, Pencil } from 'lucide-react';
import { Label } from '@/components/ui/label';

interface SalesTabContentProps {
  orders: Order[];
  inventoryItems: Item[]; // For EditOrderModal
  onUpdateOrderStatus: (orderId: string, newStatus: OrderStatus) => void;
  onUpdateOrderDivisionStatus: (orderId: string, newDivisionStatus: OrderDivisionStatus) => void;
  onDeleteOrder: (orderId: string) => void;
  onEditOrder: (orderId: string, formData: OrderEditFormData) => void; 
}

const statusTextMap: Record<OrderStatus, string> = {
  pending: 'قيد التوصيل',
  delivered: 'واصل',
  returned: 'راجع',
};

const filterableStatusTextMap: Record<FilterableOrderStatus, string> = {
  all: 'الكل',
  pending: 'قيد التوصيل',
  delivered: 'واصل',
  returned: 'راجع',
};

const divisionStatusTextMap: Record<OrderDivisionStatus, string> = {
  divided: 'تم التقسيم',
  not_divided: 'لم يتم التقسيم',
};

const filterableDivisionStatusTextMap: Record<FilterableDivisionStatus, string> = {
  all: 'الكل',
  divided: 'تم التقسيم',
  not_divided: 'لم يتم التقسيم',
};

export default function SalesTabContent({ 
  orders, 
  inventoryItems,
  onUpdateOrderStatus, 
  onUpdateOrderDivisionStatus,
  onDeleteOrder,
  onEditOrder 
}: SalesTabContentProps) {
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedOrderForDetails, setSelectedOrderForDetails] = useState<Order | null>(null);
  const [isEditOrderModalOpen, setIsEditOrderModalOpen] = useState(false);
  const [selectedOrderForEdit, setSelectedOrderForEdit] = useState<Order | null>(null);
  const [deliveryFilter, setDeliveryFilter] = useState<FilterableOrderStatus>('all');
  const [divisionFilter, setDivisionFilter] = useState<FilterableDivisionStatus>('all');

  const [isConfirmDeleteOrderDialogOpen, setIsConfirmDeleteOrderDialogOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);

  const handleOpenDetailsModal = (order: Order) => {
    setSelectedOrderForDetails(order);
    setIsDetailsModalOpen(true);
  };

  const handleOpenEditModal = (order: Order) => {
    setSelectedOrderForEdit(order);
    setIsEditOrderModalOpen(true);
  };

  const handleOpenDeleteOrderDialog = (order: Order) => {
    setOrderToDelete(order);
    setIsConfirmDeleteOrderDialogOpen(true);
  };

  const confirmDeleteOrder = () => {
    if (orderToDelete) {
      onDeleteOrder(orderToDelete.id);
    }
  };

  const handleStatCardClick = (filterValue: SalesFilterType, category: 'deliveryStatus' | 'divisionStatus' | 'all') => {
    if (category === 'deliveryStatus') {
      setDeliveryFilter(filterValue as FilterableOrderStatus);
      setDivisionFilter('all');
    } else if (category === 'divisionStatus') {
      setDivisionFilter(filterValue as FilterableDivisionStatus);
      setDeliveryFilter('all');
    } else { // 'all' category
      setDeliveryFilter('all');
      setDivisionFilter('all');
    }
  };
  
  const displayedOrders = useMemo(() => {
    return orders.filter(order => {
      const deliveryMatch = deliveryFilter === 'all' || order.deliveryStatus === deliveryFilter;
      const divisionMatch = divisionFilter === 'all' || (order.divisionStatus || 'not_divided') === divisionFilter;
      return deliveryMatch && divisionMatch;
    });
  }, [orders, deliveryFilter, divisionFilter]);

  const getStatusColor = (status: OrderStatus) => {
    switch (status) {
      case 'pending': return 'bg-yellow-500 hover:bg-yellow-600';
      case 'delivered': return 'bg-green-500 hover:bg-green-600';
      case 'returned': return 'bg-red-500 hover:bg-red-600';
      default: return 'bg-gray-500 hover:bg-gray-600';
    }
  };
  
  const getDivisionStatusColor = (status?: OrderDivisionStatus) => {
    switch (status) {
      case 'divided': return 'bg-blue-500 hover:bg-blue-600';
      case 'not_divided': return 'bg-slate-500 hover:bg-slate-600';
      default: return 'bg-gray-500 hover:bg-gray-600';
    }
  };

  const activeFiltersCount = (deliveryFilter !== 'all' ? 1 : 0) + (divisionFilter !== 'all' ? 1 : 0);

  const getActiveFilterDisplayNames = () => {
    const names = [];
    if (deliveryFilter !== 'all') {
      names.push(`التوصيل: ${filterableStatusTextMap[deliveryFilter]}`);
    }
    if (divisionFilter !== 'all') {
      names.push(`التقسيم: ${filterableDivisionStatusTextMap[divisionFilter]}`);
    }
    return names.join('، ');
  };

  return (
    <div className="p-1 md:p-6 bg-card rounded-xl shadow-lg">
      <h2 className="text-3xl font-bold text-card-foreground mb-6 border-b pb-4 font-headline">المبيعات والإحصائيات</h2>
      
      <SalesDashboardStats 
        orders={orders} 
        onStatCardClick={handleStatCardClick}
      />

      <div className="mb-6 mt-8 p-4 border rounded-lg bg-muted/30">
        <div className="flex flex-col sm:flex-row gap-4 items-end">
            <div className="flex-1">
                <Label htmlFor="deliveryFilterSelect">فلترة حسب حالة التوصيل</Label>
                <Select dir="rtl" value={deliveryFilter} onValueChange={(value: FilterableOrderStatus) => setDeliveryFilter(value)}>
                    <SelectTrigger id="deliveryFilterSelect">
                        <SelectValue placeholder="اختر حالة التوصيل" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">{filterableStatusTextMap.all}</SelectItem>
                        <SelectItem value="pending">{filterableStatusTextMap.pending}</SelectItem>
                        <SelectItem value="delivered">{filterableStatusTextMap.delivered}</SelectItem>
                        <SelectItem value="returned">{filterableStatusTextMap.returned}</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            <div className="flex-1">
                <Label htmlFor="divisionFilterSelect">فلترة حسب حالة التقسيم</Label>
                <Select dir="rtl" value={divisionFilter} onValueChange={(value: FilterableDivisionStatus) => setDivisionFilter(value)}>
                    <SelectTrigger id="divisionFilterSelect">
                        <SelectValue placeholder="اختر حالة التقسيم" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">{filterableDivisionStatusTextMap.all}</SelectItem>
                        <SelectItem value="divided">{filterableDivisionStatusTextMap.divided}</SelectItem>
                        <SelectItem value="not_divided">{filterableDivisionStatusTextMap.not_divided}</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            {activeFiltersCount > 0 && (
                <Button variant="outline" onClick={() => { setDeliveryFilter('all'); setDivisionFilter('all'); }} className="shrink-0">
                    <FilterX className="ms-2 h-4 w-4" />
                    إلغاء كل الفلاتر
                </Button>
            )}
        </div>
      </div>


      <div className="flex flex-col sm:flex-row justify-between items-center mb-4">
        <h3 className="text-2xl font-bold text-card-foreground font-headline flex items-center">
          <FilterIcon className="ms-2 h-5 w-5 text-primary"/>
          قائمة الطلبات 
          {activeFiltersCount > 0 && (
            <Badge variant="secondary" className="mr-2 align-middle">
              {getActiveFilterDisplayNames()} ({displayedOrders.length})
            </Badge>
          )}
        </h3>
      </div>

      {displayedOrders.length > 0 ? (
        <div className="overflow-x-auto rounded-lg shadow-md border border-border">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>اسم الزبون</TableHead>
                <TableHead>جهة البيع</TableHead>
                <TableHead>السعر الإجمالي</TableHead>
                <TableHead>الربح</TableHead>
                <TableHead>تاريخ الطلب</TableHead>
                <TableHead>حالة التوصيل</TableHead>
                <TableHead>حالة التقسيم</TableHead>
                <TableHead className="text-center">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayedOrders.map((order) => (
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
                            <SelectItem value="pending">{statusTextMap.pending}</SelectItem>
                            <SelectItem value="delivered">{statusTextMap.delivered}</SelectItem>
                            <SelectItem value="returned">{statusTextMap.returned}</SelectItem>
                        </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select 
                        dir="rtl"
                        value={order.divisionStatus || 'not_divided'}
                        onValueChange={(newDivStatus: OrderDivisionStatus) => onUpdateOrderDivisionStatus(order.id, newDivStatus)}
                    >
                        <SelectTrigger className={`w-[140px] text-xs text-white font-semibold border-0 ${getDivisionStatusColor(order.divisionStatus)} focus:ring-0`}>
                            <SelectValue placeholder="تغيير حالة التقسيم" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="not_divided">
                                <div className="flex items-center">
                                    <DivideCircle className="ms-2 h-4 w-4 opacity-70" /> {divisionStatusTextMap.not_divided}
                                </div>
                            </SelectItem>
                            <SelectItem value="divided">
                                <div className="flex items-center">
                                    <CheckCircle2 className="ms-2 h-4 w-4 opacity-70" /> {divisionStatusTextMap.divided}
                                </div>
                            </SelectItem>
                        </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-center whitespace-nowrap">
                    <Button variant="ghost" size="icon" onClick={() => handleOpenDetailsModal(order)} title="عرض التفاصيل">
                      <Info className="h-5 w-5 text-primary" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleOpenEditModal(order)} title="تعديل الطلب" className="mr-1">
                      <Pencil className="h-5 w-5 text-blue-600" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleOpenDeleteOrderDialog(order)} title="حذف الطلب">
                      <Trash2 className="h-5 w-5 text-destructive" />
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
          <p className="text-xl">
            {activeFiltersCount === 0 ? 'لا توجد طلبات بعد.' : `لا توجد طلبات تطابق الفلاتر المطبقة "${getActiveFilterDisplayNames()}".`}
          </p>
          <p>
            {activeFiltersCount === 0 ? 'قم بإنشاء طلبات جديدة من تبويب "المخزون" لعرضها هنا.' : 'جرّب تغيير الفلاتر أو إضافة طلبات جديدة.'}
          </p>
        </div>
      )}

      <OrderDetailsModal
        order={selectedOrderForDetails}
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
      />
      <EditOrderModal
        order={selectedOrderForEdit}
        isOpen={isEditOrderModalOpen}
        onClose={() => setIsEditOrderModalOpen(false)}
        onEditOrder={onEditOrder}
        inventoryItems={inventoryItems}
      />
      <ConfirmDeleteDialog
        isOpen={isConfirmDeleteOrderDialogOpen}
        onClose={() => setIsConfirmDeleteOrderDialogOpen(false)}
        onConfirm={confirmDeleteOrder}
        title={`حذف الطلب: #${orderToDelete?.id.substring(0, 6) || ''}`}
        description="هل أنت متأكد أنك تريد حذف هذا الطلب؟ إذا كان الطلب قيد التوصيل أو تم توصيله، سيتم إرجاع كميات المنتجات إلى المخزون. لا يمكن التراجع عن هذا الإجراء."
        confirmButtonText="نعم، قم بالحذف"
      />
    </div>
  );
}

