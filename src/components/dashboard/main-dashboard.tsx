
'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { Item, Order, OrderStatus, OrderDivisionStatus, OrderItem } from '@/types';
import DashboardHeader from './dashboard-header';
import ItemsTabContent from '../items/items-tab-content';
import InventoryTabContent from '../inventory/inventory-tab-content';
import SalesTabContent from '../sales/sales-tab-content';
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase'; // Ensure this path is correct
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
      console.log("Firestore items snapshot received, processing... Docs count:", snapshot.docs.length);
      const itemsData = snapshot.docs.map(docSnapshot => {
        const data = docSnapshot.data();
        return {
          ...data,
          id: docSnapshot.id,
          createdAt: (data.createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
        } as Item;
      });
      setItems(itemsData);
      console.log(`Items state updated with ${itemsData.length} items.`);
      if (itemsData.length === 0 && isMounted) { // Check isMounted again to ensure this runs after initial setup
        console.log("No items found in Firestore after initial load or update.");
      }
    }, (error) => {
      console.error("FATAL: Error fetching items from Firestore in onSnapshot: ", error);
      toast({
        title: "فشل تحميل العناصر من Firestore!",
        description: `خطأ: ${error instanceof Error ? error.message : String(error)}. 
        🔴 تحقق فوراً من: 
        1) **قواعد الأمان (Security Rules)** في لوحة تحكم Firebase -> Firestore Database -> Rules. هل تسمح بالقراءة؟
        2) **ملف تهيئة Firebase** ('src/lib/firebase.ts'). هل القيم صحيحة 100%؟
        3) اتصال الإنترنت.`,
        variant: "destructive",
        duration: 30000, 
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
      console.log("Firestore orders snapshot received, processing... Docs count:", snapshot.docs.length);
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
      console.log(`Orders state updated with ${ordersData.length} orders.`);
       if (ordersData.length === 0 && isMounted) {
        console.log("No orders found in Firestore after initial load or update.");
      }
    }, (error) => {
      console.error("FATAL: Error fetching orders from Firestore in onSnapshot: ", error);
      toast({
        title: "فشل تحميل الطلبات من Firestore!",
        description: `خطأ: ${error instanceof Error ? error.message : String(error)}. 
        🔴 تحقق فوراً من: 
        1) **قواعد الأمان (Security Rules)** في لوحة تحكم Firebase -> Firestore Database -> Rules. هل تسمح بالقراءة؟
        2) **ملف تهيئة Firebase** ('src/lib/firebase.ts'). هل القيم صحيحة 100%؟
        3) اتصال الإنترنت.`,
        variant: "destructive",
        duration: 30000,
      });
    });
    return () => {
      console.log("Unsubscribing from Firestore orders listener.");
      unsubscribeOrders();
    }
  }, [isMounted, toast]);


  const handleAddItem = useCallback(async (itemData: Omit<Item, 'id' | 'createdAt' | 'quantityInStock'>) => {
    const itemPayload: {
      name: string;
      purchasePrice: number;
      clientSalePrice: number;
      customerSalePrice: number;
      quantityInStock: number;
      createdAt: any;
      imageUrl?: string;
      measurements?: string;
      notes?: string;
    } = {
      name: itemData.name,
      purchasePrice: itemData.purchasePrice,
      clientSalePrice: itemData.clientSalePrice,
      customerSalePrice: itemData.customerSalePrice,
      quantityInStock: 0, // Initial stock for a new item definition
      createdAt: serverTimestamp(),
    };

    if (itemData.imageUrl) itemPayload.imageUrl = itemData.imageUrl;
    if (itemData.measurements) itemPayload.measurements = itemData.measurements;
    if (itemData.notes) itemPayload.notes = itemData.notes;
    
    console.log("Attempting to add item to Firestore. Payload:", JSON.stringify(itemPayload, null, 2));
    try {
      const docRef = await addDoc(collection(db, 'items'), itemPayload);
      console.log("Item added successfully to Firestore. Document ID:", docRef.id);
      // Success toast is handled by AddItemModal
    } catch (error) {
      console.error("FATAL: Error adding item to Firestore. Details: ", error);
      toast({
        title: "فشل إضافة العنصر إلى Firestore!",
        description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}.
        🔴 تحقق فوراً من:
        1) **قواعد الأمان (Security Rules)** في لوحة تحكم Firebase -> Firestore Database -> Rules. هل تسمح بالكتابة؟ تأكد أنها صحيحة!
        2) **ملف تهيئة Firebase** ('src/lib/firebase.ts'). هل القيم صحيحة 100%؟
        3) راجع كونسول المتصفح (F12) لمزيد من التفاصيل.`,
        variant: "destructive",
        duration: 30000, 
      });
    }
  }, [toast]);

  const handlePurchaseItem = useCallback(async (itemToPurchase: Item, quantity: number) => {
    if (!itemToPurchase.id) {
      console.error("Item ID is undefined for purchase");
      toast({ title: "خطأ في النظام", description: "معرف العنصر غير موجود لمحاولة الشراء.", variant: "destructive", duration: 10000 });
      return;
    }
    const itemRef = doc(db, 'items', itemToPurchase.id);
    console.log(`Attempting to purchase item (update stock). Item ID: ${itemToPurchase.id}, Quantity: ${quantity}`);
    try {
      await updateDoc(itemRef, {
        quantityInStock: increment(quantity)
      });
      console.log("Item stock updated successfully in Firestore.");
      // Success toast is handled by PurchaseItemModal
    } catch (error) {
      console.error("FATAL: Error purchasing item (updating stock in Firestore). Details: ", error);
      toast({
        title: "فشل شراء العنصر (تحديث المخزون)!",
        description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}.
        🔴 تحقق فوراً من:
        1) **قواعد الأمان (Security Rules)** في لوحة تحكم Firebase. هل تسمح بالكتابة إلى هذا العنصر؟
        2) **ملف تهيئة Firebase** ('src/lib/firebase.ts'). هل القيم صحيحة؟`,
        variant: "destructive",
        duration: 30000,
      });
    }
  }, [toast]);

  const handleAddOrder = useCallback(async (orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalSalePrice'>) => {
    const batch = writeBatch(db);
    const itemIdsInOrder = orderData.items.map(oi => oi.itemId);
    if (itemIdsInOrder.length === 0) {
        toast({ title: "خطأ في الطلب", description: "لا يمكن إنشاء طلب بدون عناصر.", variant: "destructive", duration: 10000 });
        return;
    }

    console.log("handleAddOrder called. Fetching items for validation and cost calculation. Item IDs:", itemIdsInOrder);
    try {
        const itemsQuery = query(collection(db, 'items'), where('__name__', 'in', itemIdsInOrder));
        const itemSnapshots = await getDocs(itemsQuery);
        const inventoryItemsMap = new Map<string, Item>();
        itemSnapshots.forEach(docSnap => {
          inventoryItemsMap.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as Item);
        });
        console.log("Inventory items fetched for order:", inventoryItemsMap.size, "items found.");

        let totalPurchaseCost = 0;
        const updatedOrderItems: OrderItem[] = [];

        for (const orderItem of orderData.items) {
          const inventoryItem = inventoryItemsMap.get(orderItem.itemId);
          if (!inventoryItem) {
              const errorMessage = `لم يتم العثور على المنتج ${orderItem.itemName} (ID: ${orderItem.itemId}) في المخزون لحساب التكلفة. قد يكون تم حذفه.`;
              console.error(errorMessage);
              throw new Error(errorMessage);
          }
          if (inventoryItem.quantityInStock < orderItem.quantity) {
              const errorMessage = `الكمية المطلوبة من ${orderItem.itemName} (${orderItem.quantity}) تتجاوز المتوفر في المخزون (${inventoryItem.quantityInStock}).`;
              console.error(errorMessage);
              throw new Error(errorMessage);
          }
          totalPurchaseCost += inventoryItem.purchasePrice * orderItem.quantity;
          
          const itemForFirestore: Partial<OrderItem> & { itemId: string; itemName: string; quantity: number; priceAtSale: number; purchasePriceAtSale: number; } = {
            itemId: orderItem.itemId,
            itemName: orderItem.itemName,
            quantity: orderItem.quantity,
            priceAtSale: orderItem.priceAtSale,
            purchasePriceAtSale: inventoryItem.purchasePrice,
          };
          if (orderItem.imageUrl) { 
            itemForFirestore.imageUrl = orderItem.imageUrl;
          }
          updatedOrderItems.push(itemForFirestore as OrderItem);
        }
        console.log("Order items processed for Firestore. Total purchase cost calculated:", totalPurchaseCost);

        const totalProfit = orderData.totalSalePrice - totalPurchaseCost;
        
        const calculatedTotalSalePrice = orderData.items.reduce((sum, currentItem) => {
            const inventoryItem = inventoryItemsMap.get(currentItem.itemId);
            if (!inventoryItem) return sum; 
            const pricePerUnit = orderData.saleChannel === 'client' ? inventoryItem.clientSalePrice : inventoryItem.customerSalePrice;
            return sum + (pricePerUnit * currentItem.quantity);
        },0);
        console.log("Calculated total sale price:", calculatedTotalSalePrice, "Total profit:", totalProfit);

        const newOrderDocRef = doc(collection(db, 'orders'));
        
        const finalOrderDataForFirestore: Partial<Order> & {
            customerName: string;
            saleChannel: 'client' | 'customer';
            items: OrderItem[];
            totalSalePrice: number;
            calculatedTotalSalePrice: number;
            totalPurchaseCost: number;
            totalProfit: number;
            deliveryStatus: OrderStatus;
            divisionStatus: OrderDivisionStatus;
            createdAt: any;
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
          createdAt: serverTimestamp(),
        };
        
        if (orderData.discountAmount && orderData.discountAmount > 0) finalOrderDataForFirestore.discountAmount = orderData.discountAmount;
        if (orderData.phoneNumber) finalOrderDataForFirestore.phoneNumber = orderData.phoneNumber;
        if (orderData.notes) finalOrderDataForFirestore.notes = orderData.notes;
        
        console.log("Attempting to add order to Firestore. Payload for new order:", JSON.stringify(finalOrderDataForFirestore, null, 2));
        batch.set(newOrderDocRef, finalOrderDataForFirestore as Order); // Explicit cast might be needed if TS complains

        updatedOrderItems.forEach(orderItem => {
          if (orderItem.itemId) {
              const itemRef = doc(db, 'items', orderItem.itemId);
              console.log(`Attempting to update stock for item ID: ${orderItem.itemId} by ${-orderItem.quantity}`);
              batch.update(itemRef, {
                quantityInStock: increment(-orderItem.quantity)
              });
          }
        });

        await batch.commit();
        console.log("Order added and stock updated successfully in Firestore. Order ID:", newOrderDocRef.id);
        // Success toast is handled by AddOrderModal
    } catch (error) {
        console.error("FATAL: Error adding order to Firestore. Details: ", error);
        toast({
          title: "فشل إضافة الطلب إلى Firestore!",
          description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}.
          🔴 تحقق فوراً من:
          1) **قواعد الأمان (Security Rules)** في لوحة تحكم Firebase. هل تسمح بالكتابة؟
          2) **ملف تهيئة Firebase** ('src/lib/firebase.ts'). هل هو صحيح؟
          3) هل جميع بيانات الطلب صحيحة (لا توجد قيم 'undefined')؟`,
          variant: "destructive",
          duration: 30000,
        });
    }
  }, [toast]);


  const handleUpdateOrderStatus = useCallback(async (orderId: string, newStatus: OrderStatus) => {
    const lockKey = `status-${orderId}-${newStatus}`;
    if (orderUpdateLockRef.current.has(lockKey)) {
      console.log(`Order status update for ${orderId} to ${newStatus} already in progress.`);
      return;
    }
    orderUpdateLockRef.current.add(lockKey);
  
    const orderToUpdate = orders.find(o => o.id === orderId);
    if (!orderToUpdate) {
      orderUpdateLockRef.current.delete(lockKey);
      toast({ title: "خطأ في النظام", description: `لم يتم العثور على الطلب بالمعرف ${orderId} لتحديث حالته.`, variant: "destructive", duration: 10000 });
      return;
    }
  
    const originalStatus = orderToUpdate.deliveryStatus;
    let itemsNeedStockAdjustment = false;
    let stockAdjustmentFactor = 0;
  
    if (originalStatus !== newStatus) {
      if (newStatus === 'returned' && originalStatus !== 'returned') {
        itemsNeedStockAdjustment = true;
        stockAdjustmentFactor = 1; 
      } else if (newStatus !== 'returned' && originalStatus === 'returned') {
        let canDeductAll = true;
        for (const orderItem of orderToUpdate.items) {
            const currentItem = items.find(i => i.id === orderItem.itemId);
            if (!currentItem) { 
                console.warn(`Item ${orderItem.itemName} (ID: ${orderItem.itemId}) not found in local items state. Cannot verify stock for status change from 'returned'. Assuming stock check is not possible / not needed for this item.`);
            } else if (currentItem.quantityInStock < orderItem.quantity) {
                canDeductAll = false;
                toast({
                    title: "كمية غير كافية في المخزون",
                    description: `لا يمكن تغيير حالة الطلب ${orderId.substring(0,6)} من 'راجع' لأن مخزون المنتج ${orderItem.itemName} (${currentItem.quantityInStock}) أقل من كمية الطلب (${orderItem.quantity}).`,
                    variant: "destructive",
                    duration: 10000,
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
      }
    }
  
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', orderId);
    batch.update(orderRef, { deliveryStatus: newStatus });
  
    if (itemsNeedStockAdjustment) {
      for (const orderItem of orderToUpdate.items) {
        if (orderItem.itemId) {
          const itemRef = doc(db, 'items', orderItem.itemId);
          console.log(`Updating stock for item ${orderItem.itemId} by ${orderItem.quantity * stockAdjustmentFactor} due to order status change.`);
          batch.update(itemRef, {
            quantityInStock: increment(orderItem.quantity * stockAdjustmentFactor)
          });
        }
      }
    }
    
    console.log(`Attempting to update order status for ${orderId} to ${newStatus} and adjust stock if needed.`);
    try {
      await batch.commit();
      console.log(`Order status for ${orderId} successfully updated to ${newStatus}. Stock adjusted if necessary.`);
      const toastOrderShortId = orderId.substring(0, 6);
      if (stockAdjustmentFactor === 1) {
        toast({
          title: "تم إرجاع المنتجات للمخزون",
          description: `تم إرجاع كميات منتجات الطلب #${toastOrderShortId} إلى المخزون.`,
          duration: 7000,
        });
      } else if (stockAdjustmentFactor === -1) {
        toast({
          title: "تم خصم المنتجات من المخزون",
          description: `تم خصم كميات منتجات الطلب #${toastOrderShortId} من المخزون مجددًا.`,
          duration: 7000,
        });
      }
      else if (!itemsNeedStockAdjustment && originalStatus !== newStatus) {
        toast({
          title: "تم تحديث حالة الطلب",
          description: `تم تحديث حالة الطلب #${toastOrderShortId} إلى ${newStatus === 'pending' ? 'قيد التوصيل' : newStatus === 'delivered' ? 'واصل' : 'راجع'}.`,
          duration: 7000,
        });
      }
    } catch (error) {
      console.error(`FATAL: Error updating order status for ${orderId} in Firestore. Details: `, error);
      toast({
        title: "فشل تحديث حالة الطلب!",
        description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}.
        🔴 تحقق فوراً من:
        1) **قواعد الأمان (Security Rules)** في لوحة تحكم Firebase.
        2) **ملف تهيئة Firebase** ('src/lib/firebase.ts').`,
        variant: "destructive",
        duration: 30000,
      });
    } finally {
      setTimeout(() => { 
        orderUpdateLockRef.current.delete(lockKey);
      }, 300); 
    }
  }, [orders, items, toast]); 
  

  const handleUpdateOrderDivisionStatus = useCallback(async (orderId: string, newDivisionStatus: OrderDivisionStatus) => {
    const orderRef = doc(db, 'orders', orderId);
    console.log(`Attempting to update order division status for ${orderId} to ${newDivisionStatus}.`);
    try {
      await updateDoc(orderRef, { divisionStatus: newDivisionStatus });
      console.log(`Order division status for ${orderId} successfully updated to ${newDivisionStatus}.`);
      toast({
          title: "تم تحديث حالة التقسيم",
          description: `تم تحديث حالة تقسيم الطلب #${orderId.substring(0,6)} بنجاح.`,
          duration: 7000,
      });
    } catch (error) {
      console.error(`FATAL: Error updating order division status for ${orderId} in Firestore. Details: `, error);
      toast({
        title: "فشل تحديث حالة التقسيم!",
        description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}.
        🔴 تحقق فوراً من:
        1) **قواعد الأمان (Security Rules)** في لوحة تحكم Firebase.
        2) **ملف تهيئة Firebase** ('src/lib/firebase.ts').`,
        variant: "destructive",
        duration: 30000, 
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
            <p className="text-sm text-muted-foreground">إذا استغرق الأمر وقتًا طويلاً، تأكد من صحة **تهيئة Firebase في ملف 'src/lib/firebase.ts'** و **قواعد الأمان في لوحة تحكم Firestore**. </p>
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
    
