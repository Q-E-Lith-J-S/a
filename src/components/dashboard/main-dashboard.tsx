
'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { Item, Order, OrderStatus, OrderDivisionStatus, ItemFormData, ItemPatchData, OrderEditFormData, Store } from '@/types';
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

interface MainDashboardProps {
  activeStore: Store; // Ensure activeStore is always provided
}

export default function MainDashboard({ activeStore }: MainDashboardProps) {
  const [activeTab, setActiveTab] = useState('items');
  const [items, setItems] = useState<Item[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [isMounted, setIsMounted] = useState(false);
  const { toast } = useToast();
  const orderUpdateLockRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Firestore listener for items, filtered by activeStore.id
  useEffect(() => {
    if (!isMounted || !activeStore.id) return;
    console.log(`Setting up Firestore listener for items in store: ${activeStore.id}...`);
    const itemsCollectionRef = collection(db, 'items');
    const q = query(itemsCollectionRef, where('storeId', '==', activeStore.id), orderBy('createdAt', 'desc'));

    const unsubscribeItems = onSnapshot(q, (snapshot) => {
      console.log(`Firestore items snapshot received for store ${activeStore.id}. Docs count: ${snapshot.docs.length}`);
      const itemsData = snapshot.docs.map(docSnapshot => {
        const data = docSnapshot.data();
        return {
          ...data,
          id: docSnapshot.id,
          storeId: activeStore.id, // ensure storeId is present
          createdAt: (data.createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
        } as Item;
      });
      setItems(itemsData);
      console.log(`Items state updated with ${itemsData.length} items for store ${activeStore.id}.`);
    }, (error) => {
      console.error(`FATAL: Error fetching items for store ${activeStore.id}: `, error);
      toast({
        title: "🔴 فشل فادح في تحميل العناصر!",
        description: `خطأ Firestore: ${(error as Error).message}. تحقق من قواعد الأمان واتصالك.`,
        variant: "destructive",
        duration: 60000, 
      });
    });

    return () => {
      console.log(`Unsubscribing from Firestore items listener for store ${activeStore.id}.`);
      unsubscribeItems();
    }
  }, [isMounted, activeStore.id, toast]);

  // Firestore listener for orders, filtered by activeStore.id
  useEffect(() => {
    if (!isMounted || !activeStore.id) return;
    console.log(`Setting up Firestore listener for orders in store: ${activeStore.id}...`);
    const ordersCollectionRef = collection(db, 'orders');
    const q = query(ordersCollectionRef, where('storeId', '==', activeStore.id), orderBy('createdAt', 'desc'));

    const unsubscribeOrders = onSnapshot(q, (snapshot) => {
      console.log(`Firestore orders snapshot received for store ${activeStore.id}. Docs count: ${snapshot.docs.length}`);
      const ordersData = snapshot.docs.map(docSnapshot => {
        const data = docSnapshot.data();
        return {
          ...data,
          id: docSnapshot.id,
          storeId: activeStore.id, // ensure storeId is present
          createdAt: (data.createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
          divisionStatus: data.divisionStatus || 'not_divided',
        } as Order;
      });
      setOrders(ordersData);
      console.log(`Orders state updated with ${ordersData.length} orders for store ${activeStore.id}.`);
    }, (error) => {
      console.error(`FATAL: Error fetching orders for store ${activeStore.id}: `, error);
      toast({
        title: "🔴 فشل فادح في تحميل الطلبات!",
        description: `خطأ Firestore: ${(error as Error).message}. تحقق من قواعد الأمان واتصالك.`,
        variant: "destructive",
        duration: 60000,
      });
    });
    return () => {
      console.log(`Unsubscribing from Firestore orders listener for store ${activeStore.id}.`);
      unsubscribeOrders();
    }
  }, [isMounted, activeStore.id, toast]);


  const handleAddItem = useCallback(async (itemData: ItemFormData) => {
    if (!activeStore.id) {
        toast({title: "خطأ", description: "لا يوجد متجر نشط لإضافة العنصر إليه.", variant: "destructive"});
        return;
    }
    const itemPayload = {
      ...itemData,
      storeId: activeStore.id, // Add storeId
      createdAt: serverTimestamp(),
    };
    if (itemData.imageUrl === '') delete itemPayload.imageUrl;
    if (itemData.measurements === '') delete itemPayload.measurements;
    if (itemData.notes === '') delete itemPayload.notes;
    
    console.log("Attempting to add item to Firestore. Payload:", JSON.stringify(itemPayload, null, 2));
    try {
      const docRef = await addDoc(collection(db, 'items'), itemPayload);
      console.log("Item added successfully to Firestore. Document ID:", docRef.id);
    } catch (error) {
      console.error("FATAL: Error adding item to Firestore. Details: ", error);
      toast({
        title: "🔴 فشل فادح في إضافة العنصر!",
        description: `خطأ Firestore: ${(error as Error).message}.`,
        variant: "destructive",
        duration: 60000, 
      });
    }
  }, [toast, activeStore.id]);

  const handleEditItem = useCallback(async (itemId: string, itemData: ItemPatchData) => {
    if (!itemId) {
        console.error("Item ID is undefined for edit");
        toast({ title: "خطأ في النظام", description: "معرف العنصر مفقود لمحاولة التعديل.", variant: "destructive" });
        return;
    }
    // storeId should not be editable directly through this function, it's intrinsic to the item.
    const itemRef = doc(db, 'items', itemId);
    
    const patchPayload = {...itemData};
    if (patchPayload.imageUrl === '') patchPayload.imageUrl = undefined; 
    if (patchPayload.measurements === '') patchPayload.measurements = undefined;
    if (patchPayload.notes === '') patchPayload.notes = undefined;

    console.log(`Attempting to edit item in Firestore. Item ID: ${itemId}, Data:`, JSON.stringify(patchPayload, null, 2));
    try {
        await updateDoc(itemRef, patchPayload);
        console.log("Item edited successfully in Firestore. Item ID:", itemId);
    } catch (error) {
        console.error(`FATAL: Error editing item ${itemId} in Firestore. Details: `, error);
        toast({
            title: "🔴 فشل فادح في تعديل العنصر!",
            description: `خطأ Firestore: ${(error as Error).message}.`,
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
    // Orders are already filtered by store, so this check is store-specific
    for (const order of orders) { 
        if (order.items.some(oi => oi.itemId === itemId)) {
            itemInOrder = true;
            break;
        }
    }

    if (itemInOrder) {
        toast({
            title: "لا يمكن حذف العنصر",
            description: "هذا العنصر مستخدم في طلب واحد على الأقل في هذا المتجر. لا يمكن حذفه حاليًا.",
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
            description: `خطأ Firestore: ${(error as Error).message}.`,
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
    } catch (error) {
      console.error("FATAL: Error purchasing item (updating stock in Firestore). Details: ", error);
      toast({
        title: "🔴 فشل شراء العنصر (تحديث المخزون)!",
        description: `خطأ Firestore: ${(error as Error).message}.`,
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
        description: `خطأ Firestore: ${(error as Error).message}.`,
        variant: "destructive",
        duration: 60000,
      });
    }
  }, [toast]);


  const handleAddOrder = useCallback(async (orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalSalePrice' | 'storeId'>) => {
    if (!activeStore.id) {
        toast({title: "خطأ", description: "لا يوجد متجر نشط لإضافة الطلب إليه.", variant: "destructive"});
        return;
    }
    const batch = writeBatch(db);
    const itemIdsInOrder = orderData.items.map(oi => oi.itemId);
    if (itemIdsInOrder.length === 0) {
        toast({ title: "خطأ في الطلب", description: "لا يمكن إنشاء طلب بدون عناصر.", variant: "destructive", duration: 10000 });
        return;
    }

    console.log("handleAddOrder called. Fetching items for validation. Item IDs:", itemIdsInOrder);
    try {
        // Ensure items are fetched from the correct store, though IDs should be unique globally if not careful.
        // Best practice is that AddOrderModal only shows items from the current store.
        const itemsQuery = query(collection(db, 'items'), where('__name__', 'in', itemIdsInOrder), where('storeId', '==', activeStore.id));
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
              const errorMessage = `لم يتم العثور على المنتج ${orderItem.itemName} (ID: ${orderItem.itemId}) في مخزون هذا المتجر.`;
              console.error(errorMessage);
              throw new Error(errorMessage);
          }
          if (inventoryItem.quantityInStock < orderItem.quantity) {
              const errorMessage = `الكمية المطلوبة من ${orderItem.itemName} (${orderItem.quantity}) تتجاوز المتوفر (${inventoryItem.quantityInStock}).`;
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
        
        const finalOrderDataForFirestore = {
          storeId: activeStore.id, // Add storeId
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
          ...(orderData.discountAmount && orderData.discountAmount > 0 && { discountAmount: orderData.discountAmount }),
          ...(orderData.phoneNumber && { phoneNumber: orderData.phoneNumber }),
          ...(orderData.notes && { notes: orderData.notes }),
        };
        
        console.log("Attempting to add order to Firestore. Payload:", JSON.stringify(finalOrderDataForFirestore, null, 2));
        batch.set(newOrderDocRef, finalOrderDataForFirestore); 

        updatedOrderItems.forEach(orderItem => {
          if (orderItem.itemId) {
              const itemRef = doc(db, 'items', orderItem.itemId);
              batch.update(itemRef, {
                quantityInStock: increment(-orderItem.quantity)
              });
          }
        });

        await batch.commit();
        console.log("Order added and stock updated successfully. Order ID:", newOrderDocRef.id);
    } catch (error) {
        console.error("FATAL: Error adding order to Firestore. Details: ", error);
        toast({
          title: "🔴 فشل فادح في إضافة الطلب!",
          description: `خطأ Firestore: ${(error as Error).message}.`,
          variant: "destructive",
          duration: 60000,
        });
    }
  }, [toast, activeStore.id]);


  const handleUpdateOrderStatus = useCallback(async (orderId: string, newStatus: OrderStatus) => {
    if (!activeStore.id) return;
    const lockKey = `status-${orderId}-${newStatus}`;
    if (orderUpdateLockRef.current.has(lockKey)) {
      console.log(`Order status update for ${orderId} to ${newStatus} already in progress.`);
      return;
    }
    orderUpdateLockRef.current.add(lockKey);
  
    const orderToUpdate = orders.find(o => o.id === orderId && o.storeId === activeStore.id);
    if (!orderToUpdate) {
      orderUpdateLockRef.current.delete(lockKey);
      toast({ title: "خطأ", description: `الطلب ${orderId} غير موجود في هذا المتجر.`, variant: "destructive" });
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
            const itemsQuery = query(collection(db, 'items'), where('__name__', 'in', itemIdsInOrder), where('storeId', '==', activeStore.id));
            const itemSnapshots = await getDocs(itemsQuery);
            const inventoryItemsMap = new Map<string, Item>();
            itemSnapshots.forEach(docSnap => {
              inventoryItemsMap.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as Item);
            });

            for (const orderItem of orderToUpdate.items) {
                const currentItem = inventoryItemsMap.get(orderItem.itemId);
                if (!currentItem) { 
                    toast({
                        title: "تحذير: لم يتم العثور على المنتج",
                        description: `المنتج ${orderItem.itemName} (ID: ${orderItem.itemId}) غير موجود. لا يمكن التحقق من المخزون.`,
                        variant: "destructive",
                    });
                    canDeductAll = false; 
                    break;
                } else if (currentItem.quantityInStock < orderItem.quantity) {
                    canDeductAll = false;
                    toast({
                        title: "كمية غير كافية",
                        description: `لا يمكن تغيير حالة الطلب من 'راجع' للمنتج ${orderItem.itemName}. المخزون (${currentItem.quantityInStock}) أقل من كمية الطلب (${orderItem.quantity}).`,
                        variant: "destructive",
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
        toast({ title: "إرجاع للمخزون", description: `تم إرجاع منتجات الطلب #${toastOrderShortId} للمخزون.` });
      } else if (stockAdjustmentFactor === -1) {
        toast({ title: "خصم من المخزون", description: `تم خصم منتجات الطلب #${toastOrderShortId} من المخزون.` });
      }
      else if (!itemsNeedStockAdjustment && originalStatus !== newStatus) {
        toast({ title: "تحديث حالة الطلب", description: `حالة الطلب #${toastOrderShortId} أصبحت ${newStatus === 'pending' ? 'قيد التوصيل' : newStatus === 'delivered' ? 'واصل' : 'راجع'}.` });
      }
    } catch (error) {
      console.error(`FATAL: Error updating order status for ${orderId}. Details: `, error);
      toast({
        title: "🔴 فشل تحديث حالة الطلب!",
        description: `خطأ Firestore: ${(error as Error).message}.`,
        variant: "destructive",
        duration: 60000,
      });
    } finally {
      setTimeout(() => { 
        orderUpdateLockRef.current.delete(lockKey);
      }, 300); 
    }
  }, [orders, toast, activeStore.id]); 
  
  const handleEditOrder = useCallback(async (orderId: string, formData: OrderEditFormData) => {
    if (!activeStore.id) return;
    console.log(`Attempting to edit order ${orderId} in store ${activeStore.id} with data:`, JSON.stringify(formData, null, 2));

    try {
      await runTransaction(db, async (transaction) => {
        const orderRef = doc(db, 'orders', orderId);
        const orderSnapshot = await transaction.get(orderRef);

        if (!orderSnapshot.exists() || orderSnapshot.data()?.storeId !== activeStore.id) {
          throw new Error(`الطلب بالمعرف ${orderId} غير موجود في هذا المتجر.`);
        }
        const currentOrderData = orderSnapshot.data() as Order;
        
        const newStockAdjustments = new Map<string, number>();
        const allItemIds = new Set([...currentOrderData.items.map(i => i.itemId), ...formData.items.map(i => i.itemId)]);

        for (const itemId of allItemIds) {
            const originalItem = currentOrderData.items.find(i => i.itemId === itemId);
            const updatedItem = formData.items.find(i => i.itemId === itemId);
            const originalQuantity = originalItem?.quantity || 0;
            const updatedQuantity = updatedItem?.quantity || 0;
            const diff = originalQuantity - updatedQuantity; 
            if (diff !== 0) newStockAdjustments.set(itemId, diff);
        }

        const itemRefsToFetchDetails: string[] = [];
        newStockAdjustments.forEach((change, itemId) => {
          if (change < 0) itemRefsToFetchDetails.push(itemId);
        });
        
        // Fetch item details needed for validation (outside transaction for reads if possible, but here items are part of it)
        const itemDetailsMap = new Map<string, Item>();
        if (itemRefsToFetchDetails.length > 0) {
            const itemDocs = await Promise.all(itemRefsToFetchDetails.map(id => transaction.get(doc(db, 'items', id))));
            itemDocs.forEach(itemDoc => {
                if(itemDoc.exists() && itemDoc.data()?.storeId === activeStore.id) {
                    itemDetailsMap.set(itemDoc.id, { id: itemDoc.id, ...itemDoc.data() } as Item);
                }
            });
        }


        for (const [itemId, change] of newStockAdjustments.entries()) {
          if (change < 0) { 
            const itemToDeduct = itemDetailsMap.get(itemId) ?? items.find(i => i.id === itemId); // Fallback to state if not in transaction map
            if (!itemToDeduct || itemToDeduct.storeId !== activeStore.id) {
              throw new Error(`المنتج ${itemId} غير موجود في هذا المتجر للخصم.`);
            }
            if (itemToDeduct.quantityInStock < Math.abs(change)) {
              throw new Error(`كمية ${itemToDeduct.name} غير كافية. المطلوب: ${Math.abs(change)}, المتوفر: ${itemToDeduct.quantityInStock}.`);
            }
          }
        }

        let newTotalPurchaseCost = 0;
        formData.items.forEach(item => newTotalPurchaseCost += item.purchasePriceAtSale * item.quantity);
        let newCalculatedTotalSalePrice = 0;
        formData.items.forEach(item => newCalculatedTotalSalePrice += item.priceAtSale * item.quantity);
        
        const newTotalSalePrice = newCalculatedTotalSalePrice - formData.discountAmount;
        const newTotalProfit = newTotalSalePrice - newTotalPurchaseCost;

        const orderUpdatePayload: Partial<Order> = {
          customerName: formData.customerName,
          phoneNumber: formData.phoneNumber,
          notes: formData.notes,
          items: formData.items, 
          discountAmount: formData.discountAmount,
          totalPurchaseCost: newTotalPurchaseCost,
          calculatedTotalSalePrice: newCalculatedTotalSalePrice,
          totalSalePrice: newTotalSalePrice,
          totalProfit: newTotalProfit,
        };
        
        transaction.update(orderRef, orderUpdatePayload);

        newStockAdjustments.forEach((change, itemId) => {
          const itemRef = doc(db, 'items', itemId);
          transaction.update(itemRef, { quantityInStock: increment(change) });
        });
      });

      toast({ title: "تم تعديل الطلب", description: `تم تعديل الطلب #${orderId.substring(0, 6)}.` });
      console.log(`Order ${orderId} edited successfully.`);

    } catch (error) {
      console.error(`FATAL: Error editing order ${orderId}. Details: `, error);
      toast({
        title: "🔴 فشل تعديل الطلب!",
        description: `خطأ: ${(error as Error).message}.`,
        variant: "destructive",
        duration: 60000,
      });
    }
  }, [toast, items, activeStore.id]);


  const handleUpdateOrderDivisionStatus = useCallback(async (orderId: string, newDivisionStatus: OrderDivisionStatus) => {
    if (!activeStore.id) return;
    const orderRef = doc(db, 'orders', orderId);
    // Simple update, no need to check storeId again if order list is already filtered by store
    try {
      await updateDoc(orderRef, { divisionStatus: newDivisionStatus });
      toast({ title: "تحديث حالة التقسيم", description: `تم تحديث حالة تقسيم الطلب #${orderId.substring(0,6)}.` });
    } catch (error) {
      console.error(`FATAL: Error updating order division status for ${orderId}. Details: `, error);
      toast({
        title: "🔴 فشل تحديث حالة التقسيم!",
        description: `خطأ Firestore: ${(error as Error).message}.`,
        variant: "destructive",
        duration: 60000, 
      });
    }
  }, [toast, activeStore.id]);

  const handleDeleteOrder = useCallback(async (orderId: string) => {
    if (!activeStore.id) return;
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', orderId);

    try {
      const orderSnapshot = await getDoc(orderRef);
      if (!orderSnapshot.exists() || orderSnapshot.data()?.storeId !== activeStore.id) {
        toast({ title: "خطأ", description: "الطلب غير موجود في هذا المتجر.", variant: "destructive" });
        return;
      }
      const orderData = orderSnapshot.data() as Order;

      if (orderData.deliveryStatus === 'pending' || orderData.deliveryStatus === 'delivered') {
        orderData.items.forEach(orderItem => {
          if (orderItem.itemId) {
            const itemRef = doc(db, 'items', orderItem.itemId);
            batch.update(itemRef, { quantityInStock: increment(orderItem.quantity) });
          }
        });
      }

      batch.delete(orderRef);
      await batch.commit();
      toast({ title: "تم حذف الطلب", description: `تم حذف الطلب #${orderId.substring(0,6)}.` });
    } catch (error) {
      console.error(`FATAL: Error deleting order ${orderId}. Details: `, error);
      toast({
        title: "🔴 فشل حذف الطلب!",
        description: `خطأ Firestore: ${(error as Error).message}.`,
        variant: "destructive",
        duration: 60000,
      });
    }
  }, [toast, activeStore.id]);

  const inventoryItems = items; // Items are already filtered by storeId

  if (!isMounted || !activeStore) { // Check for activeStore as well
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
            <svg className="animate-spin h-10 w-10 text-primary mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <p className="mt-4 text-xl font-semibold text-foreground">
                { !activeStore ? "الرجاء اختيار أو إنشاء متجر..." : "جاري تحميل لوحة التحكم..." }
            </p>
             <p className="text-sm text-muted-foreground">
                إذا استغرق الأمر وقتًا طويلاً، تأكد من صحة تهيئة Firebase وقواعد الأمان.
            </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 sm:p-6">
      <DashboardHeader activeTab={activeTab} onTabChange={setActiveTab} activeStore={activeStore} />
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
              inventoryItems={inventoryItems}
              onAddOrder={handleAddOrder}
              onEditItem={handleEditItem} 
              onSetStockToZero={handleSetItemStockToZero}
            />
          </TabsContent>
          <TabsContent value="sales">
            <SalesTabContent 
              orders={orders}
              inventoryItems={inventoryItems}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onUpdateOrderDivisionStatus={handleUpdateOrderDivisionStatus}
              onDeleteOrder={handleDeleteOrder}
              onEditOrder={handleEditOrder}
            />
          </TabsContent>
        </Tabs>
      </main>
       {items.length === 0 && activeTab === 'items' && isMounted && (
          <div className="text-center py-10 text-muted-foreground">
            <p className="text-lg">لا توجد عناصر في هذا المتجر بعد.</p>
            <p>قم بإضافة عناصر جديدة لتبدأ.</p>
          </div>
        )}
        {orders.length === 0 && activeTab === 'sales' && isMounted && (
          <div className="text-center py-10 text-muted-foreground">
            <p className="text-lg">لا توجد طلبات مبيعات في هذا المتجر بعد.</p>
            <p>قم بإنشاء طلبات من تبويب المخزون.</p>
          </div>
        )}
    </div>
  );
}
