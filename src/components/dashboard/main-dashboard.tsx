
'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { Item, Order, OrderStatus, OrderDivisionStatus, OrderItem } from '@/types';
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
  const [isMounted, setIsMounted] = useState(false);
  const { toast } = useToast();
  const orderUpdateLockRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    console.log("Setting up Firestore listener for items...");
    const itemsCollectionRef = collection(db, 'items');
    const q = query(itemsCollectionRef, orderBy('createdAt', 'desc'));

    const unsubscribeItems = onSnapshot(q, (snapshot) => {
      console.log("Firestore items snapshot received, processing...");
      const itemsData = snapshot.docs.map(docSnapshot => {
        const data = docSnapshot.data();
        return {
          ...data,
          id: docSnapshot.id,
          createdAt: (data.createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
        } as Item;
      });
      setItems(itemsData);
      console.log("Items state updated with " + itemsData.length + " items.");
    }, (error) => {
      console.error("Error fetching items from Firestore: ", error);
      toast({
        title: "خطأ في جلب العناصر",
        description: "لم نتمكن من تحميل قائمة العناصر. تحقق من الكونسول وقواعد Firestore.",
        variant: "destructive",
      });
    });

    return () => {
      console.log("Unsubscribing from Firestore items listener.");
      unsubscribeItems();
    }
  }, [isMounted, toast]);

  useEffect(() => {
    if (!isMounted) return;
    console.log("Setting up Firestore listener for orders...");
    const ordersCollectionRef = collection(db, 'orders');
    const q = query(ordersCollectionRef, orderBy('createdAt', 'desc'));

    const unsubscribeOrders = onSnapshot(q, (snapshot) => {
      console.log("Firestore orders snapshot received, processing...");
      const ordersData = snapshot.docs.map(docSnapshot => {
        const data = docSnapshot.data();
        return {
          ...data,
          id: docSnapshot.id,
          createdAt: (data.createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
          divisionStatus: data.divisionStatus || 'not_divided',
        } as Order;
      });
      setOrders(ordersData);
      console.log("Orders state updated with " + ordersData.length + " orders.");
    }, (error) => {
      console.error("Error fetching orders from Firestore: ", error);
      toast({
        title: "خطأ في جلب الطلبات",
        description: "لم نتمكن من تحميل قائمة الطلبات. تحقق من الكونسول وقواعد Firestore.",
        variant: "destructive",
      });
    });
    return () => {
      console.log("Unsubscribing from Firestore orders listener.");
      unsubscribeOrders();
    }
  }, [isMounted, toast]);


  const handleAddItem = useCallback(async (itemData: Omit<Item, 'id' | 'createdAt' | 'quantityInStock'>) => {
    console.log("handleAddItem called with itemData:", itemData);
    try {
      const itemPayload: {
        name: string;
        purchasePrice: number;
        clientSalePrice: number;
        customerSalePrice: number;
        quantityInStock: number;
        createdAt: any; // Firestore serverTimestamp type
        imageUrl?: string;
        measurements?: string;
        notes?: string;
      } = {
        name: itemData.name,
        purchasePrice: itemData.purchasePrice,
        clientSalePrice: itemData.clientSalePrice,
        customerSalePrice: itemData.customerSalePrice,
        quantityInStock: 0,
        createdAt: serverTimestamp(),
      };

      if (itemData.imageUrl) {
        itemPayload.imageUrl = itemData.imageUrl;
      }
      if (itemData.measurements) {
        itemPayload.measurements = itemData.measurements;
      }
      if (itemData.notes) {
        itemPayload.notes = itemData.notes;
      }
      
      console.log("Attempting to add item to Firestore. Payload:", JSON.stringify(itemPayload, null, 2));
      const docRef = await addDoc(collection(db, 'items'), itemPayload);
      console.log("Item added successfully to Firestore. Document ID: ", docRef.id);
      toast({
        title: "نجاح إضافة العنصر",
        description: `تم تسجيل العنصر "${itemData.name}" في النظام بنجاح.`,
      });
    } catch (error) {
      console.error("FATAL: Error adding item to Firestore. Details: ", error);
      toast({
        title: "خطأ فادح في إضافة العنصر إلى قاعدة البيانات",
        description: `فشل حفظ العنصر. الخطأ: ${error instanceof Error ? error.message : String(error)}. الرجاء مراجعة كونسول المتصفح وقواعد Firestore وتهيئة Firebase.`,
        variant: "destructive",
      });
    }
  }, [toast]);

  const handlePurchaseItem = useCallback(async (itemToPurchase: Item, quantity: number) => {
    if (!itemToPurchase.id) {
      console.error("Item ID is undefined for purchase");
      toast({ title: "خطأ", description: "معرف العنصر غير موجود.", variant: "destructive" });
      return;
    }
    console.log(`handlePurchaseItem called for item ID: ${itemToPurchase.id}, quantity: ${quantity}`);
    const itemRef = doc(db, 'items', itemToPurchase.id);
    try {
      console.log(`Attempting to update stock for item ID: ${itemToPurchase.id} by ${quantity}`);
      await updateDoc(itemRef, {
        quantityInStock: increment(quantity)
      });
      console.log(`Stock updated successfully for item ID: ${itemToPurchase.id}`);
    } catch (error) {
      console.error("FATAL: Error purchasing item (updating stock in Firestore). Details: ", error);
      toast({
        title: "خطأ فادح في شراء العنصر",
        description: `فشل تحديث مخزون العنصر. الخطأ: ${error instanceof Error ? error.message : String(error)}. الرجاء مراجعة كونسول المتصفح وقواعد Firestore وتهيئة Firebase.`,
        variant: "destructive",
      });
    }
  }, [toast]);

  const handleAddOrder = useCallback(async (orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalSalePrice'>) => {
    console.log("handleAddOrder called with orderData:", orderData);
    const batch = writeBatch(db);

    const itemIdsInOrder = orderData.items.map(oi => oi.itemId);
    if (itemIdsInOrder.length === 0) {
        toast({ title: "خطأ", description: "لا يمكن إنشاء طلب بدون عناصر.", variant: "destructive" });
        return;
    }

    try {
        const itemsQuery = query(collection(db, 'items'), where('__name__', 'in', itemIdsInOrder));
        const itemSnapshots = await getDocs(itemsQuery);
        const inventoryItemsMap = new Map<string, Item>();
        itemSnapshots.forEach(docSnap => {
          inventoryItemsMap.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as Item);
        });

        let totalPurchaseCost = 0;
        const updatedOrderItems: OrderItem[] = orderData.items.map(orderItem => {
          const inventoryItem = inventoryItemsMap.get(orderItem.itemId);
          if (!inventoryItem) {
              const errorMessage = `لم يتم العثور على المنتج ${orderItem.itemName} في المخزون لحساب التكلفة.`;
              console.error(errorMessage);
              throw new Error(errorMessage);
          }
          if (inventoryItem.quantityInStock < orderItem.quantity) {
              const errorMessage = `الكمية المطلوبة من ${orderItem.itemName} (${orderItem.quantity}) تتجاوز المتوفر في المخزون (${inventoryItem.quantityInStock}).`;
              console.error(errorMessage);
              throw new Error(errorMessage);
          }
          totalPurchaseCost += inventoryItem.purchasePrice * orderItem.quantity;
          
          const itemForFirestore: Omit<OrderItem, 'imageUrl'> & { imageUrl?: string } = {
            itemId: orderItem.itemId,
            itemName: orderItem.itemName,
            quantity: orderItem.quantity,
            priceAtSale: orderItem.priceAtSale,
            purchasePriceAtSale: inventoryItem.purchasePrice,
          };

          if (orderItem.imageUrl) {
            itemForFirestore.imageUrl = orderItem.imageUrl;
          }
          return itemForFirestore as OrderItem;
        });

        const totalProfit = orderData.totalSalePrice - totalPurchaseCost;
        
        const calculatedTotalSalePrice = orderData.items.reduce((sum, currentItem) => {
            const inventoryItem = inventoryItemsMap.get(currentItem.itemId);
            if (!inventoryItem) return sum; 
            const pricePerUnit = orderData.saleChannel === 'client' ? inventoryItem.clientSalePrice : inventoryItem.customerSalePrice;
            return sum + (pricePerUnit * currentItem.quantity);
        },0);

        const newOrderDocRef = doc(collection(db, 'orders'));
        
        const finalOrderDataForFirestore: {
            customerName: string;
            saleChannel: 'client' | 'customer';
            items: OrderItem[];
            totalSalePrice: number;
            calculatedTotalSalePrice: number;
            totalPurchaseCost: number;
            totalProfit: number;
            deliveryStatus: OrderStatus;
            divisionStatus: OrderDivisionStatus;
            discountAmount?: number;
            createdAt: any; // Firestore serverTimestamp type
            phoneNumber?: string;
            notes?: string;
        } = {
          customerName: orderData.customerName,
          saleChannel: orderData.saleChannel,
          items: updatedOrderItems,
          totalSalePrice: orderData.totalSalePrice,
          calculatedTotalSalePrice,
          totalPurchaseCost,
          totalProfit,
          deliveryStatus: orderData.deliveryStatus,
          divisionStatus: orderData.divisionStatus || 'not_divided',
          // discountAmount is guaranteed to be a number by AddOrderModal
          discountAmount: orderData.discountAmount, 
          createdAt: serverTimestamp(),
        };

        if (orderData.phoneNumber) {
          finalOrderDataForFirestore.phoneNumber = orderData.phoneNumber;
        }
        if (orderData.notes) {
          finalOrderDataForFirestore.notes = orderData.notes;
        }
        
        console.log("Attempting to add order to Firestore. Payload for new order:", JSON.stringify(finalOrderDataForFirestore, null, 2));
        batch.set(newOrderDocRef, finalOrderDataForFirestore);

        updatedOrderItems.forEach(orderItem => {
          if (orderItem.itemId) {
              const itemRef = doc(db, 'items', orderItem.itemId);
              console.log(`Attempting to update stock for item ID: ${orderItem.itemId} by ${-orderItem.quantity} in batch.`);
              batch.update(itemRef, {
                quantityInStock: increment(-orderItem.quantity)
              });
          }
        });

        console.log("Attempting to commit batch for new order and stock updates.");
        await batch.commit();
        console.log("Order added and stock updated successfully in Firestore. Order ID:", newOrderDocRef.id);
        toast({
            title: "نجاح إضافة الطلب",
            description: `تم تسجيل الطلب للعميل "${orderData.customerName}" وتحديث المخزون بنجاح.`,
        });

    } catch (error) {
        console.error("FATAL: Error adding order to Firestore. Details: ", error);
        toast({
          title: "خطأ فادح في إضافة الطلب",
          description: `فشل حفظ الطلب وتحديث المخزون. الخطأ: ${error instanceof Error ? error.message : String(error)}. الرجاء مراجعة كونسول المتصفح وقواعد Firestore وتهيئة Firebase.`,
          variant: "destructive",
        });
    }
  }, [toast]);


  const handleUpdateOrderStatus = useCallback(async (orderId: string, newStatus: OrderStatus) => {
    const lockKey = `status-${orderId}-${newStatus}`;
    if (orderUpdateLockRef.current.has(lockKey)) {
      console.warn(`Update for order ${orderId} to status ${newStatus} already in progress. Skipping.`);
      return;
    }
    orderUpdateLockRef.current.add(lockKey);
    console.log(`handleUpdateOrderStatus called for order ID: ${orderId}, new status: ${newStatus}`);
  
    const orderToUpdate = orders.find(o => o.id === orderId);
    if (!orderToUpdate) {
      console.error(`Order with ID ${orderId} not found for status update.`);
      orderUpdateLockRef.current.delete(lockKey);
      toast({ title: "خطأ", description: `لم يتم العثور على الطلب ${orderId}.`, variant: "destructive" });
      return;
    }
  
    const originalStatus = orderToUpdate.deliveryStatus;
    let itemsNeedStockAdjustment = false;
    let stockAdjustmentFactor = 0;
  
    if (originalStatus !== newStatus) {
      if (newStatus === 'returned' && originalStatus !== 'returned') {
        itemsNeedStockAdjustment = true;
        stockAdjustmentFactor = 1; 
        console.log(`Order ${orderId}: Transitioning to 'returned'. Will restock items.`);
      } else if (newStatus !== 'returned' && originalStatus === 'returned') {
        let canDeductAll = true;
        for (const orderItem of orderToUpdate.items) {
            const currentItem = items.find(i => i.id === orderItem.itemId);
            if (currentItem && currentItem.quantityInStock < orderItem.quantity) {
                canDeductAll = false;
                toast({
                    title: "كمية غير كافية في المخزون",
                    description: `لا يمكن تغيير حالة الطلب ${orderId} من 'راجع' لأن مخزون المنتج ${orderItem.itemName} (${currentItem.quantityInStock}) أقل من كمية الطلب (${orderItem.quantity}).`,
                    variant: "destructive",
                });
                break;
            }
        }
        if (!canDeductAll) {
            orderUpdateLockRef.current.delete(lockKey);
            return; 
        }
        itemsNeedStockAdjustment = true;
        stockAdjustmentFactor = -1; 
        console.log(`Order ${orderId}: Transitioning from 'returned'. Will deduct items from stock.`);
      }
    } else {
      console.log(`Order ${orderId}: No status change (still ${newStatus}). No stock adjustment needed based on status change.`);
    }
  
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', orderId);
    console.log(`Attempting to update order ${orderId} status to ${newStatus} in batch.`);
    batch.update(orderRef, { deliveryStatus: newStatus });
  
    if (itemsNeedStockAdjustment) {
      console.log(`Order ${orderId}: Adjusting stock for ${orderToUpdate.items.length} item types. Factor: ${stockAdjustmentFactor}`);
      for (const orderItem of orderToUpdate.items) {
        if (orderItem.itemId) {
          const itemRef = doc(db, 'items', orderItem.itemId);
          console.log(`Order ${orderId}: Item ${orderItem.itemId} stock adjustment by ${orderItem.quantity * stockAdjustmentFactor} in batch.`);
          batch.update(itemRef, {
            quantityInStock: increment(orderItem.quantity * stockAdjustmentFactor)
          });
        }
      }
    }
    
    console.log(`Attempting to commit batch for order ${orderId} status update.`);
    try {
      await batch.commit();
      console.log(`Order ${orderId} status updated to ${newStatus} and stock adjusted (if needed) successfully in Firestore.`);
      const toastOrderShortId = orderId.substring(0, 6);
      if (stockAdjustmentFactor === 1) {
        toast({
          title: "تم إرجاع المنتجات للمخزون",
          description: `تم إرجاع كميات منتجات الطلب #${toastOrderShortId} إلى المخزون.`,
        });
      } else if (stockAdjustmentFactor === -1) {
        toast({
          title: "تم خصم المنتجات من المخزون",
          description: `تم خصم كميات منتجات الطلب #${toastOrderShortId} من المخزون مجددًا.`,
        });
      }
      // Only a status change toast if no stock adjustment happened
      else if (!itemsNeedStockAdjustment && originalStatus !== newStatus) {
        toast({
          title: "تم تحديث حالة الطلب",
          description: `تم تحديث حالة الطلب #${toastOrderShortId} إلى ${newStatus === 'pending' ? 'قيد التوصيل' : newStatus === 'delivered' ? 'واصل' : 'راجع'}.`
        });
      }
    } catch (error) {
      console.error(`FATAL: Error updating order status for ${orderId} in Firestore. Details: `, error);
      toast({
        title: "خطأ فادح في تحديث حالة الطلب",
        description: `فشل تحديث حالة الطلب والمخزون. الخطأ: ${error instanceof Error ? error.message : String(error)}. الرجاء مراجعة كونسول المتصفح وقواعد Firestore وتهيئة Firebase.`,
        variant: "destructive",
      });
    } finally {
      setTimeout(() => { 
        orderUpdateLockRef.current.delete(lockKey);
      }, 300);
    }
  }, [orders, items, toast]); 
  

  const handleUpdateOrderDivisionStatus = useCallback(async (orderId: string, newDivisionStatus: OrderDivisionStatus) => {
    console.log(`handleUpdateOrderDivisionStatus called for order ID: ${orderId}, new division status: ${newDivisionStatus}`);
    const orderRef = doc(db, 'orders', orderId);
    try {
      console.log(`Attempting to update order ${orderId} division status to ${newDivisionStatus}.`);
      await updateDoc(orderRef, { divisionStatus: newDivisionStatus });
      console.log(`Order ${orderId} division status updated to ${newDivisionStatus} successfully in Firestore.`);
      toast({
          title: "تم تحديث حالة التقسيم",
          description: `تم تحديث حالة تقسيم الطلب #${orderId.substring(0,6)} بنجاح.`
      });
    } catch (error) {
      console.error(`FATAL: Error updating order division status for ${orderId} in Firestore. Details: `, error);
      toast({
        title: "خطأ فادح في تحديث حالة التقسيم",
        description: `فشل تحديث حالة تقسيم الطلب. الخطأ: ${error instanceof Error ? error.message : String(error)}. الرجاء مراجعة كونسول المتصفح وقواعد Firestore وتهيئة Firebase.`,
        variant: "destructive",
      });
    }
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
            <p className="mt-4 text-xl font-semibold text-foreground">جاري تحميل لوحة التحكم والاتصال بقاعدة البيانات...</p>
            <p className="text-sm text-muted-foreground">إذا استغرق الأمر وقتًا طويلاً، تحقق من إعدادات Firebase في الكود وقواعد الأمان في Firestore.</p>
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

