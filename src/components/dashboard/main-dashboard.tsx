
'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { Item, Order, OrderStatus, OrderDivisionStatus, OrderItem, ItemFormData, ItemPatchData, OrderEditFormData } from '@/types';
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
  getDocs,
  deleteDoc,
  getDoc,
  runTransaction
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
      if (itemsData.length === 0 && isMounted) { 
        console.log("No items found in Firestore after initial load or update.");
      }
    }, (error) => {
      console.error("FATAL: Error fetching items from Firestore in onSnapshot: ", error);
      toast({
        title: "🔴 فشل فادح في تحميل العناصر!",
        description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}. 
        ‼️ هذا يعني أن التطبيق لا يمكنه قراءة البيانات. تحقق فوراً من:
        1) **قواعد الأمان (Security Rules)** في لوحة تحكم Firebase -> Firestore Database -> Rules. هل تسمح بالقراءة (read) لمجموعة 'items'؟ تأكد أنك ضغطت "Publish" بعد أي تغيير.
        2) **ملف تهيئة Firebase** (ملف 'src/lib/firebase.ts'). هل القيم (apiKey, projectId, إلخ) صحيحة 100% وتطابق مشروعك؟ تأكد من أنك قمت بتسجيل تطبيق ويب في مشروع Firebase هذا وحصلت على قيم التهيئة الصحيحة منه.
        3) هل قمت بإنشاء قاعدة بيانات Firestore في مشروع Firebase هذا؟ (تحقق من Firebase Console -> Firestore Database -> Data) وهل قمت بتسجيل تطبيق ويب في إعدادات المشروع؟
        4) اتصال الإنترنت.`,
        variant: "destructive",
        duration: 60000, 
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
        title: "🔴 فشل فادح في تحميل الطلبات!",
        description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}. 
        ‼️ هذا يعني أن التطبيق لا يمكنه قراءة البيانات. تحقق فوراً من:
        1) **قواعد الأمان (Security Rules)** في لوحة تحكم Firebase -> Firestore Database -> Rules. هل تسمح بالقراءة (read) لمجموعة 'orders'؟ تأكد أنك ضغطت "Publish".
        2) **ملف تهيئة Firebase** (ملف 'src/lib/firebase.ts'). هل القيم (apiKey, projectId, إلخ) صحيحة 100% وتطابق مشروعك؟ هل قمت بتسجيل تطبيق ويب في إعدادات المشروع وحصلت على قيم التهيئة الصحيحة؟
        3) هل قمت بإنشاء قاعدة بيانات Firestore في مشروع Firebase هذا؟ (تحقق من Firebase Console -> Firestore Database -> Data).
        4) اتصال الإنترنت.`,
        variant: "destructive",
        duration: 60000,
      });
    });
    return () => {
      console.log("Unsubscribing from Firestore orders listener.");
      unsubscribeOrders();
    }
  }, [isMounted, toast]);


  const handleAddItem = useCallback(async (itemData: ItemFormData) => {
    const itemPayload = {
      ...itemData, // name, purchasePrice, clientSalePrice, customerSalePrice, quantityInStock
      createdAt: serverTimestamp(),
    };
    if (itemData.imageUrl === '') delete itemPayload.imageUrl;
    if (itemData.measurements === '') delete itemPayload.measurements;
    if (itemData.notes === '') delete itemPayload.notes;
    
    console.log("Attempting to add item to Firestore. Payload:", JSON.stringify(itemPayload, null, 2));
    try {
      const docRef = await addDoc(collection(db, 'items'), itemPayload);
      console.log("Item added successfully to Firestore. Document ID:", docRef.id);
      // Toast is shown by AddItemModal
    } catch (error) {
      console.error("FATAL: Error adding item to Firestore. Details: ", error);
      toast({
        title: "🔴 فشل فادح في إضافة العنصر!",
        description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}.
        ‼️ هذا يعني أن التطبيق لا يمكنه كتابة البيانات. تحقق فوراً من:
        1) **قواعد الأمان (Security Rules)** في لوحة تحكم Firebase (Firestore -> Rules). هل تسمح بالكتابة (write/create) لمجموعة 'items'؟ تأكد أنك ضغطت "Publish".
        2) **ملف تهيئة Firebase** (ملف 'src/lib/firebase.ts'). هل القيم (apiKey, projectId, إلخ) صحيحة 100% وتطابق مشروعك؟ وهل قمت بتسجيل تطبيق ويب في إعدادات المشروع وحصلت على القيم الصحيحة؟
        3) هل قمت بإنشاء قاعدة بيانات Firestore في مشروع Firebase هذا؟
        4) اتصال الإنترنت.`,
        variant: "destructive",
        duration: 60000, 
      });
    }
  }, [toast]);

  const handleEditItem = useCallback(async (itemId: string, itemData: ItemPatchData) => {
    if (!itemId) {
        console.error("Item ID is undefined for edit");
        toast({ title: "خطأ في النظام", description: "معرف العنصر مفقود لمحاولة التعديل.", variant: "destructive" });
        return;
    }
    const itemRef = doc(db, 'items', itemId);
    
    const patchPayload = {...itemData};
    if (patchPayload.imageUrl === '') patchPayload.imageUrl = undefined; // Use undefined to remove field
    if (patchPayload.measurements === '') patchPayload.measurements = undefined;
    if (patchPayload.notes === '') patchPayload.notes = undefined;

    console.log(`Attempting to edit item in Firestore. Item ID: ${itemId}, Data:`, JSON.stringify(patchPayload, null, 2));
    try {
        await updateDoc(itemRef, patchPayload);
        console.log("Item edited successfully in Firestore. Item ID:", itemId);
        // Toast is shown by EditItemModal
    } catch (error) {
        console.error(`FATAL: Error editing item ${itemId} in Firestore. Details: `, error);
        toast({
            title: "🔴 فشل فادح في تعديل العنصر!",
            description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}. 
            ‼️ تحقق من: 1) قواعد الأمان (هل تسمح بـ update؟). 2) ملف تهيئة Firebase. 3) اتصالك بالإنترنت.`,
            variant: "destructive",
            duration: 60000,
        });
    }
  }, [toast]);

  const handleDeleteItem = useCallback(async (itemId: string) => {
    if (!itemId) {
        console.error("Item ID is undefined for delete");
        toast({ title: "خطأ في النظام", description: "معرف العنصر مفقود لمحاولة الحذف.", variant: "destructive" });
        return;
    }
    const itemRef = doc(db, 'items', itemId);
    console.log(`Attempting to delete item from Firestore. Item ID: ${itemId}`);

    let itemInOrder = false;
    for (const order of orders) {
        if (order.items.some(oi => oi.itemId === itemId)) {
            itemInOrder = true;
            break;
        }
    }

    if (itemInOrder) {
        toast({
            title: "لا يمكن حذف العنصر",
            description: "هذا العنصر مستخدم في طلب واحد على الأقل. لا يمكن حذفه حاليًا.",
            variant: "destructive",
            duration: 10000,
        });
        return;
    }

    try {
        await deleteDoc(itemRef);
        console.log("Item deleted successfully from Firestore. Item ID:", itemId);
        toast({
            title: "تم حذف العنصر",
            description: "تم حذف العنصر بنجاح من النظام.",
        });
    } catch (error) {
        console.error(`FATAL: Error deleting item ${itemId} from Firestore. Details: `, error);
        toast({
            title: "🔴 فشل فادح في حذف العنصر!",
            description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}. 
            ‼️ تحقق من: 1) قواعد الأمان (هل تسمح بـ delete؟). 2) ملف تهيئة Firebase. 3) اتصالك بالإنترنت.`,
            variant: "destructive",
            duration: 60000,
        });
    }
  }, [toast, orders]);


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
      // Toast is shown by PurchaseItemModal
    } catch (error) {
      console.error("FATAL: Error purchasing item (updating stock in Firestore). Details: ", error);
      toast({
        title: "🔴 فشل شراء العنصر (تحديث المخزون)!",
        description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}.
        ‼️ تحقق من: 1) قواعد الأمان (هل تسمح بـ update؟). 2) ملف تهيئة Firebase. 3) اتصالك بالإنترنت.`,
        variant: "destructive",
        duration: 60000,
      });
    }
  }, [toast]);
  
  const handleSetItemStockToZero = useCallback(async (itemId: string) => {
    if (!itemId) {
      toast({ title: "خطأ في النظام", description: "معرف العنصر مفقود لمحاولة تصفير الكمية.", variant: "destructive" });
      return;
    }
    const itemRef = doc(db, 'items', itemId);
    try {
      await updateDoc(itemRef, { quantityInStock: 0 });
      toast({
        title: "تم إزالة المنتج من المخزون",
        description: "تم تعيين كمية المنتج إلى صفر. لم يعد يظهر في قائمة المخزون.",
      });
    } catch (error) {
      console.error(`FATAL: Error setting stock to zero for item ${itemId}. Details: `, error);
      toast({
        title: "🔴 فشل تصفير كمية المخزون!",
        description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}. تحقق من قواعد الأمان وملف التهيئة.`,
        variant: "destructive",
        duration: 60000,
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

        const calculatedTotalSalePrice = updatedOrderItems.reduce((sum, currentItem) => {
            return sum + (currentItem.priceAtSale * currentItem.quantity);
        },0);
        
        const finalTotalSalePrice = orderData.totalSalePrice;
        const totalProfit = finalTotalSalePrice - totalPurchaseCost;
        
        console.log("Calculated subtotal:", calculatedTotalSalePrice, "Final total sale price:", finalTotalSalePrice, "Total profit:", totalProfit);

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
          totalSalePrice: finalTotalSalePrice,
          calculatedTotalSalePrice: calculatedTotalSalePrice,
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
        batch.set(newOrderDocRef, finalOrderDataForFirestore as Order); 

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
        // Toast is shown by AddOrderModal
    } catch (error) {
        console.error("FATAL: Error adding order to Firestore. Details: ", error);
        toast({
          title: "🔴 فشل فادح في إضافة الطلب!",
          description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}.
          ‼️ تحقق من: 1) قواعد الأمان (هل تسمح بـ set/update؟). 2) ملف تهيئة Firebase. 3) اتصالك بالإنترنت.`,
          variant: "destructive",
          duration: 60000,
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
        const itemIdsInOrder = orderToUpdate.items.map(oi => oi.itemId);
        if (itemIdsInOrder.length > 0) {
            const itemsQuery = query(collection(db, 'items'), where('__name__', 'in', itemIdsInOrder));
            const itemSnapshots = await getDocs(itemsQuery);
            const inventoryItemsMap = new Map<string, Item>();
            itemSnapshots.forEach(docSnap => {
              inventoryItemsMap.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as Item);
            });

            for (const orderItem of orderToUpdate.items) {
                const currentItem = inventoryItemsMap.get(orderItem.itemId);
                if (!currentItem) { 
                    console.warn(`Item ${orderItem.itemName} (ID: ${orderItem.itemId}) not found in Firestore. Cannot verify stock for status change from 'returned'.`);
                    toast({
                        title: "تحذير: لم يتم العثور على المنتج",
                        description: `لم يتم العثور على المنتج ${orderItem.itemName} (ID: ${orderItem.itemId}) في قاعدة البيانات. لا يمكن التحقق من المخزون لهذا المنتج.`,
                        variant: "destructive",
                        duration: 10000,
                    });
                    canDeductAll = false; 
                    break;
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
        title: "🔴 فشل تحديث حالة الطلب!",
        description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}. 
        ‼️ تحقق من: 1) قواعد الأمان (هل تسمح بـ update؟). 2) ملف تهيئة Firebase. 3) اتصالك بالإنترنت.`,
        variant: "destructive",
        duration: 60000,
      });
    } finally {
      setTimeout(() => { 
        orderUpdateLockRef.current.delete(lockKey);
      }, 300); 
    }
  }, [orders, toast]); 
  
  const handleEditOrder = useCallback(async (orderId: string, formData: OrderEditFormData) => {
    console.log(`Attempting to edit order ${orderId} with data:`, JSON.stringify(formData, null, 2));

    try {
      await runTransaction(db, async (transaction) => {
        const orderRef = doc(db, 'orders', orderId);
        const orderSnapshot = await transaction.get(orderRef);

        if (!orderSnapshot.exists()) {
          throw new Error(`الطلب بالمعرف ${orderId} غير موجود.`);
        }
        const currentOrderData = orderSnapshot.data() as Order;

        // --- 1. Calculate Stock Adjustments ---
        const stockAdjustments = new Map<string, number>(); // itemId -> quantityChange (positive to add to stock, negative to remove)

        // Items in original order: if quantity reduced or item removed, add back to stock
        currentOrderData.items.forEach(originalItem => {
          const updatedItem = formData.items.find(newItem => newItem.itemId === originalItem.itemId);
          if (updatedItem) { // Item still exists, check quantity change
            const quantityDiff = originalItem.quantity - updatedItem.quantity; // Positive if qty reduced, negative if increased
            if (quantityDiff !== 0) {
              stockAdjustments.set(originalItem.itemId, (stockAdjustments.get(originalItem.itemId) || 0) + quantityDiff);
            }
          } else { // Item removed from order
            stockAdjustments.set(originalItem.itemId, (stockAdjustments.get(originalItem.itemId) || 0) + originalItem.quantity);
          }
        });

        // New items added to order: remove from stock
        formData.items.forEach(updatedItem => {
          if (!currentOrderData.items.some(originalItem => originalItem.itemId === updatedItem.itemId)) {
            // This is a new item added to the order
            stockAdjustments.set(updatedItem.itemId, (stockAdjustments.get(updatedItem.itemId) || 0) - updatedItem.quantity);
          } else {
            // If item existed, and quantity increased, this was handled above as a negative quantityDiff
            // No, this logic is slightly off. If it existed and quantity increased, newQuant - oldQuant = positive, we need to deduct this.
            // Let's re-evaluate the stock adjustment logic to be clearer.
          }
        });
        
        // Corrected Stock Adjustment Logic:
        const newStockAdjustments = new Map<string, number>();
        const allItemIds = new Set([...currentOrderData.items.map(i => i.itemId), ...formData.items.map(i => i.itemId)]);

        for (const itemId of allItemIds) {
            const originalItem = currentOrderData.items.find(i => i.itemId === itemId);
            const updatedItem = formData.items.find(i => i.itemId === itemId);

            const originalQuantity = originalItem?.quantity || 0;
            const updatedQuantity = updatedItem?.quantity || 0;
            const diff = originalQuantity - updatedQuantity; // Positive: return to stock, Negative: take from stock

            if (diff !== 0) {
                 newStockAdjustments.set(itemId, diff);
            }
        }


        // --- 2. Fetch current stock for items needing deduction & Validate Stock ---
        const itemRefsToFetch: string[] = [];
        newStockAdjustments.forEach((change, itemId) => {
          if (change < 0) { // Needs deduction from stock
            itemRefsToFetch.push(itemId);
          }
        });

        const currentInventoryItems = new Map<string, Item>();
        if (itemRefsToFetch.length > 0) {
          const itemsQuery = query(collection(db, 'items'), where('__name__', 'in', itemRefsToFetch));
          const itemSnapshots = await getDocs(itemsQuery); // Use getDocs directly as this is outside transaction for reads on items
          itemSnapshots.forEach(docSnap => {
            currentInventoryItems.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as Item);
          });
        }
        
        for (const [itemId, change] of newStockAdjustments.entries()) {
          if (change < 0) { // Quantity to deduct
            const itemToDeduct = currentInventoryItems.get(itemId);
            if (!itemToDeduct) {
              throw new Error(`المنتج بالمعرف ${itemId} غير موجود في المخزون للخصم.`);
            }
            if (itemToDeduct.quantityInStock < Math.abs(change)) {
              throw new Error(`كمية غير كافية في المخزون للمنتج ${itemToDeduct.name}. المطلوب: ${Math.abs(change)}, المتوفر: ${itemToDeduct.quantityInStock}.`);
            }
          }
        }

        // --- 3. Recalculate Financials for the Order ---
        let newTotalPurchaseCost = 0;
        formData.items.forEach(item => {
          // purchasePriceAtSale is already on the item, reflecting its cost when added/sold
          newTotalPurchaseCost += item.purchasePriceAtSale * item.quantity;
        });

        let newCalculatedTotalSalePrice = 0;
        formData.items.forEach(item => {
          // priceAtSale is already on the item
          newCalculatedTotalSalePrice += item.priceAtSale * item.quantity;
        });
        
        const newTotalSalePrice = newCalculatedTotalSalePrice - formData.discountAmount;
        const newTotalProfit = newTotalSalePrice - newTotalPurchaseCost;

        // --- 4. Prepare Order Update Payload ---
        const orderUpdatePayload: Partial<Order> = {
          customerName: formData.customerName,
          phoneNumber: formData.phoneNumber,
          notes: formData.notes,
          items: formData.items, // The new list of items
          discountAmount: formData.discountAmount,
          totalPurchaseCost: newTotalPurchaseCost,
          calculatedTotalSalePrice: newCalculatedTotalSalePrice,
          totalSalePrice: newTotalSalePrice,
          totalProfit: newTotalProfit,
        };
        
        console.log("Order update payload within transaction:", orderUpdatePayload);
        transaction.update(orderRef, orderUpdatePayload);

        // --- 5. Apply Stock Adjustments ---
        newStockAdjustments.forEach((change, itemId) => {
          const itemRef = doc(db, 'items', itemId);
          transaction.update(itemRef, { quantityInStock: increment(change) });
          console.log(`Stock for item ${itemId} adjusted by ${change}`);
        });
      });

      toast({
        title: "تم تعديل الطلب بنجاح",
        description: `تم تعديل تفاصيل الطلب #${orderId.substring(0, 6)} وتحديث المخزون.`,
      });
      console.log(`Order ${orderId} edited successfully.`);

    } catch (error) {
      console.error(`FATAL: Error editing order ${orderId} in Firestore or transaction failed. Details: `, error);
      toast({
        title: "🔴 فشل فادح في تعديل الطلب!",
        description: `خطأ: ${error instanceof Error ? error.message : String(error)}. 
        ‼️ تحقق من: 1) قواعد الأمان (هل تسمح بـ update؟). 2) ملف تهيئة Firebase. 3) اتصالك بالإنترنت. 4) توفر الكميات في المخزون.`,
        variant: "destructive",
        duration: 60000,
      });
    }
  }, [toast, items]);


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
        title: "🔴 فشل تحديث حالة التقسيم!",
        description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}. 
        ‼️ تحقق من: 1) قواعد الأمان (هل تسمح بـ update؟). 2) ملف تهيئة Firebase. 3) اتصالك بالإنترنت.`,
        variant: "destructive",
        duration: 60000, 
      });
    }
  }, [toast]);

  const handleDeleteOrder = useCallback(async (orderId: string) => {
    if (!orderId) {
      toast({ title: "خطأ في النظام", description: "معرف الطلب مفقود لمحاولة الحذف.", variant: "destructive" });
      return;
    }
    console.log(`Attempting to delete order ${orderId}.`);

    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', orderId);

    try {
      const orderSnapshot = await getDoc(orderRef);
      if (!orderSnapshot.exists()) {
        toast({ title: "خطأ", description: "لم يتم العثور على الطلب.", variant: "destructive" });
        return;
      }
      const orderData = orderSnapshot.data() as Order;

      if (orderData.deliveryStatus === 'pending' || orderData.deliveryStatus === 'delivered') {
        orderData.items.forEach(orderItem => {
          if (orderItem.itemId) {
            const itemRef = doc(db, 'items', orderItem.itemId);
            batch.update(itemRef, { quantityInStock: increment(orderItem.quantity) });
            console.log(`Stock for item ${orderItem.itemId} will be incremented by ${orderItem.quantity} due to order deletion.`);
          }
        });
      }

      batch.delete(orderRef);
      await batch.commit();

      toast({
        title: "تم حذف الطلب",
        description: `تم حذف الطلب #${orderId.substring(0,6)} بنجاح. تم تعديل المخزون إذا لزم الأمر.`,
      });
      console.log(`Order ${orderId} deleted successfully. Stock adjusted if needed.`);

    } catch (error) {
      console.error(`FATAL: Error deleting order ${orderId} from Firestore. Details: `, error);
      toast({
        title: "🔴 فشل فادح في حذف الطلب!",
        description: `خطأ Firestore: ${error instanceof Error ? error.message : String(error)}. 
        ‼️ تحقق من: 1) قواعد الأمان (هل تسمح بـ delete/update؟). 2) ملف تهيئة Firebase. 3) اتصالك بالإنترنت.`,
        variant: "destructive",
        duration: 60000,
      });
    }
  }, [toast]);

  const inventoryItems = items.filter(item => item.quantityInStock > 0 || items.some(i => i.id === item.id && i.quantityInStock <= 0)); // Keep all items for selection, stock check happens server-side

  if (!isMounted) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
            <svg className="animate-spin h-10 w-10 text-primary mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <p className="mt-4 text-xl font-semibold text-foreground">جاري تحميل لوحة التحكم والاتصال بقاعدة البيانات...</p>
            <p className="text-sm text-muted-foreground">
                إذا استغرق الأمر وقتًا طويلاً، تأكد من صحة **تهيئة Firebase في ملف 'src/lib/firebase.ts'** 
                (خاصة apiKey, projectId) ومن **قواعد الأمان في لوحة تحكم Firebase Firestore** (هل تسمح بالقراءة والكتابة؟ وهل ضغطت "Publish"؟).
                وأيضًا، تأكد أنك قمت **بإنشاء قاعدة بيانات Firestore** في مشروعك على Firebase، و**سجلت تطبيق ويب** في إعدادات المشروع وحصلت على قيم التهيئة منه.
            </p>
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
            <ItemsTabContent 
              items={items} 
              onAddItem={handleAddItem} 
              onPurchaseItem={handlePurchaseItem}
              onEditItem={handleEditItem}
              onDeleteItem={handleDeleteItem}
            />
          </TabsContent>
          <TabsContent value="inventory">
            <InventoryTabContent 
              inventoryItems={items} // Pass all items, card will filter visually if needed or rely on edit logic
              onAddOrder={handleAddOrder}
              onEditItem={handleEditItem} // Use the main item editor
              onSetStockToZero={handleSetItemStockToZero}
            />
          </TabsContent>
          <TabsContent value="sales">
            <SalesTabContent 
              orders={orders}
              inventoryItems={items} // Pass all items for use in EditOrderModal
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onUpdateOrderDivisionStatus={handleUpdateOrderDivisionStatus}
              onDeleteOrder={handleDeleteOrder}
              onEditOrder={handleEditOrder}
            />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

