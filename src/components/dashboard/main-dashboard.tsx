'use client';

import React, { useState, useEffect, useCallback } from 'react';
import type { Item, Order, OrderStatus } from '@/types';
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

  // Load data from localStorage on mount
  useEffect(() => {
    setIsMounted(true);
    const storedItems = localStorage.getItem(LOCAL_STORAGE_ITEMS_KEY);
    if (storedItems) {
      setItems(JSON.parse(storedItems));
    }
    const storedOrders = localStorage.getItem(LOCAL_STORAGE_ORDERS_KEY);
    if (storedOrders) {
      setOrders(JSON.parse(storedOrders));
    }
  }, []);

  // Save items to localStorage whenever they change
  useEffect(() => {
    if (isMounted) {
      localStorage.setItem(LOCAL_STORAGE_ITEMS_KEY, JSON.stringify(items));
    }
  }, [items, isMounted]);

  // Save orders to localStorage whenever they change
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
      quantityInStock: 0, // New items start with 0 stock, purchased separately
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
        purchasePriceAtSale: inventoryItem.purchasePrice, // Ensure this is correctly set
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
      calculatedTotalSalePrice: orderData.items.reduce((sum, currentItem) => {
        const inventoryItem = items.find(i => i.id === currentItem.itemId);
        if (!inventoryItem) return sum;
        const price = orderData.saleChannel === 'client' ? inventoryItem.clientSalePrice : inventoryItem.customerSalePrice;
        return sum + (price * currentItem.quantity);
      },0)
    };

    // Deduct stock
    setItems(prevItems => {
      const newItems = [...prevItems];
      newOrder.items.forEach(orderItem => {
        const itemIndex = newItems.findIndex(invItem => invItem.id === orderItem.itemId);
        if (itemIndex !== -1) {
          newItems[itemIndex] = {
            ...newItems[itemIndex],
            quantityInStock: newItems[itemIndex].quantityInStock - orderItem.quantity,
          };
        }
      });
      return newItems;
    });

    setOrders(prevOrders => [newOrder, ...prevOrders]);
  }, [items]);

  const handleUpdateOrderStatus = useCallback((orderId: string, newStatus: OrderStatus) => {
    setOrders(prevOrders => {
      const orderIndex = prevOrders.findIndex(o => o.id === orderId);
      if (orderIndex === -1) return prevOrders;

      const updatedOrders = [...prevOrders];
      const orderToUpdate = { ...updatedOrders[orderIndex] };
      
      // If status changed to 'returned' from something else, restock items
      if (newStatus === 'returned' && orderToUpdate.deliveryStatus !== 'returned') {
        setItems(prevItems => {
          const newItems = [...prevItems];
          orderToUpdate.items.forEach(orderItem => {
            const itemIndex = newItems.findIndex(invItem => invItem.id === orderItem.itemId);
            if (itemIndex !== -1) {
              newItems[itemIndex] = {
                ...newItems[itemIndex],
                quantityInStock: newItems[itemIndex].quantityInStock + orderItem.quantity,
              };
            }
          });
          toast({
            title: "تم إرجاع المنتجات",
            description: `تم إرجاع كميات منتجات الطلب #${orderId.substring(0,6)} إلى المخزون.`,
          });
          return newItems;
        });
      }
      
      // If status changed from 'returned' to something else, and items were restocked, re-deduct them (complex case, for now assume only one-way restocking)
      // This logic can be expanded if bi-directional stock changes are needed for status toggling.
      
      updatedOrders[orderIndex] = { ...orderToUpdate, deliveryStatus: newStatus };
      return updatedOrders;
    });
  }, [toast]);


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
            <SalesTabContent orders={orders} onUpdateOrderStatus={handleUpdateOrderStatus} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
