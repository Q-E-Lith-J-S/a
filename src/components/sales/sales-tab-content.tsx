
'use client';

import type React from 'react';
import { useState, useMemo } from 'react';
import type { Order, OrderStatus, OrderDivisionStatus, SalesFilterType, FilterableOrderStatus, FilterableDivisionStatus, Item, OrderEditFormData, Customer } from '@/types';
import SalesDashboardStats from './sales-dashboard-stats';
import OrderDetailsModal from './order-details-modal';
import EditOrderModal from './edit-order-modal';
import ConfirmDeleteDialog from '../shared/confirm-delete-dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar"; // Added
import { Info, FileSpreadsheet, DivideCircle, CheckCircle2, Search, XCircle, Trash2, Pencil, Filter, CalendarDays } from 'lucide-react'; // Added CalendarDays
import { Label } from '@/components/ui/label';
import { format, startOfDay, endOfDay } from 'date-fns'; // Added date-fns

interface SalesTabContentProps {
  orders: Order[];
  inventoryItems: Item[];
  customers: Customer[];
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
  customers,
  onUpdateOrderStatus,
  onUpdateOrderDivisionStatus,
  onDeleteOrder,
  onEditOrder
}: SalesTabContentProps) {
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedOrderForDetails, setSelectedOrderForDetails] = useState<Order | null>(null);
  const [isEditOrderModalOpen, setIsEditOrderModalOpen] = useState(false);
  const [selectedOrderForEdit, setSelectedOrderForEdit] = useState<Order | null>(null);

  const [nameSearchInput, setNameSearchInput] = useState('');
  const [phoneSearchInput, setPhoneSearchInput] = useState('');
  const [orderIdSearch, setOrderIdSearch] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState<FilterableOrderStatus>('all');
  const [divisionFilter, setDivisionFilter] = useState<FilterableDivisionStatus>('all');
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined); // Added
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined); // Added
  const [isFilterPopoverOpen, setIsFilterPopoverOpen] = useState(false);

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
    clearAllFilters(false); // Keep popover open if it was already open
    if (category === 'deliveryStatus') {
      setDeliveryFilter(filterValue as FilterableOrderStatus);
    } else if (category === 'divisionStatus') {
      setDivisionFilter(filterValue as FilterableDivisionStatus);
    }
    // No date filters applied from stat cards for now
  };

  const clearAllFilters = (closePopover = true) => {
    setNameSearchInput('');
    setPhoneSearchInput('');
    setOrderIdSearch('');
    setDeliveryFilter('all');
    setDivisionFilter('all');
    setDateFrom(undefined); // Added
    setDateTo(undefined); // Added
    if (closePopover) {
      setIsFilterPopoverOpen(false);
    }
  };

  const activeFilterCount = [
    nameSearchInput,
    phoneSearchInput,
    orderIdSearch,
    deliveryFilter !== 'all' ? deliveryFilter : '',
    divisionFilter !== 'all' ? divisionFilter : '',
    dateFrom ? 'dateFrom' : '', // Added
    dateTo ? 'dateTo' : '', // Added
  ].filter(Boolean).length;

  const getActiveFilterDisplayNames = () => {
    const names = [];
    if (nameSearchInput) names.push(`بحث بالاسم: ${nameSearchInput}`);
    if (phoneSearchInput) names.push(`بحث بالهاتف: ${phoneSearchInput}`);
    if (orderIdSearch) names.push(`معرف الطلب: ${orderIdSearch}`);
    if (deliveryFilter !== 'all') names.push(`التوصيل: ${filterableStatusTextMap[deliveryFilter]}`);
    if (divisionFilter !== 'all') names.push(`التقسيم: ${filterableDivisionStatusTextMap[divisionFilter]}`);
    if (dateFrom) names.push(`من تاريخ: ${format(dateFrom, 'dd/MM/yyyy')}`); // Added
    if (dateTo) names.push(`إلى تاريخ: ${format(dateTo, 'dd/MM/yyyy')}`); // Added
    return names.join('، ');
  };

  const displayedOrders = useMemo(() => {
    return orders.filter(order => {
      const nameSearchLower = nameSearchInput.toLowerCase();
      const nameMatches = nameSearchInput ?
        (order.finalBuyerName?.toLowerCase().includes(nameSearchLower)) ||
        (order.saleChannel === 'client' && order.recipientName?.toLowerCase().includes(nameSearchLower))
        : true;

      const phoneMatches = phoneSearchInput ?
        (order.finalBuyerPhone?.includes(phoneSearchInput)) ||
        (order.saleChannel === 'client' && order.recipientPhone?.includes(phoneSearchInput))
        : true;

      const orderIdMatch = orderIdSearch ? order.id.toLowerCase().includes(orderIdSearch.toLowerCase()) : true;
      const deliveryMatch = deliveryFilter === 'all' || order.deliveryStatus === deliveryFilter;
      const divisionMatch = divisionFilter === 'all' || (order.divisionStatus || 'not_divided') === divisionFilter;
      
      const orderDate = new Date(order.createdAt);
      const dateFromMatch = dateFrom ? orderDate >= startOfDay(dateFrom) : true; // Added
      const dateToMatch = dateTo ? orderDate <= endOfDay(dateTo) : true; // Added

      return nameMatches && phoneMatches && orderIdMatch && deliveryMatch && divisionMatch && dateFromMatch && dateToMatch; // Added date matches
    });
  }, [orders, nameSearchInput, phoneSearchInput, orderIdSearch, deliveryFilter, divisionFilter, dateFrom, dateTo]); // Added date dependencies

  const getStatusColor = (status: OrderStatus) => {
    switch (status) {
      case 'pending': return 'bg-yellow-500 hover:bg-yellow-600';
      case 'delivered': return 'bg-green-500 hover:bg-green-700';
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

  return (
    <div className="p-1 md:p-6 bg-card rounded-xl shadow-lg">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 border-b pb-4">
        <h2 className="text-3xl font-bold text-card-foreground font-headline">المبيعات والإحصائيات</h2>
        <Popover open={isFilterPopoverOpen} onOpenChange={setIsFilterPopoverOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="mt-4 sm:mt-0">
                <Search className="ms-2 h-4 w-4" />
                بحث وفلترة الطلبات {activeFilterCount > 0 && `(${activeFilterCount})`}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-96" align="end">
              <div className="grid gap-4">
                <div className="space-y-2">
                  <h4 className="font-medium leading-none">بحث وفلترة الطلبات</h4>
                  <p className="text-sm text-muted-foreground">
                    استخدم الحقول أدناه لتضييق نطاق البحث.
                  </p>
                </div>
                <div className="grid gap-3">
                  <div>
                    <Label htmlFor="nameSearchFilter">بحث بالاسم (المستلم أو الوسيط)</Label>
                    <Input id="nameSearchFilter" value={nameSearchInput} onChange={(e) => setNameSearchInput(e.target.value)} placeholder="ابحث بالاسم..." />
                  </div>
                  <div>
                    <Label htmlFor="phoneSearchFilter">بحث بالهاتف (المستلم أو الوسيط)</Label>
                    <Input id="phoneSearchFilter" type="tel" value={phoneSearchInput} onChange={(e) => setPhoneSearchInput(e.target.value)} placeholder="ابحث برقم الهاتف..." />
                  </div>
                  <div>
                    <Label htmlFor="orderIdSearchFilter">معرف الطلب</Label>
                    <Input id="orderIdSearchFilter" value={orderIdSearch} onChange={(e) => setOrderIdSearch(e.target.value)} placeholder="ابحث بجزء من المعرف..." />
                  </div>
                  {/* Date Filters Start */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="dateFromFilter">من تاريخ</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            id="dateFromFilter"
                            variant={"outline"}
                            className={`w-full justify-start text-left font-normal ${!dateFrom && "text-muted-foreground"}`}
                          >
                            <CalendarDays className="ml-2 h-4 w-4" />
                            {dateFrom ? format(dateFrom, "PPP") : <span>اختر تاريخ البدء</span>}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={dateFrom}
                            onSelect={setDateFrom}
                            initialFocus
                            dir="rtl"
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div>
                      <Label htmlFor="dateToFilter">إلى تاريخ</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            id="dateToFilter"
                            variant={"outline"}
                            className={`w-full justify-start text-left font-normal ${!dateTo && "text-muted-foreground"}`}
                          >
                            <CalendarDays className="ml-2 h-4 w-4" />
                            {dateTo ? format(dateTo, "PPP") : <span>اختر تاريخ الانتهاء</span>}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={dateTo}
                            onSelect={setDateTo}
                            initialFocus
                            dir="rtl"
                            disabled={{ before: dateFrom }} 
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>
                  {/* Date Filters End */}
                  <div>
                    <Label htmlFor="deliveryFilterSelectPop">حالة التوصيل</Label>
                    <Select dir="rtl" value={deliveryFilter} onValueChange={(value: FilterableOrderStatus) => setDeliveryFilter(value)}>
                        <SelectTrigger id="deliveryFilterSelectPop">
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
                  <div>
                    <Label htmlFor="divisionFilterSelectPop">حالة التقسيم</Label>
                    <Select dir="rtl" value={divisionFilter} onValueChange={(value: FilterableDivisionStatus) => setDivisionFilter(value)}>
                        <SelectTrigger id="divisionFilterSelectPop">
                            <SelectValue placeholder="اختر حالة التقسيم" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">{filterableDivisionStatusTextMap.all}</SelectItem>
                            <SelectItem value="divided">{filterableDivisionStatusTextMap.divided}</SelectItem>
                            <SelectItem value="not_divided">{filterableDivisionStatusTextMap.not_divided}</SelectItem>
                        </SelectContent>
                    </Select>
                  </div>
                  <Button onClick={() => clearAllFilters(true)} variant="ghost" className="w-full justify-start text-red-600 hover:text-red-700">
                    <XCircle className="ms-2 h-4 w-4" />
                    مسح كل الفلاتر
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
      </div>

      <SalesDashboardStats
        orders={orders}
        onStatCardClick={handleStatCardClick}
      />

      <div className="flex flex-col sm:flex-row justify-between items-center my-6">
        <h3 className="text-2xl font-bold text-card-foreground font-headline flex items-center">
          <Filter className="ms-2 h-5 w-5 text-primary"/>
          قائمة الطلبات
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="mr-2 align-middle text-xs px-2 py-0.5">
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
                <TableHead>المستلم النهائي</TableHead>
                <TableHead>جهة البيع / العميل الوسيط</TableHead>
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
                  <TableCell className="font-medium">{order.finalBuyerName}</TableCell>
                  <TableCell>{order.saleChannel === 'client' ? `عميل وسيط: ${order.recipientName || 'غير محدد'}` : 'زبون مباشر'}</TableCell>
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
            {orders.length === 0 ? 'لا توجد طلبات بعد.' : `لا توجد طلبات تطابق الفلاتر المطبقة.`}
          </p>
          {orders.length > 0 && activeFilterCount > 0 && <p className="text-sm">الفلاتر النشطة: {getActiveFilterDisplayNames()}</p>}
          <p>
            {orders.length === 0 ? 'قم بإنشاء طلبات جديدة من تبويب "المخزون" لعرضها هنا.' : 'جرّب تغيير الفلاتر أو إضافة طلبات جديدة.'}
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
        customers={customers}
      />
      <ConfirmDeleteDialog
        isOpen={isConfirmDeleteOrderDialogOpen}
        onClose={() => setIsConfirmDeleteOrderDialogOpen(false)}
        onConfirm={confirmDeleteOrder}
        title={`حذف الطلب: #${orderToDelete?.id.substring(0, 6) || ''}`}
        description="هل أنت متأكد أنك تريد حذف هذا الطلب؟ إذا كان الطلب قيد التوصيل أو تم توصيله ولم يكن راجعًا، سيتم إرجاع كميات المنتجات (غير المخصصة) إلى المخزون. لا يمكن التراجع عن هذا الإجراء."
        confirmButtonText="نعم، قم بالحذف"
      />
    </div>
  );
}
