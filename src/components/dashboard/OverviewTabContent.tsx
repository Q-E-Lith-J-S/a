
'use client';

import type React from 'react';
import { useMemo } from 'react';
import type { Item, Order, Customer } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Package, Users, ShoppingCart, DollarSign, TrendingUp, BarChart } from 'lucide-react';

interface OverviewTabContentProps {
  items: Item[];
  orders: Order[];
  customers: Customer[];
}

const formatCurrencyForStat = (amount: number) => {
  return `${amount.toLocaleString()} د.ع`;
};

export default function OverviewTabContent({ items, orders, customers }: OverviewTabContentProps) {
  const totalItemsCount = useMemo(() => items.length, [items]);
  const totalCustomersCount = useMemo(() => customers.length, [customers]);

  const overallSalesStats = useMemo(() => {
    return orders.reduce(
      (acc, order) => {
        acc.totalOrdersCount += 1;
        acc.totalSalesValue += order.totalSalePrice;
        acc.totalProfit += order.totalProfit;
        return acc;
      },
      { totalOrdersCount: 0, totalSalesValue: 0, totalProfit: 0 }
    );
  }, [orders]);

  // TODO: Implement more advanced stats like "last 30 days", "top items", etc.

  return (
    <div className="p-1 md:p-6 bg-card rounded-xl shadow-lg">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-6 border-b pb-4">
        <h2 className="text-3xl font-bold text-card-foreground font-headline">نظرة عامة على المتجر</h2>
        {/* Add date range pickers or other global filters for the overview if needed later */}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">إجمالي العناصر المعرّفة</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalItemsCount.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">عنصر مختلف في كتالوجك</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">إجمالي العملاء المسجلين</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalCustomersCount.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">عميل مسجل في النظام</p>
          </CardContent>
        </Card>
         <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">إجمالي عدد الطلبات (الكلي)</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overallSalesStats.totalOrdersCount.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">طلب تم إنشاؤه</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">إجمالي قيمة المبيعات (الكلي)</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrencyForStat(overallSalesStats.totalSalesValue)}</div>
            <p className="text-xs text-muted-foreground">من جميع الطلبات</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">إجمالي قيمة الأرباح (الكلي)</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrencyForStat(overallSalesStats.totalProfit)}</div>
            <p className="text-xs text-muted-foreground">من جميع الطلبات</p>
          </CardContent>
        </Card>
         <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">إحصائيات متقدمة</CardTitle>
            <BarChart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">قريبًا...</div>
            <p className="text-xs text-muted-foreground">مثل: آخر 30 يوم، أفضل المنتجات</p>
          </CardContent>
        </Card>
      </div>

      {/* Placeholder for more detailed sections like top products, low stock items, etc. */}
      <div className="text-center py-10 text-muted-foreground">
        <p className="text-lg">مزيد من الإحصائيات التفصيلية والرسوم البيانية ستتوفر هنا قريبًا.</p>
        <p>مثل: المنتجات الأكثر مبيعًا، العملاء الأكثر نشاطًا، تنبيهات انخفاض المخزون.</p>
      </div>
    </div>
  );
}
