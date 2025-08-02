
'use client';

import type React from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import type { Order, OrderStatus, OrderDivisionStatus } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { BarChart, PackageCheck, PackageX, Truck, Divide, CircleSlash } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';

interface SalesStats {
  count: number;
  totalSalePrice: number;
  totalPurchaseCost: number;
  totalProfit: number;
  totalClientProfit: number;
}

interface SalesDashboardStatsProps {
  orders: Order[];
}

export default function SalesDashboardStats({ orders }: SalesDashboardStatsProps) {
  const { currentUserRole } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  
  const calculateStats = (
    ordersToCalc: Order[],
    filterDeliveryStatus?: OrderStatus, 
    filterDivisionStatus?: OrderDivisionStatus
  ): SalesStats => {
    let filteredOrders = ordersToCalc;

    if (filterDeliveryStatus) {
      filteredOrders = filteredOrders.filter(o => o.deliveryStatus === filterDeliveryStatus);
    }
    if (filterDivisionStatus) {
      filteredOrders = filteredOrders.filter(o => (o.divisionStatus || 'not_divided') === filterDivisionStatus);
    }

    return filteredOrders.reduce((acc, order) => {
      acc.count += 1;
      acc.totalSalePrice += order.totalSalePrice;
      acc.totalPurchaseCost += order.totalPurchaseCost;
      acc.totalProfit += order.totalProfit;
       if (order.isSecondarySale && typeof order.primaryClientSalePriceToSecondary === 'number') {
        acc.totalClientProfit += order.primaryClientSalePriceToSecondary - order.totalSalePrice;
      }
      return acc;
    }, { count: 0, totalSalePrice: 0, totalPurchaseCost: 0, totalProfit: 0, totalClientProfit: 0 });
  };

  const onStatCardClick = (params: Record<string, string | null>) => {
    const current = new URLSearchParams(Array.from(searchParams.entries()));
    Object.entries(params).forEach(([key, value]) => {
        if (value === null) {
            current.delete(key);
        } else {
            current.set(key, value);
        }
    });
    router.push(`${pathname}?${current.toString()}`);
  }

  const allOrdersStats = calculateStats(orders);
  const pendingStats = calculateStats(orders, 'pending');
  const deliveredStats = calculateStats(orders, 'delivered');
  const returnedStats = calculateStats(orders, 'returned');
  const dividedStats = calculateStats(orders, undefined, 'divided');
  const notDividedStats = calculateStats(orders, undefined, 'not_divided');

  const StatCard: React.FC<{
    title: string;
    stats: SalesStats;
    className?: string;
    icon?: React.ReactNode;
    onClick: () => void;
  }> = ({title, stats, className, icon, onClick}) => (
    <Button
        variant="ghost"
        onClick={onClick}
        className={cn(
            "h-auto p-0 w-full text-right transform transition-transform hover:scale-[1.02]"
        )}
        aria-label={`عرض ${title}`}
    >
        <Card className={cn("text-white shadow-lg w-full", className)}>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-lg font-medium">{title}</CardTitle>
            {icon || <BarChart className="h-5 w-5 text-white/80" />}
        </CardHeader>
        <CardContent>
            <p className="text-3xl font-bold">{stats.count.toLocaleString()}</p>
            <div className="text-xs mt-1 space-y-0.5 text-white/90">
                {currentUserRole === 'client' ? (
                  <>
                    <p>إجمالي شرائك: {stats.totalSalePrice.toLocaleString()} د.ع</p>
                    <p>إجمالي ربحك: <span className="font-semibold text-green-300">{stats.totalClientProfit.toLocaleString()} د.ع</span></p>
                  </>
                ) : (
                  <>
                    <p>إجمالي البيع: {stats.totalSalePrice.toLocaleString()} د.ع</p>
                    <p>إجمالي الشراء: {stats.totalPurchaseCost.toLocaleString()} د.ع</p>
                    <p>إجمالي ربح المتجر: <span className={`font-semibold ${stats.totalProfit >=0 ? 'text-green-300' : 'text-red-300'}`}>{stats.totalProfit.toLocaleString()} د.ع</span></p>
                  </>
                )}
            </div>
        </CardContent>
        </Card>
    </Button>
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
      <StatCard 
        title="إجمالي الطلبات (المفلترة)" 
        stats={allOrdersStats} 
        className="bg-gradient-to-br from-primary to-purple-700" 
        icon={<BarChart className="h-5 w-5 text-white/80" />} 
        onClick={() => onStatCardClick({ deliveryStatus: null, divisionStatus: null })}
      />
      <StatCard 
        title="قيد التوصيل" 
        stats={pendingStats} 
        className="bg-gradient-to-br from-yellow-400 to-yellow-600" 
        icon={<Truck className="h-5 w-5 text-white/80" />}
        onClick={() => onStatCardClick({ deliveryStatus: 'pending' })}
      />
      <StatCard 
        title="واصل" 
        stats={deliveredStats} 
        className="bg-gradient-to-br from-green-500 to-green-700" 
        icon={<PackageCheck className="h-5 w-5 text-white/80" />}
        onClick={() => onStatCardClick({ deliveryStatus: 'delivered' })}
      />
      <StatCard 
        title="راجع" 
        stats={returnedStats} 
        className="bg-gradient-to-br from-red-500 to-red-700" 
        icon={<PackageX className="h-5 w-5 text-white/80" />}
        onClick={() => onStatCardClick({ deliveryStatus: 'returned' })}
      />
      <StatCard 
        title="تم تقسيمها" 
        stats={dividedStats} 
        className="bg-gradient-to-br from-blue-500 to-blue-700" 
        icon={<Divide className="h-5 w-5 text-white/80" />}
        onClick={() => onStatCardClick({ divisionStatus: 'divided' })}
      />
      <StatCard 
        title="لم يتم تقسيمها" 
        stats={notDividedStats} 
        className="bg-gradient-to-br from-slate-500 to-slate-700" 
        icon={<CircleSlash className="h-5 w-5 text-white/80" />}
        onClick={() => onStatCardClick({ divisionStatus: 'not_divided' })}
      />
    </div>
  );
}
