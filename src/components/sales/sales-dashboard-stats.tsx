import type React from 'react';
import type { Order, OrderStatus } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface SalesStats {
  count: number;
  totalSalePrice: number;
  totalPurchaseCost: number;
  totalProfit: number;
}

interface SalesDashboardStatsProps {
  orders: Order[];
}

export default function SalesDashboardStats({ orders }: SalesDashboardStatsProps) {
  const calculateStats = (filterStatus?: OrderStatus): SalesStats => {
    const filteredOrders = filterStatus ? orders.filter(o => o.deliveryStatus === filterStatus) : orders;
    return filteredOrders.reduce((acc, order) => {
      acc.count += 1;
      acc.totalSalePrice += order.totalSalePrice;
      acc.totalPurchaseCost += order.totalPurchaseCost;
      acc.totalProfit += order.totalProfit;
      return acc;
    }, { count: 0, totalSalePrice: 0, totalPurchaseCost: 0, totalProfit: 0 });
  };

  const pendingStats = calculateStats('pending');
  const deliveredStats = calculateStats('delivered');
  const returnedStats = calculateStats('returned');

  const StatCard: React.FC<{title: string, stats: SalesStats, className?: string}> = ({title, stats, className}) => (
    <Card className={`text-white shadow-lg ${className}`}>
      <CardHeader>
        <CardTitle className="text-xl font-bold">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-bold">{stats.count.toLocaleString()}</p>
        <div className="text-sm mt-1 space-y-0.5">
          <p>إجمالي البيع: {stats.totalSalePrice.toLocaleString()} د.ع</p>
          <p>إجمالي الشراء: {stats.totalPurchaseCost.toLocaleString()} د.ع</p>
          <p>إجمالي الربح: {stats.totalProfit.toLocaleString()} د.ع</p>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
      <StatCard title="قيد التوصيل" stats={pendingStats} className="bg-gradient-to-br from-yellow-400 to-yellow-600" />
      <StatCard title="واصل" stats={deliveredStats} className="bg-gradient-to-br from-green-500 to-green-700" />
      <StatCard title="راجع" stats={returnedStats} className="bg-gradient-to-br from-red-500 to-red-700" />
    </div>
  );
}
