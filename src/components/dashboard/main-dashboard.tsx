
'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { Item, Order, OrderStatus, OrderDivisionStatus } from '@/types';
import DashboardHeader from './dashboard-header';
import ItemsTabContent from '../items/items-tab-content';
import InventoryTabContent from '../inventory/inventory-tab-content';
import SalesTabContent from '../sales/sales-tab-content';
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import {
  collection,
  addDoc,
  updateDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  Timestamp,
  query,
  orderBy,
  increment,
  where,
  getDocs
} from 'firebase/firestore';

export default function MainDashboard() {
  const [activeTab, setActiveTab] = useState('items');
  const [items, setItems] = useState<Item[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [isMounted, setIsMounted] = useState(false); // To prevent SSR issues with Firebase potentially
  const { toast } = useToast();
  const orderUpdateLockRef = useRef<Set<string>>(new Set());

  // Fetch Items from Firestore
  useEffect(() => {
    setIsMounted(true);
    const itemsCollectionRef = collection(db, 'items');
    const q = query(itemsCollectionRef, orderBy('createdAt', 'desc'));

    const unsubscribeItems = onSnapshot(q, (snapshot) => {
      const itemsData = snapshot.docs.map(docSnapshot => {
        const data = docSnapshot.data();
        return {
          ...data,
          id: docSnapshot.id,
          createdAt: (data.createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
        } as Item;
      });
      setItems(itemsData);
    }, (error) => {
      console.error("Error fetching items: ", error);
      toast({
        title: "خطأ في جلب العناصر",
        description: "لم نتمكن من تحميل قائمة العناصر من قاعدة البيانات.",
        variant: "destructive",
      });
    });

    return () => unsubscribeItems();
  }, [toast]);

  // Fetch Orders from Firestore
  useEffect(() => {
    setIsMounted(true);
    const ordersCollectionRef = collection(db, 'orders');
    const q = query(ordersCollectionRef, orderBy('createdAt', 'desc'));

    const unsubscribeOrders = onSnapshot(q, (snapshot) => {
      const ordersData = snapshot.docs.map(docSnapshot => {
        const data = docSnapshot.data();
        return {
          ...data,
          id: docSnapshot.id,
          createdAt: (data.createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
          divisionStatus: data.divisionStatus || 'not_divided', // Ensure default
        } as Order;
      });
      setOrders(ordersData);
    }, (error) => {
      console.error("Error fetching orders: ", error);
      toast({
        title: "خطأ في جلب الطلبات",
        description: "لم نتمكن من تحميل قائمة الطلبات من قاعدة البيانات.",
        variant: "destructive",
      });
    });
    return () => unsubscribeOrders();
  }, [toast]);


  const handleAddItem = useCallback(async (itemData: Omit<Item, 'id' | 'createdAt' | 'quantityInStock'>) => {
    try {
      await addDoc(collection(db, 'items'), {
        ...itemData,
        quantityInStock: 0,
        createdAt: serverTimestamp(),
      });
      // setItems will update via onSnapshot
    } catch (error) {
      console.error("Error adding item: ", error);
      toast({
        title: "خطأ في إضافة العنصر",
        description: "حدث خطأ أثناء محاولة حفظ العنصر الجديد.",
        variant: "destructive",
      });
    }
  }, [toast]);

  const handlePurchaseItem = useCallback(async (itemToPurchase: Item, quantity: number) => {
    if (!itemToPurchase.id) {
      console.error("Item ID is undefined for purchase");
      return;
    }
    const itemRef = doc(db, 'items', itemToPurchase.id);
    try {
      await updateDoc(itemRef, {
        quantityInStock: increment(quantity)
      });
      // setItems will update via onSnapshot
    } catch (error) {
      console.error("Error purchasing item: ", error);
      toast({
        title: "خطأ في شراء العنصر",
        description: "حدث خطأ أثناء تحديث مخزون العنصر.",
        variant: "destructive",
      });
    }
  }, [toast]);

  const handleAddOrder = useCallback(async (orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalSalePrice'>) => {
    const batch = writeBatch(db);

    // Fetch current purchase prices for all items in the order to ensure accuracy
    const itemIdsInOrder = orderData.items.map(oi => oi.itemId);
    if (itemIdsInOrder.length === 0) return; // Should not happen due to modal validation

    const itemsQuery = query(collection(db, 'items'), where('__name__', 'in', itemIdsInOrder));
    const itemSnapshots = await getDocs(itemsQuery);
    const inventoryItemsMap = new Map<string, Item>();
    itemSnapshots.forEach(docSnap => {
      inventoryItemsMap.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as Item);
    });


    let totalPurchaseCost = 0;
    const updatedOrderItems = orderData.items.map(orderItem => {
      const inventoryItem = inventoryItemsMap.get(orderItem.itemId);
      if (!inventoryItem) {
        toast({
          title: "خطأ في بيانات المنتج",
          description: `لم يتم العثور على المنتج ${orderItem.itemName} في المخزون لحساب التكلفة.`,
          variant: "destructive",
        });
        throw new Error(`Item ${orderItem.itemName} not found in inventory for cost calculation.`);
      }
      if (inventoryItem.quantityInStock < orderItem.quantity) {
        toast({
          title: "كمية غير كافية",
          description: `الكمية المطلوبة من ${orderItem.itemName} (${orderItem.quantity}) تتجاوز المتوفر في المخزون (${inventoryItem.quantityInStock}).`,
          variant: "destructive",
        });
        throw new Error(`Insufficient stock for ${orderItem.itemName}.`);
      }
      totalPurchaseCost += inventoryItem.purchasePrice * orderItem.quantity;
      return {
        ...orderItem,
        purchasePriceAtSale: inventoryItem.purchasePrice, // Store purchase price at time of sale
      };
    });

    const totalProfit = orderData.totalSalePrice - totalPurchaseCost;
    const calculatedTotalSalePrice = orderData.items.reduce((sum, currentItem) => {
        const inventoryItem = inventoryItemsMap.get(currentItem.itemId);
        if (!inventoryItem) return sum;
        const pricePerUnit = orderData.saleChannel === 'client' ? inventoryItem.clientSalePrice : inventoryItem.customerSalePrice;
        return sum + (pricePerUnit * currentItem.quantity);
    },0);

    const newOrderDocRef = doc(collection(db, 'orders')); // Get a new doc ref for the order
    batch.set(newOrderDocRef, {
      ...orderData,
      items: updatedOrderItems,
      totalPurchaseCost,
      totalProfit,
      calculatedTotalSalePrice,
      discountAmount: orderData.discountAmount || 0,
      divisionStatus: orderData.divisionStatus || 'not_divided',
      createdAt: serverTimestamp(),
    });

    // Decrement stock for each item in the order
    updatedOrderItems.forEach(orderItem => {
      if (orderItem.itemId) {
        const itemRef = doc(db, 'items', orderItem.itemId);
        batch.update(itemRef, {
          quantityInStock: increment(-orderItem.quantity)
        });
      }
    });

    try {
      await batch.commit();
      // setOrders and setItems will update via onSnapshot
    } catch (error) {
      console.error("Error adding order: ", error);
      toast({
        title: "خطأ في إضافة الطلب",
        description: "حدث خطأ أثناء محاولة حفظ الطلب الجديد وتحديث المخزون.",
        variant: "destructive",
      });
    }
  }, [toast]);


  const handleUpdateOrderStatus = useCallback(async (orderId: string, newStatus: OrderStatus) => {
    const lockKey = `status-${orderId}-${newStatus}`;
    if (orderUpdateLockRef.current.has(lockKey)) {
      return;
    }
    orderUpdateLockRef.current.add(lockKey);
  
    const orderToUpdate = orders.find(o => o.id === orderId);
    if (!orderToUpdate) {
      console.error(`Order with ID ${orderId} not found for status update.`);
      orderUpdateLockRef.current.delete(lockKey);
      return;
    }
  
    const originalStatus = orderToUpdate.deliveryStatus;
    let itemsNeedStockAdjustment = false;
    let stockAdjustmentFactor = 0; // +1 for restock, -1 for deduct
  
    if (originalStatus !== newStatus) {
      if (newStatus === 'returned' && originalStatus !== 'returned') {
        itemsNeedStockAdjustment = true;
        stockAdjustmentFactor = 1; // Restock
      } else if (newStatus !== 'returned' && originalStatus === 'returned') {
        itemsNeedStockAdjustment = true;
        stockAdjustmentFactor = -1; // Deduct stock
      }
    }
  
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', orderId);
    batch.update(orderRef, { deliveryStatus: newStatus });
  
    if (itemsNeedStockAdjustment) {
      for (const orderItem of orderToUpdate.items) {
        if (orderItem.itemId) {
          const itemRef = doc(db, 'items', orderItem.itemId);
          batch.update(itemRef, {
            quantityInStock: increment(orderItem.quantity * stockAdjustmentFactor)
          });
        }
      }
    }
  
    try {
      await batch.commit();
      const toastOrderShortId = orderId.substring(0, 6);
      if (stockAdjustmentFactor === 1) {
        toast({
          title: "تم إرجاع المنتجات",
          description: `تم إرجاع كميات منتجات الطلب #${toastOrderShortId} إلى المخزون.`,
        });
      } else if (stockAdjustmentFactor === -1) {
        toast({
          title: "تم خصم المنتجات",
          description: `تم خصم كميات منتجات الطلب #${toastOrderShortId} من المخزون مجددًا.`,
        });
      }
      // setOrders and setItems will update via onSnapshot
    } catch (error) {
      console.error("Error updating order status and stock: ", error);
      toast({
        title: "خطأ في تحديث حالة الطلب",
        description: "حدث خطأ أثناء تحديث حالة الطلب والمخزون.",
        variant: "destructive",
      });
    } finally {
      setTimeout(() => {
        orderUpdateLockRef.current.delete(lockKey);
      }, 300);
    }
  }, [orders, toast]);
  

  const handleUpdateOrderDivisionStatus = useCallback(async (orderId: string, newDivisionStatus: OrderDivisionStatus) => {
    const orderRef = doc(db, 'orders', orderId);
    try {
      await updateDoc(orderRef, { divisionStatus: newDivisionStatus });
      // setOrders will update via onSnapshot
    } catch (error) {
      console.error("Error updating order division status: ", error);
      toast({
        title: "خطأ في تحديث حالة التقسيم",
        description: "حدث خطأ أثناء محاولة تحديث حالة تقسيم الطلب.",
        variant: "destructive",
      });
    }
  }, [toast]);

  const inventoryItems = items.filter(item => item.quantityInStock > 0);

  if (!isMounted) { // Basic loading state, can be improved
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
            <svg className="animate-spin h-10 w-10 text-primary mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <p className="mt-4 text-xl font-semibold text-foreground">جاري تحميل لوحة التحكم والاتصال بقاعدة البيانات...</p>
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
