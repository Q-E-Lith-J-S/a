

'use client';

import type React from 'react';
import { useState, useMemo, useEffect, useCallback } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import type { Order, OrderStatus, OrderDivisionStatus, Item, OrderEditFormData, Customer, StoreMemberPermissions, UserRole } from '@/types';
import SalesDashboardStats from './sales-dashboard-stats';
import OrderDetailsModal from './order-details-modal';
import EditOrderModal from './edit-order-modal';
import ConfirmDeleteDialog from '../shared/confirm-delete-dialog';
import { Button } from "@/components/ui/button";
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Calendar } from "@/components/ui/calendar"; 
import { Info, FileSpreadsheet, DivideCircle, CheckCircle2, Search, XCircle, Trash2, Pencil, Filter, CalendarDays, ChevronsUpDown, Check, Settings, ArrowDownWideNarrow, TrendingUp, DollarSign } from 'lucide-react'; 
import { Label } from '@/components/ui/label';
import { format, startOfDay, endOfDay, parseISO } from 'date-fns'; 
import { cn } from '@/lib/utils';
import Fuse from 'fuse.js';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useToast } from '@/hooks/use-toast';

interface SalesTabContentProps {
  orders: Order[];
  inventoryItems: Item[];
  customers: Customer[];
  onUpdateOrderStatus: (orderId: string, newStatus: OrderStatus) => Promise<void>;
  onUpdateOrderDivisionStatus: (orderId: string, newDivisionStatus: OrderDivisionStatus) => Promise<void>;
  onDeleteOrder: (orderId: string) => void;
  onEditOrder: (orderId: string, formData: OrderEditFormData) => void;
  currentUserPermissions: StoreMemberPermissions | null;
  currentUserId: string | null;
  currentUserRole: UserRole | null;
}

const statusTextMap: Record<OrderStatus, string> = { pending: 'قيد التوصيل', delivered: 'واصل', returned: 'راجع' };
const divisionStatusTextMap: Record<OrderDivisionStatus, string> = { divided: 'تم التقسيم', not_divided: 'لم يتم التقسيم' };

const fuseOptions = {
    keys: ['finalBuyerName', 'finalBuyerPhone', 'recipientName', 'recipientPhone', 'id'],
    threshold: 0.4,
    includeScore: true,
};

const formatCurrency = (amount: number) => {
    return `${amount.toLocaleString()} د.ع`;
}

export default function SalesTabContent({
  orders, inventoryItems, customers, onUpdateOrderStatus, onUpdateOrderDivisionStatus, onDeleteOrder, onEditOrder,
  currentUserPermissions, currentUserId, currentUserRole
}: SalesTabContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedOrderForDetails, setSelectedOrderForDetails] = useState<Order | null>(null);
  const [isEditOrderModalOpen, setIsEditOrderModalOpen] = useState(false);
  const [selectedOrderForEdit, setSelectedOrderForEdit] = useState<Order | null>(null);
  const [isConfirmDeleteOrderDialogOpen, setIsConfirmDeleteOrderDialogOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
  const [isFilterPopoverOpen, setIsFilterPopoverOpen] = useState(false);
  const [selectedOrders, setSelectedOrders] = useState<Set<string>>(new Set());


  const nameOrPhoneSearch = searchParams.get('search') || '';
  const orderIdSearch = searchParams.get('orderId') || '';
  const itemIdSearch = searchParams.get('itemId') || '';
  const customerIdSearch = searchParams.get('customerId') || '';
  const deliveryStatus = searchParams.get('deliveryStatus') || 'all';
  const divisionStatus = searchParams.get('divisionStatus') || 'all';
  const fromDate = searchParams.get('from');
  const toDate = searchParams.get('to');
  
  useEffect(() => {
    setSelectedOrders(new Set());
  }, [searchParams]);

  const handleFilterChange = (key: string, value: string | null) => {
    const current = new URLSearchParams(Array.from(searchParams.entries()));
    if (!value || value === 'all') {
      current.delete(key);
    } else {
      current.set(key, value);
    }
    const search = current.toString();
    const query = search ? `?${search}` : "";
    router.push(`${pathname}${query}`);
  };
  
  const clearAllFilters = (closePopover = true) => {
    router.push(`${pathname}?tab=sales`);
    if (closePopover) setIsFilterPopoverOpen(false);
  };
  
  const activeFilterCount = [
    nameOrPhoneSearch, orderIdSearch, itemIdSearch, customerIdSearch,
    deliveryStatus !== 'all' ? deliveryStatus : '',
    divisionStatus !== 'all' ? divisionStatus : '',
    fromDate, toDate
  ].filter(Boolean).length;

  const displayedOrders = useMemo(() => {
    let filteredOrders = orders.filter(order => {
      const deliveryMatch = deliveryStatus === 'all' || order.deliveryStatus === deliveryStatus;
      const divisionMatch = divisionStatus === 'all' || (order.divisionStatus || 'not_divided') === divisionStatus;
      const orderDate = new Date(order.createdAt);
      const dateFromMatch = fromDate ? orderDate >= startOfDay(parseISO(fromDate)) : true; 
      const dateToMatch = toDate ? orderDate <= endOfDay(parseISO(toDate)) : true; 
      const itemIdMatch = itemIdSearch ? order.items.some(item => !item.isCustom && item.itemId === itemIdSearch) : true;
      const customerMatch = customerIdSearch ? order.selectedCustomerId === customerIdSearch : true;
      return deliveryMatch && divisionMatch && dateFromMatch && dateToMatch && itemIdMatch && customerMatch; 
    });

    const searchInput = [
        nameOrPhoneSearch.trim() && nameOrPhoneSearch.trim(),
        orderIdSearch.trim() && orderIdSearch.trim()
    ].filter(Boolean).join(" ");
    
    if(searchInput) {
        const fuse = new Fuse(filteredOrders, fuseOptions);
        return fuse.search(searchInput).map(result => result.item);
    }

    return filteredOrders;
  }, [orders, searchParams, deliveryStatus, divisionStatus, fromDate, toDate, itemIdSearch, customerIdSearch, nameOrPhoneSearch, orderIdSearch]);

  const ordersForStats = useMemo(() => {
    if (selectedOrders.size > 0) {
      return displayedOrders.filter(o => selectedOrders.has(o.id));
    }
    return displayedOrders;
  }, [selectedOrders, displayedOrders]);

  const summaryStats = useMemo(() => {
    return ordersForStats.reduce((acc, order) => {
      acc.totalSalePrice += order.totalSalePrice;
      acc.totalPurchaseCost += order.totalPurchaseCost;
      acc.totalProfit += order.totalProfit;
      if (order.isSecondarySale && typeof order.primaryClientSalePriceToSecondary === 'number') {
        acc.totalClientProfit += order.primaryClientSalePriceToSecondary - order.totalSalePrice;
      }
      return acc;
    }, { totalSalePrice: 0, totalPurchaseCost: 0, totalProfit: 0, totalClientProfit: 0 });
  }, [ordersForStats]);


  const handleOpenDetailsModal = (order: Order) => { setSelectedOrderForDetails(order); setIsDetailsModalOpen(true); };
  const handleOpenEditModal = (order: Order) => { 
    if (!currentUserPermissions?.canEditAllOrders) return;
    setSelectedOrderForEdit(order); setIsEditOrderModalOpen(true); 
  };
  const handleOpenDeleteOrderDialog = (order: Order) => {
    if (!currentUserPermissions?.canDeleteAllOrders) return;
    setOrderToDelete(order); setIsConfirmDeleteOrderDialogOpen(true); 
  };
  const confirmDeleteOrder = () => { if (orderToDelete) onDeleteOrder(orderToDelete.id); };

  const handleSelectOrder = (orderId: string, isSelected: boolean) => {
    setSelectedOrders(prev => {
        const newSet = new Set(prev);
        if (isSelected) {
            newSet.add(orderId);
        } else {
            newSet.delete(orderId);
        }
        return newSet;
    });
  };

  const handleSelectAll = (isChecked: boolean) => {
    if (isChecked) {
        setSelectedOrders(new Set(displayedOrders.map(o => o.id)));
    } else {
        setSelectedOrders(new Set());
    }
  };
  
  const handleBulkUpdate = useCallback(async (
    updateFunction: (orderId: string, value: any) => Promise<void>, 
    value: any, 
    type: string
  ) => {
    if (selectedOrders.size === 0) {
        toast({ title: "لم يتم تحديد طلبات", description: "يرجى تحديد طلب واحد على الأقل.", variant: "destructive" });
        return;
    };
    
    toast({
      title: "جاري التحديث...",
      description: `جاري تحديث ${selectedOrders.size} طلبات.`,
    });

    const updatePromises = Array.from(selectedOrders).map(orderId => updateFunction(orderId, value));
    
    try {
      await Promise.all(updatePromises);
      toast({
        title: "✅ نجاح",
        description: `تم تحديث ${type} للطلبات المحددة بنجاح.`,
      });
    } catch (error) {
      toast({
        title: "🔴 فشل",
        description: `حدث خطأ أثناء التحديث الجماعي: ${(error as Error).message}`,
        variant: "destructive",
      });
    } finally {
      setSelectedOrders(new Set());
    }
  }, [selectedOrders, toast, onUpdateOrderStatus, onUpdateOrderDivisionStatus]);


  const getStatusColor = (status: OrderStatus) => ({ pending: 'bg-yellow-500 hover:bg-yellow-600', delivered: 'bg-green-500 hover:bg-green-600', returned: 'bg-red-500 hover:bg-red-600' }[status] || 'bg-gray-500');
  const getDivisionStatusColor = (status?: OrderDivisionStatus) => ({ divided: 'bg-blue-500 hover:bg-blue-600', not_divided: 'bg-slate-500 hover:bg-slate-600' }[status || 'not_divided'] || 'bg-gray-500');

  return (
    <div className="space-y-4">
      <div className="sticky top-[64px] z-30 bg-background/95 backdrop-blur-sm -mx-4 sm:-mx-6 px-4 sm:px-6 py-4 border-b">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <h2 className="text-2xl font-bold">المبيعات والإحصائيات</h2>
            <div className="flex items-center gap-2">
            <Popover open={isFilterPopoverOpen} onOpenChange={setIsFilterPopoverOpen}>
                <PopoverTrigger asChild>
                    <Button variant="outline">
                        <Filter className="ms-2 h-4 w-4" /> بحث وفلترة {activeFilterCount > 0 && `(${activeFilterCount})`}
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80" align="end">
                    <div className="grid gap-4 max-h-[70vh] overflow-y-auto p-4">
                        <div className="space-y-2"><h4 className="font-medium">فلاتر الطلبات</h4><p className="text-sm text-muted-foreground">عين الفلاتر للبحث.</p></div>
                        <div className="grid gap-4">
                            <Input placeholder="بحث بالاسم أو الهاتف..." value={nameOrPhoneSearch} onChange={(e) => handleFilterChange('search', e.target.value)} />
                            <Input placeholder="بحث بمعرف الطلب..." value={orderIdSearch} onChange={(e) => handleFilterChange('orderId', e.target.value)} />
                            
                            <div>
                            <Label>فلترة حسب المنتج</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant="outline" role="combobox" className="w-full justify-between">
                                        {itemIdSearch
                                            ? inventoryItems.find((item) => item.id === itemIdSearch)?.name
                                            : "اختر منتجًا..."}
                                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                    <Command>
                                        <CommandInput placeholder="ابحث عن منتج..." />
                                        <CommandList>
                                            <CommandEmpty>لم يتم العثور على منتج.</CommandEmpty>
                                            <CommandGroup>
                                                {inventoryItems.map((item) => (
                                                    <CommandItem
                                                        key={item.id}
                                                        value={item.id}
                                                        onSelect={(currentValue) => {
                                                            handleFilterChange('itemId', currentValue === itemIdSearch ? null : currentValue)
                                                        }}
                                                    >
                                                        <Check className={cn("mr-2 h-4 w-4", itemIdSearch === item.id ? "opacity-100" : "opacity-0")}/>
                                                        {item.name}
                                                    </CommandItem>
                                                ))}
                                            </CommandGroup>
                                        </CommandList>
                                    </Command>
                                </PopoverContent>
                            </Popover>
                            </div>

                            <div>
                            <Label>فلترة حسب العميل</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant="outline" role="combobox" className="w-full justify-between">
                                        {customerIdSearch
                                            ? customers.find((customer) => customer.id === customerIdSearch)?.name
                                            : "اختر عميلاً..."}
                                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                    <Command>
                                        <CommandInput placeholder="ابحث عن عميل..." />
                                        <CommandList>
                                            <CommandEmpty>لم يتم العثور على عميل.</CommandEmpty>
                                            <CommandGroup>
                                                {customers.map((customer) => (
                                                    <CommandItem
                                                        key={customer.id}
                                                        value={customer.id}
                                                        onSelect={(currentValue) => {
                                                            handleFilterChange('customerId', currentValue === customerIdSearch ? null : currentValue)
                                                        }}
                                                    >
                                                        <Check className={cn("mr-2 h-4 w-4", customerIdSearch === customer.id ? "opacity-100" : "opacity-0")}/>
                                                        {customer.name}
                                                    </CommandItem>
                                                ))}
                                            </CommandGroup>
                                        </CommandList>
                                    </Command>
                                </PopoverContent>
                            </Popover>
                            </div>

                            <div>
                            <Label>حالة التوصيل</Label>
                            <Select value={deliveryStatus} onValueChange={(v) => handleFilterChange('deliveryStatus', v)}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">كل حالات التوصيل</SelectItem>
                                    <SelectItem value="pending">قيد التوصيل</SelectItem>
                                    <SelectItem value="delivered">واصل</SelectItem>
                                    <SelectItem value="returned">راجع</SelectItem>
                                </SelectContent>
                            </Select>
                            </div>
                            <div>
                            <Label>حالة التقسيم</Label>
                            <Select value={divisionStatus} onValueChange={(v) => handleFilterChange('divisionStatus', v)}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">كل حالات التقسيم</SelectItem>
                                    <SelectItem value="divided">تم التقسيم</SelectItem>
                                    <SelectItem value="not_divided">لم يتم التقسيم</SelectItem>
                                </SelectContent>
                            </Select>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                            <div>
                                <Label>من تاريخ</Label>
                                <Popover>
                                    <PopoverTrigger asChild><Button variant="outline" className="w-full justify-start text-left font-normal"><CalendarDays className="ms-2 h-4 w-4" />{fromDate ? format(parseISO(fromDate), 'dd/MM/yy') : "اختر"}</Button></PopoverTrigger>
                                    <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={fromDate ? parseISO(fromDate) : undefined} onSelect={(d) => handleFilterChange('from', d?.toISOString().split('T')[0] || null)} initialFocus /></PopoverContent>
                                </Popover>
                            </div>
                            <div>
                                <Label>إلى تاريخ</Label>
                                <Popover>
                                    <PopoverTrigger asChild><Button variant="outline" className="w-full justify-start text-left font-normal"><CalendarDays className="ms-2 h-4 w-4" />{toDate ? format(parseISO(toDate), 'dd/MM/yy') : "اختر"}</Button></PopoverTrigger>
                                    <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={toDate ? parseISO(toDate) : undefined} onSelect={(d) => handleFilterChange('to', d?.toISOString().split('T')[0] || null)} initialFocus /></PopoverContent>
                                </Popover>
                            </div>
                            </div>
                            <Button variant="ghost" onClick={() => clearAllFilters(true)} className="text-destructive w-full"><XCircle className="ms-2 h-4 w-4" /> مسح كل الفلاتر</Button>
                        </div>
                    </div>
                </PopoverContent>
            </Popover>
            </div>
        </div>
      </div>

      <SalesDashboardStats orders={ordersForStats} />
      
       {selectedOrders.size > 0 && currentUserPermissions?.canChangeOrderStatusForAll && (
         <div className="p-3 bg-accent/20 rounded-lg flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-sm font-semibold">{selectedOrders.size} طلبات محددة</p>
            <div className="flex gap-2">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline"><ArrowDownWideNarrow className="ms-2 h-4 w-4"/> تغيير حالة التوصيل</Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                        <DropdownMenuLabel>اختر الحالة الجديدة</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuRadioGroup onValueChange={(v) => handleBulkUpdate(onUpdateOrderStatus, v as OrderStatus, 'حالة التوصيل')}>
                            <DropdownMenuRadioItem value="pending">قيد التوصيل</DropdownMenuRadioItem>
                            <DropdownMenuRadioItem value="delivered">واصل</DropdownMenuRadioItem>
                            <DropdownMenuRadioItem value="returned">راجع</DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                </DropdownMenu>
                {currentUserPermissions.canEditAllOrders && (
                  <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                          <Button variant="outline"><Settings className="ms-2 h-4 w-4"/> تغيير حالة التقسيم</Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                          <DropdownMenuLabel>اختر حالة التقسيم</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuRadioGroup onValueChange={(v) => handleBulkUpdate(onUpdateOrderDivisionStatus, v as OrderDivisionStatus, 'حالة التقسيم')}>
                              <DropdownMenuRadioItem value="divided">تم التقسيم</DropdownMenuRadioItem>
                              <DropdownMenuRadioItem value="not_divided">لم يتم التقسيم</DropdownMenuRadioItem>
                          </DropdownMenuRadioGroup>
                      </DropdownMenuContent>
                  </DropdownMenu>
                )}
            </div>
        </div>
       )}

      <div className="flex flex-col sm:flex-row justify-between items-center my-6">
        <h3 className="text-2xl font-bold flex items-center"> <FileSpreadsheet className="ms-2 h-5 w-5 text-primary"/> قائمة الطلبات {activeFilterCount > 0 && `(${displayedOrders.length} نتيجة)`}</h3>
      </div>
      
       <div className="p-4 mb-4 border rounded-lg bg-muted/50">
        <h4 className="text-md font-semibold mb-2">{selectedOrders.size > 0 ? `إحصائيات الطلبات المحددة (${ordersForStats.length})` : `إحصائيات الطلبات المفلترة (${ordersForStats.length})`}</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div className="p-2 bg-background rounded-md text-center">
                <p className="text-xs text-muted-foreground">إجمالي البيع للمتجر</p>
                <p className="font-bold text-blue-600">{formatCurrency(summaryStats.totalSalePrice)}</p>
            </div>
             {currentUserRole !== 'client' && (
                <div className="p-2 bg-background rounded-md text-center">
                    <p className="text-xs text-muted-foreground">إجمالي الشراء للمتجر</p>
                    <p className="font-bold text-red-600">{formatCurrency(summaryStats.totalPurchaseCost)}</p>
                </div>
            )}
            {currentUserRole !== 'client' ? (
                <div className="p-2 bg-background rounded-md text-center">
                    <p className="text-xs text-muted-foreground">إجمالي ربح المتجر</p>
                    <p className="font-bold text-green-600">{formatCurrency(summaryStats.totalProfit)}</p>
                </div>
            ) : null}
             <div className="p-2 bg-background rounded-md text-center">
                <p className="text-xs text-muted-foreground">إجمالي ربح العميل</p>
                <p className="font-bold text-teal-600">{formatCurrency(summaryStats.totalClientProfit)}</p>
            </div>
        </div>
      </div>


      {displayedOrders.length > 0 ? (
        <div className="overflow-x-auto rounded-lg shadow-md border">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="p-2">
                  <Checkbox 
                    onCheckedChange={(checked) => handleSelectAll(Boolean(checked))}
                    checked={selectedOrders.size === displayedOrders.length && displayedOrders.length > 0}
                    aria-label="Select all"
                  />
                </TableHead>
                <TableHead>العميل/المستلم</TableHead>
                <TableHead>التفاصيل المالية</TableHead>
                <TableHead>التاريخ</TableHead>
                <TableHead>التوصيل</TableHead><TableHead>التقسيم</TableHead><TableHead className="text-center">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayedOrders.map((order) => {
                  const canModifyThisOrder = currentUserPermissions?.canEditAllOrders;
                  const canDeleteThisOrder = currentUserPermissions?.canDeleteAllOrders;
                  const canChangeThisOrderStatus = currentUserPermissions?.canChangeOrderStatusForAll;
                  const clientProfit = (order.isSecondarySale && typeof order.primaryClientSalePriceToSecondary === 'number')
                    ? order.primaryClientSalePriceToSecondary - order.totalSalePrice
                    : 0;
                  
                return (
                <TableRow key={order.id} className={cn("hover:bg-muted/50", selectedOrders.has(order.id) && "bg-accent/30")}>
                  <TableCell className="p-2">
                    <Checkbox
                        onCheckedChange={(checked) => handleSelectOrder(order.id, Boolean(checked))}
                        checked={selectedOrders.has(order.id)}
                        aria-label={`Select order ${order.id}`}
                     />
                  </TableCell>
                  <TableCell className="max-w-xs">
                    <div className="font-semibold">{order.finalBuyerName}</div>
                    <div className="text-xs text-muted-foreground">{order.recipientName ? `عبر: ${order.recipientName}` : 'زبون مباشر'}</div>
                    {order.isSecondarySale && <Badge variant="outline" className="mt-1 text-blue-600 border-blue-200">بيع ثانوي</Badge>}
                  </TableCell>
                  <TableCell className="text-xs">
                    {currentUserRole === 'client' ? (
                       <div className="space-y-1">
                          <div><span className="font-semibold">شراؤك من المتجر:</span> {formatCurrency(order.totalSalePrice)}</div>
                          {order.isSecondarySale && 
                            <>
                                <div><span className="font-semibold">بيعك للزبون:</span> {formatCurrency(order.primaryClientSalePriceToSecondary || 0)}</div>
                                <div className="text-green-600 font-semibold"><span>ربحك الصافي:</span> {formatCurrency(clientProfit)}</div>
                            </>
                          }
                       </div>
                    ) : (
                       <div className="space-y-1">
                          <div><span className="font-semibold">بيع المتجر:</span> {formatCurrency(order.totalSalePrice)}</div>
                          <div><span className="font-semibold">شراء المتجر:</span> {formatCurrency(order.totalPurchaseCost)}</div>
                          <div className="text-green-600 font-semibold"><span>ربح المتجر:</span> {formatCurrency(order.totalProfit)}</div>
                          {order.isSecondarySale && <div className="text-blue-600 font-semibold"><span>ربح العميل:</span> {formatCurrency(clientProfit)}</div>}
                       </div>
                    )}
                  </TableCell>
                  <TableCell className="text-xs">{new Date(order.createdAt).toLocaleString('ar-EG')}</TableCell>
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
        </div>
      )}
      <OrderDetailsModal order={selectedOrderForDetails} isOpen={isDetailsModalOpen} onClose={() => setIsDetailsModalOpen(false)} currentUserRole={currentUserRole} />
      <EditOrderModal order={selectedOrderForEdit} isOpen={isEditOrderModalOpen} onClose={() => setIsEditOrderModalOpen(false)} onEditOrder={onEditOrder} inventoryItems={inventoryItems} customers={customers} />
      <ConfirmDeleteDialog isOpen={isConfirmDeleteOrderDialogOpen} onClose={() => setIsConfirmDeleteOrderDialogOpen(false)} onConfirm={confirmDeleteOrder} title={`حذف الطلب: #${orderToDelete?.id.substring(0,6)||''}`} description="متأكد من حذف الطلب؟ سيتم إرجاع الكميات للمخزون إن أمكن." confirmButtonText="نعم، قم بالحذف" />
    </div>
  );
}
