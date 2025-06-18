
'use client';

import type React from 'react';
import { useState, useMemo } from 'react';
import type { Customer, CustomerFormData, CustomerPatchData } from '@/types';
import AddCustomerModal from './AddCustomerModal';
import EditCustomerModal from './EditCustomerModal';
import ConfirmDeleteDialog from '../shared/confirm-delete-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Plus, Users, Search, XCircle, Pencil, Trash2, FilePlus2, Eye } from 'lucide-react'; // Added Eye
import { Label } from '@/components/ui/label';

interface CustomersTabContentProps {
  customers: Customer[];
  onAddCustomer: (customerData: CustomerFormData) => void;
  onEditCustomer: (customerId: string, customerData: CustomerPatchData) => void;
  onDeleteCustomer: (customerId: string) => void;
  onAddTransaction: (customer: Customer) => void; 
  onViewCustomerDetails: (customer: Customer) => void; // New prop for viewing details
}

export default function CustomersTabContent({
  customers,
  onAddCustomer,
  onEditCustomer,
  onDeleteCustomer,
  onAddTransaction, 
  onViewCustomerDetails, // Destructure new prop
}: CustomersTabContentProps) {
  const [isAddCustomerModalOpen, setIsAddCustomerModalOpen] = useState(false);
  const [isEditCustomerModalOpen, setIsEditCustomerModalOpen] = useState(false);
  const [selectedCustomerForEdit, setSelectedCustomerForEdit] = useState<Customer | null>(null);
  const [isConfirmDeleteDialogOpen, setIsConfirmDeleteDialogOpen] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);

  // Filter states
  const [customerNameSearch, setCustomerNameSearch] = useState('');
  const [customerPhoneSearch, setCustomerPhoneSearch] = useState('');
  const [customerStatusFilter, setCustomerStatusFilter] = useState<string>('all'); // "all", "نشط", "غير نشط", "متوقع"
  const [isFilterPopoverOpen, setIsFilterPopoverOpen] = useState(false);

  const handleOpenEditModal = (customer: Customer) => {
    setSelectedCustomerForEdit(customer);
    setIsEditCustomerModalOpen(true);
  };

  const handleOpenDeleteDialog = (customer: Customer) => {
    setCustomerToDelete(customer);
    setIsConfirmDeleteDialogOpen(true);
  };

  const confirmDeleteCustomer = () => {
    if (customerToDelete) {
      onDeleteCustomer(customerToDelete.id);
    }
  };

  const clearAllFilters = (closePopover = true) => {
    setCustomerNameSearch('');
    setCustomerPhoneSearch('');
    setCustomerStatusFilter('all');
    if (closePopover) {
      setIsFilterPopoverOpen(false);
    }
  };

  const activeFilterCount = [
    customerNameSearch,
    customerPhoneSearch,
    customerStatusFilter !== 'all' ? customerStatusFilter : '',
  ].filter(Boolean).length;
  
  const getActiveFilterDisplayNames = () => {
    const names = [];
    if (customerNameSearch) names.push(`الاسم: ${customerNameSearch}`);
    if (customerPhoneSearch) names.push(`الهاتف: ${customerPhoneSearch}`);
    if (customerStatusFilter !== 'all') names.push(`الحالة: ${customerStatusFilter}`);
    return names.join('، ');
  };

  const displayedCustomers = useMemo(() => {
    return customers.filter(customer => {
      const nameMatch = customerNameSearch ? customer.name.toLowerCase().includes(customerNameSearch.toLowerCase()) : true;
      const phoneMatch = customerPhoneSearch ? (customer.phone || '').includes(customerPhoneSearch) : true;
      const statusMatch = customerStatusFilter === 'all' || customer.status === customerStatusFilter;
      return nameMatch && phoneMatch && statusMatch;
    });
  }, [customers, customerNameSearch, customerPhoneSearch, customerStatusFilter]);

  const getStatusBadgeVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
    if (status === 'نشط') return 'default'; 
    if (status === 'غير نشط') return 'destructive';
    return 'secondary'; 
  };
  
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
            <PopoverTrigger asChild>
              <Button variant="outline">
                <Search className="ms-2 h-4 w-4" />
                بحث وفلترة {activeFilterCount > 0 && `(${activeFilterCount})`}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80" align="end">
              <div className="grid gap-4">
                <div className="space-y-2">
                  <h4 className="font-medium leading-none">فلاتر العملاء</h4>
                  <p className="text-sm text-muted-foreground">
                    قم بتعيين الفلاتر لعرض عملاء محددين.
                  </p>
                </div>
                <div className="grid gap-2">
                  <div>
                    <Label htmlFor="custNameSearch">اسم العميل</Label>
                    <Input id="custNameSearch" value={customerNameSearch} onChange={(e) => setCustomerNameSearch(e.target.value)} placeholder="ابحث بالاسم..." />
                  </div>
                  <div>
                    <Label htmlFor="custPhoneSearch">رقم الهاتف</Label>
                    <Input id="custPhoneSearch" type="tel" value={customerPhoneSearch} onChange={(e) => setCustomerPhoneSearch(e.target.value)} placeholder="ابحث بالهاتف..." />
                  </div>
                  <div>
                    <Label htmlFor="custStatusFilter">حالة العميل</Label>
                    <select
                      id="custStatusFilter"
                      value={customerStatusFilter}
                      onChange={(e) => setCustomerStatusFilter(e.target.value)}
                      className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="all">الكل</option>
                      <option value="نشط">نشط</option>
                      <option value="غير نشط">غير نشط</option>
                      <option value="متوقع">متوقع</option>
                    </select>
                  </div>
                  <Button onClick={() => clearAllFilters(true)} variant="ghost" className="w-full justify-start text-red-600 hover:text-red-700">
                    <XCircle className="ms-2 h-4 w-4" />
                    مسح كل الفلاتر
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
          <Button onClick={() => setIsAddCustomerModalOpen(true)}>
            <Plus className="ms-2 h-4 w-4" />
            إضافة عميل جديد
          </Button>
        </div>
      </div>
       {activeFilterCount > 0 && (
         <div className="mb-4 text-sm text-muted-foreground">
           الفلاتر النشطة: {getActiveFilterDisplayNames()} ({displayedCustomers.length} نتيجة)
         </div>
       )}

      {displayedCustomers.length > 0 ? (
        <div className="overflow-x-auto rounded-lg shadow-md border border-border">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>الاسم</TableHead>
                <TableHead>الهاتف</TableHead>
                <TableHead>العنوان</TableHead>
                <TableHead>نوع التوصيل</TableHead>
                <TableHead>المنطقة</TableHead>
                <TableHead>الحالة</TableHead>
                <TableHead>آخر معاملة</TableHead>
                <TableHead className="text-center">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayedCustomers.map((customer) => (
                <TableRow key={customer.id} className="hover:bg-muted/50">
                  <TableCell className="font-medium">{customer.name}</TableCell>
                  <TableCell>{customer.phone}</TableCell>
                  <TableCell>{customer.address || '-'}</TableCell>
                  <TableCell>{customer.deliveryType || '-'}</TableCell>
                  <TableCell>{customer.region || '-'}</TableCell>
                  <TableCell>
                    <Badge variant={getStatusBadgeVariant(customer.status)} className={getStatusColorClass(customer.status)}>
                      {customer.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{customer.lastTransactionDate ? new Date(customer.lastTransactionDate).toLocaleDateString('ar-EG') : 'لا يوجد'}</TableCell>
                  <TableCell className="text-center whitespace-nowrap">
                     <Button variant="ghost" size="icon" onClick={() => onViewCustomerDetails(customer)} title="عرض تفاصيل العميل" className="mr-1">
                        <Eye className="h-5 w-5 text-purple-600" />
                     </Button>
                     <Button variant="ghost" size="icon" onClick={() => onAddTransaction(customer)} title="إضافة معاملة للعميل" className="mr-1">
                      <FilePlus2 className="h-5 w-5 text-green-600" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleOpenEditModal(customer)} title="تعديل العميل" className="mr-1">
                      <Pencil className="h-5 w-5 text-blue-600" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleOpenDeleteDialog(customer)} title="حذف العميل">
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
          <Users className="mx-auto h-16 w-16 mb-4" />
          <p className="text-xl">
            {customers.length === 0 ? 'لا يوجد عملاء مضافون بعد.' : 'لا يوجد عملاء يطابقون معايير البحث أو الفلترة الحالية.'}
          </p>
          <p>
            {customers.length === 0 ? 'ابدأ بإضافة عميل جديد لعرضه هنا.' : 'جرّب تعديل الفلاتر أو إضافة عملاء جدد.'}
          </p>
        </div>
      )}

      <AddCustomerModal
        isOpen={isAddCustomerModalOpen}
        onClose={() => setIsAddCustomerModalOpen(false)}
        onAddCustomer={onAddCustomer}
      />
      <EditCustomerModal
        isOpen={isEditCustomerModalOpen}
        onClose={() => setIsEditCustomerModalOpen(false)}
        customerToEdit={selectedCustomerForEdit}
        onEditCustomer={onEditCustomer}
      />
      <ConfirmDeleteDialog
        isOpen={isConfirmDeleteDialogOpen}
        onClose={() => setIsConfirmDeleteDialogOpen(false)}
        onConfirm={confirmDeleteCustomer}
        title={`حذف العميل: ${customerToDelete?.name || ''}`}
        description="هل أنت متأكد أنك تريد حذف هذا العميل؟ سيتم حذف جميع معاملاته المرتبطة به (إن وجدت). لا يمكن التراجع عن هذا الإجراء."
      />
    </div>
  );
}

