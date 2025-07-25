
'use client';

import type React from 'react';
import { useState, useMemo } from 'react';
import type { Customer, CustomerFormData, CustomerPatchData, Store } from '@/types';
import AddCustomerModal from './AddCustomerModal';
import EditCustomerModal from './EditCustomerModal';
import ConfirmDeleteDialog from '../shared/confirm-delete-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Plus, Users, Search, XCircle, Pencil, Trash2, FilePlus2, Eye, CalendarDays } from 'lucide-react'; 
import { Label } from '@/components/ui/label';
import { Calendar } from "@/components/ui/calendar"; 
import { format, startOfDay, endOfDay } from 'date-fns';
import Fuse from 'fuse.js';

interface CustomersTabContentProps {
  customers: Customer[];
  activeStore: Store;
  onAddCustomer: (customerData: CustomerFormData) => void;
  onEditCustomer: (customerId: string, customerData: CustomerPatchData) => void;
  onDeleteCustomer: (customerId: string) => void;
  onAddTransaction: (customer: Customer) => void; 
  onViewCustomerDetails: (customer: Customer) => void;
  canAddCustomers: boolean;
  canEditCustomers: boolean;
  canDeleteCustomers: boolean;
}

const fuseOptions = {
    keys: ['name', 'phone'],
    threshold: 0.4,
    includeScore: true,
};

export default function CustomersTabContent({
  customers, activeStore, onAddCustomer, onEditCustomer, onDeleteCustomer, onAddTransaction, onViewCustomerDetails,
  canAddCustomers, canEditCustomers, canDeleteCustomers
}: CustomersTabContentProps) {
  const [isAddCustomerModalOpen, setIsAddCustomerModalOpen] = useState(false);
  const [isEditCustomerModalOpen, setIsEditCustomerModalOpen] = useState(false);
  const [selectedCustomerForEdit, setSelectedCustomerForEdit] = useState<Customer | null>(null);
  const [isConfirmDeleteDialogOpen, setIsConfirmDeleteDialogOpen] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);

  const [customerNameSearch, setCustomerNameSearch] = useState('');
  const [customerPhoneSearch, setCustomerPhoneSearch] = useState('');
  const [customerStatusFilter, setCustomerStatusFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined);
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined);
  const [isFilterPopoverOpen, setIsFilterPopoverOpen] = useState(false);

  const handleOpenEditModal = (customer: Customer) => {
    if (!canEditCustomers) return;
    setSelectedCustomerForEdit(customer);
    setIsEditCustomerModalOpen(true);
  };

  const handleOpenDeleteDialog = (customer: Customer) => {
    if (!canDeleteCustomers) return;
    setCustomerToDelete(customer);
    setIsConfirmDeleteDialogOpen(true);
  };

  const confirmDeleteCustomer = () => {
    if (customerToDelete) onDeleteCustomer(customerToDelete.id);
  };

  const clearAllFilters = (closePopover = true) => {
    setCustomerNameSearch(''); setCustomerPhoneSearch(''); setCustomerStatusFilter('all');
    setDateFrom(undefined); setDateTo(undefined);
    if (closePopover) setIsFilterPopoverOpen(false);
  };

  const activeFilterCount = [
    customerNameSearch, customerPhoneSearch, 
    customerStatusFilter !== 'all' ? customerStatusFilter : '',
    dateFrom, dateTo
  ].filter(Boolean).length;
  
  const getActiveFilterDisplayNames = () => {
    const names = [];
    if (customerNameSearch) names.push(`الاسم: ${customerNameSearch}`);
    if (customerPhoneSearch) names.push(`الهاتف: ${customerPhoneSearch}`);
    if (customerStatusFilter !== 'all') names.push(`الحالة: ${customerStatusFilter}`);
    if (dateFrom) names.push(`من: ${format(dateFrom, 'dd/MM/yy')}`);
    if (dateTo) names.push(`إلى: ${format(dateTo, 'dd/MM/yy')}`);
    return names.join('، ');
  };

  const displayedCustomers = useMemo(() => {
    let filteredCustomers = customers.filter(customer => {
      const statusMatch = customerStatusFilter === 'all' || customer.status === customerStatusFilter;
      const customerDate = new Date(customer.createdAt);
      const dateFromMatch = dateFrom ? customerDate >= startOfDay(dateFrom) : true;
      const dateToMatch = dateTo ? customerDate <= endOfDay(dateTo) : true;
      return statusMatch && dateFromMatch && dateToMatch;
    });

    const searchPattern = [
        customerNameSearch.trim() && { name: customerNameSearch.trim() },
        customerPhoneSearch.trim() && { phone: customerPhoneSearch.trim() }
    ].filter(Boolean);

    if (searchPattern.length > 0) {
        const fuse = new Fuse(filteredCustomers, fuseOptions);
        // Using an OR search if both name and phone are provided
        return fuse.search({ $or: searchPattern as any }).map(result => result.item);
    }

    return filteredCustomers;
  }, [customers, customerNameSearch, customerPhoneSearch, customerStatusFilter, dateFrom, dateTo]);

  const getStatusColorClass = (status: string) => {
    if (status === 'نشط') return 'bg-green-100 text-green-800';
    if (status === 'غير نشط') return 'bg-red-100 text-red-800';
    if (status === 'متوقع') return 'bg-yellow-100 text-yellow-800';
    return 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="p-1 md:p-6 bg-card rounded-xl shadow-lg">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 border-b pb-4">
        <h2 className="text-3xl font-bold text-card-foreground font-headline">إدارة العملاء</h2>
        <div className="flex items-center gap-2 mt-4 sm:mt-0">
          <Popover open={isFilterPopoverOpen} onOpenChange={setIsFilterPopoverOpen}>
            <PopoverTrigger asChild><Button variant="outline"><Search className="ms-2 h-4 w-4" />بحث وفلترة{activeFilterCount > 0 && `(${activeFilterCount})`}</Button></PopoverTrigger>
            <PopoverContent className="w-80" align="end">
              <div className="grid gap-4">
                <div className="space-y-2"><h4 className="font-medium">فلاتر العملاء</h4><p className="text-sm text-muted-foreground">عين الفلاتر.</p></div>
                <div className="grid gap-2">
                  <div><Label htmlFor="custNameSearchFltr">اسم العميل</Label><Input id="custNameSearchFltr" value={customerNameSearch} onChange={(e) => setCustomerNameSearch(e.target.value)} /></div>
                  <div><Label htmlFor="custPhoneSearchFltr">رقم الهاتف</Label><Input id="custPhoneSearchFltr" type="tel" value={customerPhoneSearch} onChange={(e) => setCustomerPhoneSearch(e.target.value)} /></div>
                  <div><Label htmlFor="custStatusFilterFltr">حالة العميل</Label>
                    <select id="custStatusFilterFltr" value={customerStatusFilter} onChange={(e) => setCustomerStatusFilter(e.target.value)} className="w-full h-10 rounded-md border p-2 bg-background">
                      <option value="all">الكل</option><option value="نشط">نشط</option><option value="غير نشط">غير نشط</option><option value="متوقع">متوقع</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><Label htmlFor="dateFromFilterCust">من تاريخ</Label><Popover><PopoverTrigger asChild><Button id="dateFromFilterCust" variant={"outline"} className={`w-full ${!dateFrom && "text-muted-foreground"}`}><CalendarDays className="ml-2 h-4 w-4" />{dateFrom ? format(dateFrom, "dd/MM/yy") : "اختر تاريخ"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} initialFocus dir="rtl"/></PopoverContent></Popover></div>
                    <div><Label htmlFor="dateToFilterCust">إلى تاريخ</Label><Popover><PopoverTrigger asChild><Button id="dateToFilterCust" variant={"outline"} className={`w-full ${!dateTo && "text-muted-foreground"}`}><CalendarDays className="ml-2 h-4 w-4" />{dateTo ? format(dateTo, "dd/MM/yy") : "اختر تاريخ"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={dateTo} onSelect={setDateTo} initialFocus dir="rtl" disabled={{ before: dateFrom }}/></PopoverContent></Popover></div>
                  </div>
                  <Button onClick={() => clearAllFilters(true)} variant="ghost" className="text-red-600 hover:text-red-700"><XCircle className="ms-2 h-4 w-4" /> مسح الفلاتر</Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
          {canAddCustomers && (
            <Button onClick={() => setIsAddCustomerModalOpen(true)}> <Plus className="ms-2 h-4 w-4" /> إضافة عميل </Button>
          )}
        </div>
      </div>
       {activeFilterCount > 0 && <div className="mb-4 text-sm text-muted-foreground">الفلاتر النشطة: {getActiveFilterDisplayNames()} ({displayedCustomers.length} نتيجة)</div>}
      {displayedCustomers.length > 0 ? (
        <div className="overflow-x-auto rounded-lg shadow-md border">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>الاسم</TableHead><TableHead>الهاتف</TableHead><TableHead>العنوان</TableHead>
                <TableHead>الحالة</TableHead><TableHead>تاريخ الإنشاء</TableHead><TableHead>آخر معاملة</TableHead>
                <TableHead className="text-center">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayedCustomers.map((customer) => (
                <TableRow key={customer.id} className="hover:bg-muted/50">
                  <TableCell>{customer.name} {customer.linkedUserId && <Badge variant="outline" className="text-xs mr-1">مستخدم</Badge>}</TableCell>
                  <TableCell>{customer.phone}</TableCell><TableCell>{customer.address || '-'}</TableCell>
                  <TableCell><Badge variant="outline" className={getStatusColorClass(customer.status)}>{customer.status}</Badge></TableCell>
                  <TableCell>{new Date(customer.createdAt).toLocaleDateString('ar-EG')}</TableCell>
                  <TableCell>{customer.lastTransactionDate ? new Date(customer.lastTransactionDate).toLocaleDateString('ar-EG') : '-'}</TableCell>
                  <TableCell className="text-center whitespace-nowrap">
                     <Button variant="ghost" size="icon" onClick={() => onViewCustomerDetails(customer)} title="عرض التفاصيل"><Eye className="h-5 w-5 text-purple-600" /></Button>
                     {canAddCustomers && <Button variant="ghost" size="icon" onClick={() => onAddTransaction(customer)} title="إضافة معاملة"><FilePlus2 className="h-5 w-5 text-green-600" /></Button>}
                     {canEditCustomers && <Button variant="ghost" size="icon" onClick={() => handleOpenEditModal(customer)} title="تعديل"><Pencil className="h-5 w-5 text-blue-600" /></Button>}
                     {canDeleteCustomers && (!customer.linkedUserId || customer.linkedUserId !== activeStore?.ownerId) && <Button variant="ghost" size="icon" onClick={() => handleOpenDeleteDialog(customer)} title="حذف"><Trash2 className="h-5 w-5 text-destructive" /></Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          <Users className="mx-auto h-16 w-16 mb-4" />
          <p className="text-xl">{customers.length === 0 ? 'لا يوجد عملاء.' : 'لا عملاء يطابقون الفلترة.'}</p>
        </div>
      )}
      {canAddCustomers && <AddCustomerModal isOpen={isAddCustomerModalOpen} onClose={() => setIsAddCustomerModalOpen(false)} onAddCustomer={onAddCustomer} />}
      {canEditCustomers && <EditCustomerModal isOpen={isEditCustomerModalOpen} onClose={() => setIsEditCustomerModalOpen(false)} customerToEdit={selectedCustomerForEdit} onEditCustomer={onEditCustomer} />}
      {canDeleteCustomers && <ConfirmDeleteDialog isOpen={isConfirmDeleteDialogOpen} onClose={() => setIsConfirmDeleteDialogOpen(false)} onConfirm={confirmDeleteCustomer} title={`حذف: ${customerToDelete?.name || ''}`} description="متأكد من حذف العميل ومعاملاته؟" />}
    </div>
  );
}
