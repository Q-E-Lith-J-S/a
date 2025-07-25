
'use client';

import type React from 'react';
import { useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { Item, Order, Customer, OrderStatus, OrderDivisionStatus, UserRole } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  Package, Users, ShoppingCart, DollarSign, TrendingUp, AlertTriangle,
  Truck, PackageCheck, PackageX, Divide, CircleSlash, CalendarClock, UserCheck, UserX, UserRoundSearch
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface OverviewTabContentProps {
  items: Item[];
  orders: Order[];
  customers: Customer[];
  currentUserRole: UserRole | null;
}

const formatCurrencyForStat = (amount: number | undefined) => {
  if (typeof amount !== 'number' || isNaN(amount)) return '0 د.ع';
  return `${amount.toLocaleString()} د.ع`;
};

const LOW_STOCK_THRESHOLD = 5; 

interface SalesStats {
  count: number;
  totalSalePrice: number;
  totalProfit: number;
}

const calculateOrderStats = (
  ordersToCalc: Order[],
  filterDeliveryStatus?: OrderStatus, 
  filterDivisionStatus?: OrderDivisionStatus
): SalesStats => {
  let filtered = ordersToCalc;
  if (filterDeliveryStatus) {
    filtered = filtered.filter(o => o.deliveryStatus === filterDeliveryStatus);
  }
  if (filterDivisionStatus) {
    filtered = filtered.filter(o => (o.divisionStatus || 'not_divided') === filterDivisionStatus);
  }
  return filtered.reduce((acc, order) => {
    acc.count += 1;
    acc.totalSalePrice += order.totalSalePrice;
    acc.totalProfit += order.totalProfit;
    return acc;
  }, { count: 0, totalSalePrice: 0, totalProfit: 0 });
};


export default function OverviewTabContent({ items, orders, customers, currentUserRole }: OverviewTabContentProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const totalItemsCount = useMemo(() => items.length, [items]);
  const totalCustomersCount = useMemo(() => customers.length, [customers]);

  const lowStockItemsCount = useMemo(() => {
    return items.filter(item => item.quantityInStock > 0 && item.quantityInStock < LOW_STOCK_THRESHOLD).length;
  }, [items]);

  const outOfStockItemsCount = useMemo(() => {
    return items.filter(item => item.quantityInStock <= 0).length;
  }, [items]);

  // Overall Sales Stats
  const overallSalesStats = useMemo(() => calculateOrderStats(orders), [orders]);

  // Detailed Sales Stats
  const pendingOrdersStats = useMemo(() => calculateOrderStats(orders, 'pending'), [orders]);
  const deliveredOrdersStats = useMemo(() => calculateOrderStats(orders, 'delivered'), [orders]);
  const returnedOrdersStats = useMemo(() => calculateOrderStats(orders, 'returned'), [orders]);
  const dividedOrdersStats = useMemo(() => calculateOrderStats(orders, undefined, 'divided'), [orders]);
  const notDividedOrdersStats = useMemo(() => calculateOrderStats(orders, undefined, 'not_divided'), [orders]);

  // Customer Stats
  const activeCustomersCount = useMemo(() => customers.filter(c => c.status === 'نشط').length, [customers]);
  const inactiveCustomersCount = useMemo(() => customers.filter(c => c.status === 'غير نشط').length, [customers]);
  const prospectiveCustomersCount = useMemo(() => customers.filter(c => c.status === 'متوقع').length, [customers]);
  
  // Last 30 Days Stats
  const salesLast30DaysStats = useMemo(() => {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentOrders = orders.filter(order => new Date(order.createdAt) >= thirtyDaysAgo);
    return calculateOrderStats(recentOrders);
  }, [orders]);
  
  const handleStatCardClick = (baseTab: string, params: Record<string, string>) => {
    const currentParams = new URLSearchParams(); // Start fresh to avoid carrying over old params
    currentParams.set('tab', baseTab);
    for (const key in params) {
        currentParams.set(key, params[key]);
    }
    router.push(`/?${currentParams.toString()}`);
  }


  const StatCard: React.FC<{
    title: string;
    value: string | number;
    subValue1?: string;
    subValue2?: string;
    icon?: React.ReactNode;
    className?: string;
    description?: string;
    valueClassName?: string;
    onClick?: () => void;
  }> = ({ title, value, subValue1, subValue2, icon, className, description, valueClassName, onClick }) => (
    <Card 
      className={cn("shadow-md text-card-foreground", onClick && "cursor-pointer transition-transform hover:scale-[1.02] hover:shadow-lg", className)}
      onClick={onClick}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className={cn("text-2xl font-bold", valueClassName)}>{value}</div>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
        {subValue1 && <p className="text-xs text-muted-foreground/80 mt-1">{subValue1}</p>}
        {subValue2 && <p className="text-xs text-muted-foreground/70">{subValue2}</p>}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-xl font-semibold text-primary mb-3">ملخصات رئيسية</h3>
        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="إجمالي العناصر المعرّفة" value={totalItemsCount.toLocaleString()} icon={<Package className="h-4 w-4 text-muted-foreground" />} onClick={() => handleStatCardClick('items', {})} />
          <StatCard title="إجمالي العملاء المسجلين" value={totalCustomersCount.toLocaleString()} icon={<Users className="h-4 w-4 text-muted-foreground" />} onClick={() => handleStatCardClick('customers', {})} />
          <StatCard title="عناصر منخفضة المخزون" value={lowStockItemsCount.toLocaleString()} description={`أقل من ${LOW_STOCK_THRESHOLD} قطع`} icon={<AlertTriangle className="h-4 w-4 text-orange-500" />} valueClassName={lowStockItemsCount > 0 ? "text-orange-600" : ""} onClick={() => handleStatCardClick('inventory', { minQty: '1', maxQty: `${LOW_STOCK_THRESHOLD - 1}` })} />
          <StatCard title="عناصر نفذت كميتها" value={outOfStockItemsCount.toLocaleString()} icon={<PackageX className="h-4 w-4 text-red-500" />} valueClassName={outOfStockItemsCount > 0 ? "text-red-600" : ""} onClick={() => handleStatCardClick('inventory', { maxQty: '0' })} />
        </div>
      </div>

      <div>
        <h3 className="text-xl font-semibold text-primary mb-3">ملخص المبيعات الكلي</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard title="إجمالي عدد الطلبات" value={overallSalesStats.count.toLocaleString()} icon={<ShoppingCart className="h-5 w-5 text-white/80" />} className="bg-gradient-to-br from-primary to-purple-700 text-primary-foreground" onClick={() => handleStatCardClick('sales', {})} />
          <StatCard title="إجمالي قيمة المبيعات" value={formatCurrencyForStat(overallSalesStats.totalSalePrice)} icon={<DollarSign className="h-5 w-5 text-white/80" />} className="bg-gradient-to-br from-primary to-purple-700 text-primary-foreground" onClick={() => handleStatCardClick('sales', {})} />
          {currentUserRole !== 'client' && (
            <StatCard title="إجمالي قيمة الأرباح" value={formatCurrencyForStat(overallSalesStats.totalProfit)} icon={<TrendingUp className="h-5 w-5 text-white/80" />} className="bg-gradient-to-br from-primary to-purple-700 text-primary-foreground" valueClassName={overallSalesStats.totalProfit >=0 ? 'text-green-300' : 'text-red-300'} onClick={() => handleStatCardClick('sales', {})}/>
          )}
        </div>
      </div>
      
      <div>
        <h3 className="text-xl font-semibold text-primary mb-3">إحصائيات المبيعات المفصلة</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard title="طلبات قيد التوصيل" value={pendingOrdersStats.count.toLocaleString()} subValue1={`إجمالي البيع: ${formatCurrencyForStat(pendingOrdersStats.totalSalePrice)}`} subValue2={currentUserRole !== 'client' ? `إجمالي الربح: ${formatCurrencyForStat(pendingOrdersStats.totalProfit)}` : undefined} icon={<Truck className="h-5 w-5 text-white/80" />} className="bg-gradient-to-br from-yellow-400 to-yellow-600 text-primary-foreground" onClick={() => handleStatCardClick('sales', { deliveryStatus: 'pending' })} />
          <StatCard title="طلبات واصلة" value={deliveredOrdersStats.count.toLocaleString()} subValue1={`إجمالي البيع: ${formatCurrencyForStat(deliveredOrdersStats.totalSalePrice)}`} subValue2={currentUserRole !== 'client' ? `إجمالي الربح: ${formatCurrencyForStat(deliveredOrdersStats.totalProfit)}` : undefined} icon={<PackageCheck className="h-5 w-5 text-white/80" />} className="bg-gradient-to-br from-green-500 to-green-700 text-primary-foreground" onClick={() => handleStatCardClick('sales', { deliveryStatus: 'delivered' })} />
          <StatCard title="طلبات راجعة" value={returnedOrdersStats.count.toLocaleString()} subValue1={`إجمالي البيع: ${formatCurrencyForStat(returnedOrdersStats.totalSalePrice)}`} subValue2={currentUserRole !== 'client' ? `إجمالي الربح: ${formatCurrencyForStat(returnedOrdersStats.totalProfit)}` : undefined} icon={<PackageX className="h-5 w-5 text-white/80" />} className="bg-gradient-to-br from-red-500 to-red-700 text-primary-foreground" onClick={() => handleStatCardClick('sales', { deliveryStatus: 'returned' })} />
          <StatCard title="طلبات تم تقسيمها" value={dividedOrdersStats.count.toLocaleString()} subValue1={`إجمالي البيع: ${formatCurrencyForStat(dividedOrdersStats.totalSalePrice)}`} subValue2={currentUserRole !== 'client' ? `إجمالي الربح: ${formatCurrencyForStat(dividedOrdersStats.totalProfit)}` : undefined} icon={<Divide className="h-5 w-5 text-white/80" />} className="bg-gradient-to-br from-blue-500 to-blue-700 text-primary-foreground" onClick={() => handleStatCardClick('sales', { divisionStatus: 'divided' })} />
          <StatCard title="طلبات لم يتم تقسيمها" value={notDividedOrdersStats.count.toLocaleString()} subValue1={`إجمالي البيع: ${formatCurrencyForStat(notDividedOrdersStats.totalSalePrice)}`} subValue2={currentUserRole !== 'client' ? `إجمالي الربح: ${formatCurrencyForStat(notDividedOrdersStats.totalProfit)}` : undefined} icon={<CircleSlash className="h-5 w-5 text-white/80" />} className="bg-gradient-to-br from-slate-500 to-slate-700 text-primary-foreground" onClick={() => handleStatCardClick('sales', { divisionStatus: 'not_divided' })} />
        </div>
      </div>

      {currentUserRole !== 'client' && (
        <div>
          <h3 className="text-xl font-semibold text-primary mb-3">إحصائيات العملاء</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard title="عملاء نشطون" value={activeCustomersCount.toLocaleString()} icon={<UserCheck className="h-4 w-4 text-green-600" />} className="bg-green-50 border-green-200" valueClassName="text-green-700" onClick={() => handleStatCardClick('customers', { status: 'نشط' })} />
            <StatCard title="عملاء غير نشطين" value={inactiveCustomersCount.toLocaleString()} icon={<UserX className="h-4 w-4 text-red-600" />} className="bg-red-50 border-red-200" valueClassName="text-red-700" onClick={() => handleStatCardClick('customers', { status: 'غير نشط' })} />
            <StatCard title="عملاء متوقعون" value={prospectiveCustomersCount.toLocaleString()} icon={<UserRoundSearch className="h-4 w-4 text-yellow-600" />} className="bg-yellow-50 border-yellow-200" valueClassName="text-yellow-700" onClick={() => handleStatCardClick('customers', { status: 'متوقع' })} />
          </div>
        </div>
      )}

      <div>
        <h3 className="text-xl font-semibold text-primary mb-3">إحصائيات آخر 30 يومًا</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard 
              title="طلبات آخر 30 يوم" 
              value={salesLast30DaysStats.count.toLocaleString()} 
              subValue1={`إجمالي البيع: ${formatCurrencyForStat(salesLast30DaysStats.totalSalePrice)}`}
              subValue2={currentUserRole !== 'client' ? `إجمالي الربح: ${formatCurrencyForStat(salesLast30DaysStats.totalProfit)}` : undefined}
              icon={<CalendarClock className="h-5 w-5 text-white/80" />} 
              className="bg-gradient-to-br from-teal-500 to-cyan-600 text-primary-foreground"
              valueClassName={salesLast30DaysStats.totalProfit >=0 ? 'text-green-300' : 'text-red-300'}
              onClick={() => {
                  const to = new Date();
                  const from = new Date();
                  from.setDate(from.getDate() - 30);
                  handleStatCardClick('sales', { from: from.toISOString().split('T')[0], to: to.toISOString().split('T')[0] });
              }}
          />
        </div>
      </div>
    </div>
  );
}
