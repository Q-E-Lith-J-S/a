
'use client';

import type React from 'react';
import { useState, useMemo } from 'react';
import type { Order, OrderStatus, OrderDivisionStatus, SalesFilterType, FilterableOrderStatus, FilterableDivisionStatus, Item, OrderEditFormData, Customer, StoreMemberPermissions } from '@/types';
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
import { Calendar } from "@/components/ui/calendar"; 
import { Info, FileSpreadsheet, DivideCircle, CheckCircle2, Search, XCircle, Trash2, Pencil, Filter, CalendarDays } from 'lucide-react'; 
import { Label } from '@/components/ui/label';
import { format, startOfDay, endOfDay } from 'date-fns'; 

interface SalesTabContentProps {
  orders: Order[];
  inventoryItems: Item[];
  customers: Customer[];
  onUpdateOrderStatus: (orderId: string, newStatus: OrderStatus) => void;
  onUpdateOrderDivisionStatus: (orderId: string, newDivisionStatus: OrderDivisionStatus) => void;
  onDeleteOrder: (orderId: string) => void;
  onEditOrder: (orderId: string, formData: OrderEditFormData) => void;
  currentUserPermissions: StoreMemberPermissions | null; // Added
  currentUserId: string | null; // Added
}

const statusTextMap: Record<OrderStatus, string> = { pending: 'قيد التوصيل', delivered: 'واصل', returned: 'راجع' };
const filterableStatusTextMap: Record<FilterableOrderStatus, string> = { all: 'الكل', pending: 'قيد التوصيل', delivered: 'واصل', returned: 'راجع' };
const divisionStatusTextMap: Record<OrderDivisionStatus, string> = { divided: 'تم التقسيم', not_divided: 'لم يتم التقسيم' };
const filterableDivisionStatusTextMap: Record<FilterableDivisionStatus, string> = { all: 'الكل', divided: 'تم التقسيم', not_divided: 'لم يتم التقسيم' };

export default function SalesTabContent({
  orders, inventoryItems, customers, onUpdateOrderStatus, onUpdateOrderDivisionStatus, onDeleteOrder, onEditOrder,
  currentUserPermissions, currentUserId // Destructure new props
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
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined); 
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined); 
  const [isFilterPopoverOpen, setIsFilterPopoverOpen] = useState(false);

  const [isConfirmDeleteOrderDialogOpen, setIsConfirmDeleteOrderDialogOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);

  const handleOpenDetailsModal = (order: Order) => { setSelectedOrderForDetails(order); setIsDetailsModalOpen(true); };
  const handleOpenEditModal = (order: Order) => { 
    if (!currentUserPermissions) return;
    const canEdit = currentUserPermissions.canEditAllOrders || (order.orderPlacerUserId === currentUserId);
    if (!canEdit) return; // Optionally show a toast message
    setSelectedOrderForEdit(order); setIsEditOrderModalOpen(true); 
  };
  const handleOpenDeleteOrderDialog = (order: Order) => {
    if (!currentUserPermissions) return;
    const canDelete = currentUserPermissions.canDeleteAllOrders || (order.orderPlacerUserId === currentUserId);
    if (!canDelete) return; // Optionally show a toast message
    setOrderToDelete(order); setIsConfirmDeleteOrderDialogOpen(true); 
  };
  const confirmDeleteOrder = () => { if (orderToDelete) onDeleteOrder(orderToDelete.id); };
  const handleStatCardClick = (filterValue: SalesFilterType, category: 'deliveryStatus' | 'divisionStatus' | 'all') => {
    clearAllFilters(false); 
    if (category === 'deliveryStatus') setDeliveryFilter(filterValue as FilterableOrderStatus);
    else if (category === 'divisionStatus') setDivisionFilter(filterValue as FilterableDivisionStatus);
  };
  const clearAllFilters = (closePopover = true) => {
    setNameSearchInput(''); setPhoneSearchInput(''); setOrderIdSearch('');
    setDeliveryFilter('all'); setDivisionFilter('all');
    setDateFrom(undefined); setDateTo(undefined); 
    if (closePopover) setIsFilterPopoverOpen(false);
  };

  const activeFilterCount = [
    nameSearchInput, phoneSearchInput, orderIdSearch,
    deliveryFilter !== 'all' ? deliveryFilter : '',
    divisionFilter !== 'all' ? divisionFilter : '',
    dateFrom ? 'dateFrom' : '', dateTo ? 'dateTo' : '',
  ].filter(Boolean).length;

  const getActiveFilterDisplayNames = () => {
    const names = [];
    if (nameSearchInput) names.push(`بحث بالاسم: ${nameSearchInput}`);
    if (phoneSearchInput) names.push(`بحث بالهاتف: ${phoneSearchInput}`);
    if (orderIdSearch) names.push(`معرف الطلب: ${orderIdSearch}`);
    if (deliveryFilter !== 'all') names.push(`التوصيل: ${filterableStatusTextMap[deliveryFilter]}`);
    if (divisionFilter !== 'all') names.push(`التقسيم: ${filterableDivisionStatusTextMap[divisionFilter]}`);
    if (dateFrom) names.push(`من: ${format(dateFrom, 'dd/MM/yy')}`); 
    if (dateTo) names.push(`إلى: ${format(dateTo, 'dd/MM/yy')}`); 
    return names.join('، ');
  };

  const displayedOrders = useMemo(() => {
    return orders.filter(order => {
      const nameSearchLower = nameSearchInput.toLowerCase();
      const nameMatches = nameSearchInput ? (order.finalBuyerName?.toLowerCase().includes(nameSearchLower)) || (order.saleChannel === 'client' && order.recipientName?.toLowerCase().includes(nameSearchLower)) : true;
      const phoneMatches = phoneSearchInput ? (order.finalBuyerPhone?.includes(phoneSearchInput)) || (order.saleChannel === 'client' && order.recipientPhone?.includes(phoneSearchInput)) : true;
      const orderIdMatch = orderIdSearch ? order.id.toLowerCase().includes(orderIdSearch.toLowerCase()) : true;
      const deliveryMatch = deliveryFilter === 'all' || order.deliveryStatus === deliveryFilter;
      const divisionMatch = divisionFilter === 'all' || (order.divisionStatus || 'not_divided') === divisionFilter;
      const orderDate = new Date(order.createdAt);
      const dateFromMatch = dateFrom ? orderDate >= startOfDay(dateFrom) : true; 
      const dateToMatch = dateTo ? orderDate <= endOfDay(dateTo) : true; 
      return nameMatches && phoneMatches && orderIdMatch && deliveryMatch && divisionMatch && dateFromMatch && dateToMatch; 
    });
  }, [orders, nameSearchInput, phoneSearchInput, orderIdSearch, deliveryFilter, divisionFilter, dateFrom, dateTo]); 

  const getStatusColor = (status: OrderStatus) => ({ pending: 'bg-yellow-500 hover:bg-yellow-600', delivered: 'bg-green-500 hover:bg-green-600', returned: 'bg-red-500 hover:bg-red-600' }[status] || 'bg-gray-500');
  const getDivisionStatusColor = (status?: OrderDivisionStatus) => ({ divided: 'bg-blue-500 hover:bg-blue-600', not_divided: 'bg-slate-500 hover:bg-slate-600' }[status || 'not_divided'] || 'bg-gray-500');

  return (
    <div className="p-1 md:p-6 bg-card rounded-xl shadow-lg">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 border-b pb-4">
        <h2 className="text-3xl font-bold">المبيعات والإحصائيات</h2>
        <Popover open={isFilterPopoverOpen} onOpenChange={setIsFilterPopoverOpen}>
            <PopoverTrigger asChild> <Button variant="outline" className="mt-4 sm:mt-0"> <Search className="ms-2 h-4 w-4" /> بحث وفلترة {activeFilterCount > 0 && `(${activeFilterCount})`} </Button> </PopoverTrigger>
            <PopoverContent className="w-96" align="end">
              <div className="grid gap-4">
                <div className="space-y-2"><h4 className="font-medium">بحث وفلترة الطلبات</h4><p className="text-sm text-muted-foreground">استخدم الحقول أدناه.</p></div>
                <div className="grid gap-3">
                  <div><Label htmlFor="nameSearchFilterSales">بحث بالاسم</Label><Input id="nameSearchFilterSales" value={nameSearchInput} onChange={(e) => setNameSearchInput(e.target.value)} /></div>
                  <div><Label htmlFor="phoneSearchFilterSales">بحث بالهاتف</Label><Input id="phoneSearchFilterSales" type="tel" value={phoneSearchInput} onChange={(e) => setPhoneSearchInput(e.target.value)} /></div>
                  <div><Label htmlFor="orderIdSearchFilterSales">معرف الطلب</Label><Input id="orderIdSearchFilterSales" value={orderIdSearch} onChange={(e) => setOrderIdSearch(e.target.value)} /></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div> <Label htmlFor="dateFromFilterSales">من تاريخ</Label> <Popover><PopoverTrigger asChild><Button id="dateFromFilterSales" variant={"outline"} className={`w-full ${!dateFrom && "text-muted-foreground"}`}> <CalendarDays className="ml-2 h-4 w-4" /> {dateFrom ? format(dateFrom, "PPP") : "اختر تاريخ"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} initialFocus dir="rtl"/></PopoverContent></Popover> </div>
                    <div> <Label htmlFor="dateToFilterSales">إلى تاريخ</Label> <Popover><PopoverTrigger asChild><Button id="dateToFilterSales" variant={"outline"} className={`w-full ${!dateTo && "text-muted-foreground"}`}> <CalendarDays className="ml-2 h-4 w-4" /> {dateTo ? format(dateTo, "PPP") : "اختر تاريخ"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={dateTo} onSelect={setDateTo} initialFocus dir="rtl" disabled={{ before: dateFrom }}/></PopoverContent></Popover> </div>
                  </div>
                  <div><Label htmlFor="deliveryFilterSelectPopSales">حالة التوصيل</Label> <Select dir="rtl" value={deliveryFilter} onValueChange={(v: FilterableOrderStatus) => setDeliveryFilter(v)}><SelectTrigger id="deliveryFilterSelectPopSales"><SelectValue/></SelectTrigger><SelectContent>{Object.entries(filterableStatusTextMap).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent></Select></div>
                  <div><Label htmlFor="divisionFilterSelectPopSales">حالة التقسيم</Label> <Select dir="rtl" value={divisionFilter} onValueChange={(v: FilterableDivisionStatus) => setDivisionFilter(v)}><SelectTrigger id="divisionFilterSelectPopSales"><SelectValue/></SelectTrigger><SelectContent>{Object.entries(filterableDivisionStatusTextMap).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent></Select></div>
                  <Button onClick={() => clearAllFilters(true)} variant="ghost" className="text-red-600 hover:text-red-700"><XCircle className="ms-2 h-4 w-4" /> مسح الفلاتر</Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
      </div>
      <SalesDashboardStats orders={orders} onStatCardClick={handleStatCardClick} />
      <div className="flex flex-col sm:flex-row justify-between items-center my-6">
        <h3 className="text-2xl font-bold flex items-center"> <Filter className="ms-2 h-5 w-5 text-primary"/> قائمة الطلبات {activeFilterCount > 0 && <Badge variant="secondary" className="mr-2 text-xs"> {getActiveFilterDisplayNames()} ({displayedOrders.length}) </Badge>}</h3>
      </div>
      {displayedOrders.length > 0 ? (
        <div className="overflow-x-auto rounded-lg shadow-md border">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>المستلم النهائي</TableHead><TableHead>جهة البيع / الوسيط</TableHead>
                <TableHead>الإجمالي</TableHead><TableHead>الربح</TableHead><TableHead>التاريخ</TableHead>
                <TableHead>التوصيل</TableHead><TableHead>التقسيم</TableHead><TableHead className="text-center">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayedOrders.map((order) => {
                  const canModifyThisOrder = currentUserPermissions && (currentUserPermissions.canEditAllOrders || order.orderPlacerUserId === currentUserId);
                  const canDeleteThisOrder = currentUserPermissions && (currentUserPermissions.canDeleteAllOrders || order.orderPlacerUserId === currentUserId);
                  const canChangeThisOrderStatus = currentUserPermissions && (currentUserPermissions.canChangeOrderStatusForAll || order.orderPlacerUserId === currentUserId);
                return (
                <TableRow key={order.id} className="hover:bg-muted/50">
                  <TableCell>{order.finalBuyerName}</TableCell>
                  <TableCell>{order.saleChannel === 'client' ? `وسيط: ${order.recipientName || '-'}` : 'زبون مباشر'}</TableCell>
                  <TableCell>{order.totalSalePrice.toLocaleString()} د.ع</TableCell>
                  <TableCell className={`font-semibold ${order.totalProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>{order.totalProfit.toLocaleString()} د.ع</TableCell>
                  <TableCell>{new Date(order.createdAt).toLocaleString('ar-EG')}</TableCell>
                  <TableCell>
                    <Select dir="rtl" value={order.deliveryStatus} onValueChange={(s: OrderStatus) => onUpdateOrderStatus(order.id, s)} disabled={!canChangeThisOrderStatus}>
                        <SelectTrigger className={`w-[130px] text-xs text-white ${getStatusColor(order.deliveryStatus)}` }><SelectValue/></SelectTrigger>
                        <SelectContent>{Object.entries(statusTextMap).map(([k,v])=><SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select dir="rtl" value={order.divisionStatus || 'not_divided'} onValueChange={(s:OrderDivisionStatus)=>onUpdateOrderDivisionStatus(order.id,s)} disabled={!canModifyThisOrder}>
                        <SelectTrigger className={`w-[140px] text-xs text-white ${getDivisionStatusColor(order.divisionStatus)}`}><SelectValue/></SelectTrigger>
                        <SelectContent>{Object.entries(divisionStatusTextMap).map(([k,v])=><SelectItem key={k} value={k}><div className="flex items-center">{k === 'divided' ? <CheckCircle2/> : <DivideCircle/>} {v}</div></SelectItem>)}</SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-center whitespace-nowrap">
                    <Button variant="ghost" size="icon" onClick={() => handleOpenDetailsModal(order)} title="التفاصيل"><Info className="h-5 w-5 text-primary" /></Button>
                    {canModifyThisOrder && <Button variant="ghost" size="icon" onClick={() => handleOpenEditModal(order)} title="تعديل"><Pencil className="h-5 w-5 text-blue-600" /></Button>}
                    {canDeleteThisOrder && <Button variant="ghost" size="icon" onClick={() => handleOpenDeleteOrderDialog(order)} title="حذف"><Trash2 className="h-5 w-5 text-destructive" /></Button>}
                  </TableCell>
                </TableRow>
              )})}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          <FileSpreadsheet className="mx-auto h-16 w-16 mb-4" />
          <p className="text-xl">{orders.length === 0 ? 'لا توجد طلبات.' : `لا طلبات تطابق الفلاتر.`}</p>
          {orders.length > 0 && activeFilterCount > 0 && <p className="text-sm">الفلاتر: {getActiveFilterDisplayNames()}</p>}
        </div>
      )}
      <OrderDetailsModal order={selectedOrderForDetails} isOpen={isDetailsModalOpen} onClose={() => setIsDetailsModalOpen(false)} />
      <EditOrderModal order={selectedOrderForEdit} isOpen={isEditOrderModalOpen} onClose={() => setIsEditOrderModalOpen(false)} onEditOrder={onEditOrder} inventoryItems={inventoryItems} customers={customers} />
      <ConfirmDeleteDialog isOpen={isConfirmDeleteOrderDialogOpen} onClose={() => setIsConfirmDeleteOrderDialogOpen(false)} onConfirm={confirmDeleteOrder} title={`حذف الطلب: #${orderToDelete?.id.substring(0,6)||''}`} description="متأكد من حذف الطلب؟ سيتم إرجاع الكميات للمخزون إن أمكن." confirmButtonText="نعم، قم بالحذف" />
    </div>
  );
}
