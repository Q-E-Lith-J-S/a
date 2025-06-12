
import type React from 'react';
import type { Order, OrderStatus, OrderDivisionStatus, SalesFilterType } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { BarChart, PackageCheck, PackageX, Truck, Divide, CircleSlash } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SalesStats {
  count: number;
  totalSalePrice: number;
  totalPurchaseCost: number;
  totalProfit: number;
}

interface SalesDashboardStatsProps {
  orders: Order[];
  onStatCardClick: (filter: SalesFilterType) => void;
  activeFilter: SalesFilterType;
}

export default function SalesDashboardStats({ orders, onStatCardClick, activeFilter }: SalesDashboardStatsProps) {
  const calculateStats = (
    filterStatus?: OrderStatus, 
    filterDivisionStatus?: OrderDivisionStatus
  ): SalesStats => {
    let filteredOrders = orders;

    if (filterStatus) {
      filteredOrders = filteredOrders.filter(o => o.deliveryStatus === filterStatus);
    }
    if (filterDivisionStatus) {
      filteredOrders = filteredOrders.filter(o => (o.divisionStatus || 'not_divided') === filterDivisionStatus);
    }

    return filteredOrders.reduce((acc, order) => {
      acc.count += 1;
      acc.totalSalePrice += order.totalSalePrice;
      acc.totalPurchaseCost += order.totalPurchaseCost;
      acc.totalProfit += order.totalProfit;
      return acc;
    }, { count: 0, totalSalePrice: 0, totalPurchaseCost: 0, totalProfit: 0 });
  };

  const allOrdersStats = calculateStats();
  const pendingStats = calculateStats('pending');
  const deliveredStats = calculateStats('delivered');
  const returnedStats = calculateStats('returned');
  const dividedStats = calculateStats(undefined, 'divided');
  const notDividedStats = calculateStats(undefined, 'not_divided');

  const StatCard: React.FC<{
    title: string;
    stats: SalesStats;
    className?: string;
    icon?: React.ReactNode;
    filterType: SalesFilterType;
    isActive: boolean;
    onClick: () => void;
  }> = ({title, stats, className, icon, filterType, isActive, onClick}) => (
    <Button
        variant="ghost"
        onClick={onClick}
        className={cn(
            "h-auto p-0 w-full text-right transform transition-transform hover:scale-[1.02]",
            isActive && "scale-[1.02]"
        )}
        aria-pressed={isActive}
        aria-label={`عرض ${title}`}
    >
        <Card className={cn(
            `text-white shadow-lg w-full ${className}`,
            isActive && 'border-2 border-white/90 shadow-xl'
            )}>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-lg font-medium">{title}</CardTitle>
            {icon || <BarChart className="h-5 w-5 text-white/80" />}
        </CardHeader>
        <CardContent>
            <p className="text-3xl font-bold">{stats.count.toLocaleString()}</p>
            <div className="text-xs mt-1 space-y-0.5 text-white/90">
            <p>إجمالي البيع: {stats.totalSalePrice.toLocaleString()} د.ع</p>
            <p>إجمالي الشراء: {stats.totalPurchaseCost.toLocaleString()} د.ع</p>
            <p>إجمالي الربح: <span className={`font-semibold ${stats.totalProfit >=0 ? 'text-green-300' : 'text-red-300'}`}>{stats.totalProfit.toLocaleString()} د.ع</span></p>
            </div>
        </CardContent>
        </Card>
    </Button>
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
      <StatCard 
        title="إجمالي الطلبات" 
        stats={allOrdersStats} 
        className="bg-gradient-to-br from-primary to-purple-700" 
        icon={<BarChart className="h-5 w-5 text-white/80" />} 
        filterType="all"
        isActive={activeFilter === 'all'}
        onClick={() => onStatCardClick('all')}
      />
      <StatCard 
        title="قيد التوصيل" 
        stats={pendingStats} 
        className="bg-gradient-to-br from-yellow-400 to-yellow-600" 
        icon={<Truck className="h-5 w-5 text-white/80" />}
        filterType="pending"
        isActive={activeFilter === 'pending'}
        onClick={() => onStatCardClick('pending')}
      />
      <StatCard 
        title="واصل" 
        stats={deliveredStats} 
        className="bg-gradient-to-br from-green-500 to-green-700" 
        icon={<PackageCheck className="h-5 w-5 text-white/80" />}
        filterType="delivered"
        isActive={activeFilter === 'delivered'}
        onClick={() => onStatCardClick('delivered')}
      />
      <StatCard 
        title="راجع" 
        stats={returnedStats} 
        className="bg-gradient-to-br from-red-500 to-red-700" 
        icon={<PackageX className="h-5 w-5 text-white/80" />}
        filterType="returned"
        isActive={activeFilter === 'returned'}
        onClick={() => onStatCardClick('returned')}
      />
      <StatCard 
        title="تم تقسيمها" 
        stats={dividedStats} 
        className="bg-gradient-to-br from-blue-500 to-blue-700" 
        icon={<Divide className="h-5 w-5 text-white/80" />}
        filterType="divided"
        isActive={activeFilter === 'divided'}
        onClick={() => onStatCardClick('divided')}
      />
      <StatCard 
        title="لم يتم تقسيمها" 
        stats={notDividedStats} 
        className="bg-gradient-to-br from-slate-500 to-slate-700" 
        icon={<CircleSlash className="h-5 w-5 text-white/80" />}
        filterType="not_divided"
        isActive={activeFilter === 'not_divided'}
        onClick={() => onStatCardClick('not_divided')}
      />
    </div>
  );
}
