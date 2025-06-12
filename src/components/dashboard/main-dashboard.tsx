
'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { Item, Order, OrderStatus, OrderDivisionStatus } from '@/types';
import DashboardHeader from './dashboard-header';
import ItemsTabContent from '../items/items-tab-content';
import InventoryTabContent from '../inventory/inventory-tab-content';
import SalesTabContent from '../sales/sales-tab-content';
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useToast } from '@/hooks/use-toast';

const LOCAL_STORAGE_ITEMS_KEY = 'dashboardAppItems';
const LOCAL_STORAGE_ORDERS_KEY = 'dashboardAppOrders';

export default function MainDashboard() {
  const [activeTab, setActiveTab] = useState('items');
  const [items, setItems] = useState<Item[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [isMounted, setIsMounted] = useState(false);
  const { toast } = useToast();
  const orderUpdateLockRef = useRef<Set<string>>(new Set());


  useEffect(() => {
    setIsMounted(true);
    const storedItems = localStorage.getItem(LOCAL_STORAGE_ITEMS_KEY);
    if (storedItems) {
      setItems(JSON.parse(storedItems));
    }
    const storedOrders = localStorage.getItem(LOCAL_STORAGE_ORDERS_KEY);
    if (storedOrders) {
      // Ensure divisionStatus has a default for older orders
      const parsedOrders: Order[] = JSON.parse(storedOrders);
      const ordersWithDefaults = parsedOrders.map(order => ({
        ...order,
        divisionStatus: order.divisionStatus || 'not_divided'
      }));
      setOrders(ordersWithDefaults);
    }
  }, []);

  useEffect(() => {
    if (isMounted) {
      localStorage.setItem(LOCAL_STORAGE_ITEMS_KEY, JSON.stringify(items));
    }
  }, [items, isMounted]);

  useEffect(() => {
    if (isMounted) {
      localStorage.setItem(LOCAL_STORAGE_ORDERS_KEY, JSON.stringify(orders));
    }
  }, [orders, isMounted]);

  const handleAddItem = useCallback((itemData: Omit<Item, 'id' | 'createdAt' | 'quantityInStock'>) => {
    const newItem: Item = {
      ...itemData,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      quantityInStock: 0,
    };
    setItems(prevItems => [newItem, ...prevItems]);
  }, []);

  const handlePurchaseItem = useCallback((itemToPurchase: Item, quantity: number) => {
    setItems(prevItems =>
      prevItems.map(item =>
        item.id === itemToPurchase.id
          ? { ...item, quantityInStock: item.quantityInStock + quantity }
          : item
      )
    );
  }, []);

  const handleAddOrder = useCallback((orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalSalePrice'>) => {
    let totalPurchaseCost = 0;
    const updatedOrderItems = orderData.items.map(orderItem => {
      const inventoryItem = items.find(i => i.id === orderItem.itemId);
      if (!inventoryItem) throw new Error(`Item ${orderItem.itemName} not found in inventory for cost calculation.`);
      totalPurchaseCost += inventoryItem.purchasePrice * orderItem.quantity;
      return {
        ...orderItem,
        purchasePriceAtSale: inventoryItem.purchasePrice,
      };
    });
    
    const totalProfit = orderData.totalSalePrice - totalPurchaseCost;
    
    const newOrder: Order = {
      ...orderData,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      items: updatedOrderItems,
      totalPurchaseCost,
      totalProfit,
      discountAmount: orderData.discountAmount || 0,
      divisionStatus: orderData.divisionStatus || 'not_divided',
      calculatedTotalSalePrice: orderData.items.reduce((sum, currentItem) => {
        const inventoryItem = items.find(i => i.id === currentItem.itemId);
        if (!inventoryItem) return sum;
        const pricePerUnit = orderData.saleChannel === 'client' ? inventoryItem.clientSalePrice : inventoryItem.customerSalePrice;
        return sum + (pricePerUnit * currentItem.quantity);
      },0)
    };

    setItems(prevItems => {
      const newItemsState = [...prevItems];
      newOrder.items.forEach(orderItem => {
        const itemIndex = newItemsState.findIndex(invItem => invItem.id === orderItem.itemId);
        if (itemIndex !== -1) {
          newItemsState[itemIndex] = {
            ...newItemsState[itemIndex],
            quantityInStock: newItemsState[itemIndex].quantityInStock - orderItem.quantity,
          };
        }
      });
      return newItemsState;
    });

    setOrders(prevOrders => [newOrder, ...prevOrders]);
  }, [items]);

  const handleUpdateOrderStatus = useCallback((orderId: string, newStatus: OrderStatus) => {
    const lockKey = `status-${orderId}-${newStatus}`;
    if (orderUpdateLockRef.current.has(lockKey)) {
      return;
    }
    orderUpdateLockRef.current.add(lockKey);

    const orderToUpdate = orders.find(o => o.id === orderId);
    if (!orderToUpdate) {
      orderUpdateLockRef.current.delete(lockKey);
      return;
    }

    const originalStatus = orderToUpdate.deliveryStatus;
    let itemsModified = false;
    let showRestockToast = false;
    let showDeductStockToast = false;
    const toastOrderShortId = orderToUpdate.id.substring(0,6);

    if (originalStatus !== newStatus) {
      const updatedItems = items.map(invItem => {
        const orderItemDetail = orderToUpdate.items.find(oi => oi.itemId === invItem.id);
        if (orderItemDetail) {
          let newQuantityInStock = invItem.quantityInStock;
          if (newStatus === 'returned' && originalStatus !== 'returned') {
            newQuantityInStock += orderItemDetail.quantity;
            itemsModified = true;
            showRestockToast = true;
          } else if (newStatus !== 'returned' && originalStatus === 'returned') {
            newQuantityInStock -= orderItemDetail.quantity;
            itemsModified = true;
            showDeductStockToast = true;
          }
          return { ...invItem, quantityInStock: newQuantityInStock };
        }
        return invItem;
      });

      if (itemsModified) {
        setItems(updatedItems);
      }
    }

    setOrders(prevOrders =>
      prevOrders.map(o =>
        o.id === orderId ? { ...o, deliveryStatus: newStatus } : o
      )
    );

    if (showRestockToast) {
       toast({
        title: "تم إرجاع المنتجات",
        description: `تم إرجاع كميات منتجات الطلب #${toastOrderShortId} إلى المخزون.`,
      });
    }
    if (showDeductStockToast) {
       toast({
        title: "تم خصم المنتجات",
        description: `تم خصم كميات منتجات الطلب #${toastOrderShortId} من المخزون مجددًا.`,
      });
    }

    setTimeout(() => {
      orderUpdateLockRef.current.delete(lockKey);
    }, 300);
  }, [orders, items, toast]);

  const handleUpdateOrderDivisionStatus = useCallback((orderId: string, newDivisionStatus: OrderDivisionStatus) => {
    setOrders(prevOrders =>
      prevOrders.map(o =>
        o.id === orderId ? { ...o, divisionStatus: newDivisionStatus } : o
      )
    );
  }, []);


  const inventoryItems = items.filter(item => item.quantityInStock > 0);

  if (!isMounted) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
            <svg className="animate-spin h-10 w-10 text-primary mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <p className="mt-4 text-xl font-semibold text-foreground">جاري تحميل لوحة التحكم...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 sm:p-6">
      <DashboardHeader activeTab={activeTab} onTabChange={setActiveTab} />
      <main>
        <Tabs value={activeTab} dir="rtl">
          <TabsContent value="items">
            <ItemsTabContent items={items} onAddItem={handleAddItem} onPurchaseItem={handlePurchaseItem} />
          </TabsContent>
          <TabsContent value="inventory">
            <InventoryTabContent inventoryItems={inventoryItems} onAddOrder={handleAddOrder} />
          </TabsContent>
          <TabsContent value="sales">
            <SalesTabContent 
              orders={orders} 
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onUpdateOrderDivisionStatus={handleUpdateOrderDivisionStatus}
            />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
