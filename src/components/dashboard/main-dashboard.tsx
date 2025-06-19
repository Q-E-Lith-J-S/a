
'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { Item, Order, OrderStatus, OrderDivisionStatus, ItemFormData, ItemPatchData, OrderEditFormData, Store, Customer, CustomerFormData, CustomerPatchData, StoreMemberPermissions, CustomerTransaction, CustomerTransactionFormData, OrderItem, CustomerTransactionStatus } from '@/types';
import DashboardHeader from './dashboard-header';
import ItemsTabContent from '../items/items-tab-content';
import InventoryTabContent from '../inventory/inventory-tab-content';
import SalesTabContent from '../sales/sales-tab-content';
import CustomersTabContent from '../customers/CustomersTabContent';
import AddCustomerTransactionModal from '../customers/AddCustomerTransactionModal';
import CustomerDetailsModal from '../customers/CustomerDetailsModal'; 
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext'; 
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
  runTransaction,
  deleteField 
} from 'firebase/firestore';
import { AlertCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';

interface MainDashboardProps {
  activeStore: Store; 
}

export default function MainDashboard({ activeStore }: MainDashboardProps) {
  const { currentUserPermissions, user } = useAuth(); 
  const [activeTab, setActiveTab] = useState('items');
  const [items, setItems] = useState<Item[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isMounted, setIsMounted] = useState(false);
  const { toast } = useToast();
  const orderUpdateLockRef = useRef<Set<string>>(new Set());

  const [isAddTransactionModalOpen, setIsAddTransactionModalOpen] = useState(false);
  const [selectedCustomerForTransaction, setSelectedCustomerForTransaction] = useState<Customer | null>(null);

  const [isCustomerDetailsModalOpen, setIsCustomerDetailsModalOpen] = useState(false);
  const [selectedCustomerForDetails, setSelectedCustomerForDetails] = useState<Customer | null>(null);
  const [customerTransactionsList, setCustomerTransactionsList] = useState<CustomerTransaction[]>([]);
  const [customerOrdersAsClientList, setCustomerOrdersAsClientList] = useState<Order[]>([]);
  const [isLoadingCustomerDetails, setIsLoadingCustomerDetails] = useState(false);


  useEffect(() => {
    setIsMounted(true);
    if (currentUserPermissions) {
      if (currentUserPermissions.canViewItems) setActiveTab('items');
      else if (currentUserPermissions.canViewInventory) setActiveTab('inventory');
      else if (currentUserPermissions.canViewSales) setActiveTab('sales');
      else if (currentUserPermissions.canViewCustomers) setActiveTab('customers');
      else setActiveTab(''); 
    }
  }, [currentUserPermissions]);

  useEffect(() => {
    if (!isMounted || !activeStore.id || !(currentUserPermissions?.canViewItems || currentUserPermissions?.canViewInventory)) return; 
    const itemsCollectionRef = collection(db, 'items');
    const q = query(itemsCollectionRef, where('storeId', '==', activeStore.id), orderBy('createdAt', 'desc'));
    const unsubscribeItems = onSnapshot(q, (snapshot) => {
      const itemsData = snapshot.docs.map(docSnapshot => ({
        ...docSnapshot.data(),
        id: docSnapshot.id,
        storeId: activeStore.id, 
        createdAt: (docSnapshot.data().createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
      } as Item));
      setItems(itemsData);
    }, (error) => {
      console.error(`FATAL: Error fetching items for store ${activeStore.id}: `, error);
      toast({ title: "🔴 فشل فادح في تحميل العناصر!", description: `خطأ Firestore: ${(error as Error).message}. تحقق من قواعد الأمان واتصالك.`, variant: "destructive", duration: 60000 });
    });
    return () => unsubscribeItems();
  }, [isMounted, activeStore.id, toast, currentUserPermissions]);

  useEffect(() => {
    if (!isMounted || !activeStore.id || !currentUserPermissions?.canViewSales) return; 
    const ordersCollectionRef = collection(db, 'orders');
    const q = query(ordersCollectionRef, where('storeId', '==', activeStore.id), orderBy('createdAt', 'desc'));
    const unsubscribeOrders = onSnapshot(q, (snapshot) => {
      const ordersData = snapshot.docs.map(docSnapshot => ({
        ...docSnapshot.data(),
        id: docSnapshot.id,
        storeId: activeStore.id, 
        createdAt: (docSnapshot.data().createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
        divisionStatus: docSnapshot.data().divisionStatus || 'not_divided',
      } as Order));
      setOrders(ordersData);
    }, (error) => {
      console.error(`FATAL: Error fetching orders for store ${activeStore.id}: `, error);
      toast({ title: "🔴 فشل فادح في تحميل الطلبات!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    });
    return () => unsubscribeOrders();
  }, [isMounted, activeStore.id, toast, currentUserPermissions]);

  useEffect(() => {
    if (!isMounted || !activeStore.id || !currentUserPermissions?.canViewCustomers) return; 
    const customersCollectionRef = collection(db, 'customers');
    const q = query(customersCollectionRef, where('storeId', '==', activeStore.id), orderBy('createdAt', 'desc'));
    const unsubscribeCustomers = onSnapshot(q, (snapshot) => {
      const customersData = snapshot.docs.map(docSnapshot => ({
        ...docSnapshot.data(),
        id: docSnapshot.id,
        storeId: activeStore.id, 
        createdAt: (docSnapshot.data().createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
        updatedAt: (docSnapshot.data().updatedAt as Timestamp)?.toDate().toISOString(),
        lastTransactionDate: (docSnapshot.data().lastTransactionDate as Timestamp)?.toDate().toISOString(),
      } as Customer));
      setCustomers(customersData);
    }, (error) => {
      console.error(`FATAL: Error fetching customers for store ${activeStore.id}: `, error);
      toast({ title: "🔴 فشل فادح في تحميل العملاء!", description: `خطأ Firestore: ${(error as Error).message}. تحقق من قواعد الأمان والفهارس.`, variant: "destructive", duration: 60000 });
    });
    return () => unsubscribeCustomers();
  }, [isMounted, activeStore.id, toast, currentUserPermissions]);


  const handleAddItem = useCallback(async (itemData: ItemFormData) => {
    if (!activeStore.id) {
        toast({title: "خطأ", description: "لا يوجد متجر نشط لإضافة العنصر إليه.", variant: "destructive"});
        return;
    }
    const itemPayload: Record<string, any> = { ...itemData, storeId: activeStore.id, quantityInStock: 0, createdAt: serverTimestamp() };
    
    itemPayload.imageUrl = itemData.imageUrl?.trim() ? itemData.imageUrl.trim() : deleteField();
    itemPayload.measurements = itemData.measurements?.trim() ? itemData.measurements.trim() : deleteField();
    itemPayload.notes = itemData.notes?.trim() ? itemData.notes.trim() : deleteField();
    
    Object.keys(itemPayload).forEach(key => { 
        if (itemPayload[key] === undefined) {
             itemPayload[key] = deleteField();
        }
    });

    try {
      await addDoc(collection(db, 'items'), itemPayload);
    } catch (error) {
      console.error("FATAL: Error adding item: ", error);
      toast({ title: "🔴 فشل إضافة العنصر!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, activeStore.id]);

  const handleEditItem = useCallback(async (itemId: string, itemData: ItemPatchData) => {
    if (!itemId) {
        toast({ title: "خطأ في النظام", description: "معرف العنصر مفقود.", variant: "destructive" });
        return;
    }
    const itemRef = doc(db, 'items', itemId);
    const patchPayload: Record<string, any> = {...itemData};
    
    patchPayload.imageUrl = itemData.imageUrl === '' ? deleteField() : (itemData.imageUrl || undefined);
    patchPayload.measurements = itemData.measurements === '' ? deleteField() : (itemData.measurements || undefined);
    patchPayload.notes = itemData.notes === '' ? deleteField() : (itemData.notes || undefined);

    Object.keys(patchPayload).forEach(key => {
        if (patchPayload[key] === undefined) {
            delete patchPayload[key]; 
        }
    });
    
    if (itemData.hasOwnProperty('imageUrl') && itemData.imageUrl === '') patchPayload.imageUrl = deleteField();
    if (itemData.hasOwnProperty('measurements') && itemData.measurements === '') patchPayload.measurements = deleteField();
    if (itemData.hasOwnProperty('notes') && itemData.notes === '') patchPayload.notes = deleteField();


    try {
        await updateDoc(itemRef, patchPayload);
    } catch (error) {
        console.error(`FATAL: Error editing item ${itemId}: `, error);
        toast({ title: "🔴 فشل تعديل العنصر!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast]);

  const handleDeleteItem = useCallback(async (itemId: string) => {
    if (!itemId) {
        toast({ title: "خطأ في النظام", description: "معرف العنصر مفقود.", variant: "destructive" });
        return;
    }
    const itemRef = doc(db, 'items', itemId);
    let itemInOrder = false;
    for (const order of orders) { 
        if (order.items.some(oi => !oi.isCustom && oi.itemId === itemId)) { 
            itemInOrder = true;
            break;
        }
    }
    if (itemInOrder) {
        toast({ title: "لا يمكن حذف العنصر", description: "هذا العنصر مستخدم في طلب واحد على الأقل.", variant: "destructive", duration: 10000 });
        return;
    }
    try {
        await deleteDoc(itemRef);
        toast({ title: "تم حذف العنصر", description: "تم حذف العنصر بنجاح." });
    } catch (error) {
        console.error(`FATAL: Error deleting item ${itemId}: `, error);
        toast({ title: "🔴 فشل حذف العنصر!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, orders]);

  const handlePurchaseItem = useCallback(async (itemToPurchase: Item, quantity: number) => {
    if (!itemToPurchase.id) {
      toast({ title: "خطأ في النظام", description: "معرف العنصر غير موجود.", variant: "destructive", duration: 10000 });
      return;
    }
    const itemRef = doc(db, 'items', itemToPurchase.id);
    try {
      await updateDoc(itemRef, { quantityInStock: increment(quantity) });
    } catch (error) {
      console.error("FATAL: Error purchasing item: ", error);
      toast({ title: "🔴 فشل شراء العنصر!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast]);
  
  const handleSetItemStockToZero = useCallback(async (itemId: string) => {
    if (!itemId) {
      toast({ title: "خطأ في النظام", description: "معرف العنصر مفقود.", variant: "destructive" });
      return;
    }
    const itemRef = doc(db, 'items', itemId);
    try {
      await updateDoc(itemRef, { quantityInStock: 0 });
      toast({ title: "تم إزالة المنتج من المخزون", description: "تم تعيين كمية المنتج إلى صفر." });
    } catch (error) {
      console.error(`FATAL: Error setting stock to zero for item ${itemId}: `, error);
      toast({ title: "🔴 فشل تصفير المخزون!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast]);

  const handleAddOrder = useCallback(async (
    orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalItemSalePrice' | 'storeId'>
  ) => {
    if (!activeStore.id) {
        toast({title: "خطأ", description: "لا يوجد متجر نشط لإضافة الطلب إليه.", variant: "destructive"});
        return;
    }
    if (!orderData.finalBuyerName) { 
        toast({title: "خطأ في الإدخال", description: "يجب إدخال اسم مستلم الطلب النهائي.", variant: "destructive"});
        return;
    }

    const batch = writeBatch(db);
    const inventoryItemIdsInOrder = orderData.items.filter(oi => !oi.isCustom && oi.itemId).map(oi => oi.itemId as string);
    
    if (orderData.items.length === 0) {
        toast({ title: "خطأ في الطلب", description: "لا يمكن إنشاء طلب بدون عناصر.", variant: "destructive", duration: 10000 });
        return;
    }

    try {
        const inventoryItemsMap = new Map<string, Item>();
        if (inventoryItemIdsInOrder.length > 0) {
            const itemsQuery = query(collection(db, 'items'), where('__name__', 'in', inventoryItemIdsInOrder), where('storeId', '==', activeStore.id));
            const itemSnapshots = await getDocs(itemsQuery);
            itemSnapshots.forEach(docSnap => inventoryItemsMap.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as Item));
        }

        let calculatedTotalItemSalePrice = 0;
        let totalPurchaseCost = 0;
        const updatedOrderItems: OrderItem[] = [];

        for (const orderItem of orderData.items) {
          calculatedTotalItemSalePrice += orderItem.priceAtSale * orderItem.quantity;
          
          if (orderItem.isCustom || !orderItem.itemId) { 
             totalPurchaseCost += orderItem.purchasePriceAtSale * orderItem.quantity;
             updatedOrderItems.push({
                itemName: orderItem.itemName,
                quantity: orderItem.quantity,
                priceAtSale: orderItem.priceAtSale,
                purchasePriceAtSale: orderItem.purchasePriceAtSale,
                isCustom: true,
            });
          } else { 
            const inventoryItem = inventoryItemsMap.get(orderItem.itemId);
            if (!inventoryItem) throw new Error(`المنتج ${orderItem.itemName} غير موجود في مخزون هذا المتجر.`);
            if (inventoryItem.quantityInStock < orderItem.quantity) throw new Error(`كمية ${orderItem.itemName} المطلوبة (${orderItem.quantity}) تتجاوز المتوفر (${inventoryItem.quantityInStock}).`);
            
            totalPurchaseCost += inventoryItem.purchasePrice * orderItem.quantity;
            const itemForFirestore: OrderItem = {
              itemId: orderItem.itemId, itemName: orderItem.itemName, quantity: orderItem.quantity, priceAtSale: orderItem.priceAtSale, purchasePriceAtSale: inventoryItem.purchasePrice, isCustom: false,
            };
            if (inventoryItem.imageUrl) itemForFirestore.imageUrl = inventoryItem.imageUrl; 
            updatedOrderItems.push(itemForFirestore);
          }
        }
        
        const finalTotalSalePrice = orderData.totalSalePrice; 
        const totalProfit = finalTotalSalePrice - totalPurchaseCost; 

        const newOrderDocRef = doc(collection(db, 'orders'));
        
        const finalOrderDataForFirestore: Record<string, any> = {
          storeId: activeStore.id,
          finalBuyerName: orderData.finalBuyerName,
          finalBuyerPhone: orderData.finalBuyerPhone || deleteField(),
          finalBuyerAddress: orderData.finalBuyerAddress || deleteField(),
          
          saleChannel: orderData.saleChannel,
          items: updatedOrderItems,
          calculatedTotalItemSalePrice,
          totalSalePrice: finalTotalSalePrice,
          totalPurchaseCost,
          totalProfit,
          deliveryStatus: orderData.deliveryStatus,
          divisionStatus: orderData.divisionStatus || 'not_divided',
          createdAt: serverTimestamp(), 
          notes: orderData.notes || deleteField(),
          discountAmount: orderData.discountAmount && orderData.discountAmount > 0 ? orderData.discountAmount : deleteField(),
        };
        
        if (orderData.saleChannel === 'client') {
            finalOrderDataForFirestore.selectedCustomerId = orderData.selectedCustomerId || deleteField();
            finalOrderDataForFirestore.recipientName = orderData.recipientName || deleteField(); 
            finalOrderDataForFirestore.recipientPhone = orderData.recipientPhone || deleteField(); 
            finalOrderDataForFirestore.isIntermediarySale = orderData.isIntermediarySale || false; 

            if (orderData.isIntermediarySale) {
                finalOrderDataForFirestore.intermediaryResalePrice = orderData.intermediaryResalePrice; 
                finalOrderDataForFirestore.intermediaryDeliveryFee = orderData.intermediaryDeliveryFee || 0; 
                finalOrderDataForFirestore.intermediaryOrderStatus = orderData.intermediaryOrderStatus;
            } else {
                 finalOrderDataForFirestore.intermediaryResalePrice = deleteField();
                 finalOrderDataForFirestore.intermediaryDeliveryFee = deleteField();
                 finalOrderDataForFirestore.intermediaryOrderStatus = deleteField();
            }
        } else { 
             finalOrderDataForFirestore.selectedCustomerId = deleteField();
             finalOrderDataForFirestore.recipientName = deleteField();
             finalOrderDataForFirestore.recipientPhone = deleteField();
             finalOrderDataForFirestore.isIntermediarySale = false; 
             finalOrderDataForFirestore.intermediaryResalePrice = deleteField();
             finalOrderDataForFirestore.intermediaryDeliveryFee = deleteField();
             finalOrderDataForFirestore.intermediaryOrderStatus = deleteField();
        }
        
        Object.keys(finalOrderDataForFirestore).forEach(key => {
            if (finalOrderDataForFirestore[key] === undefined) {
                finalOrderDataForFirestore[key] = deleteField();
            }
        });

        batch.set(newOrderDocRef, finalOrderDataForFirestore); 
        
        updatedOrderItems.forEach(oi => {
          if (!oi.isCustom && oi.itemId) batch.update(doc(db, 'items', oi.itemId), { quantityInStock: increment(-oi.quantity) });
        });

        if (finalOrderDataForFirestore.selectedCustomerId && finalOrderDataForFirestore.saleChannel === 'client') { 
            const customerRef = doc(db, 'customers', finalOrderDataForFirestore.selectedCustomerId);
            batch.update(customerRef, { 
                lastTransactionDate: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
        }

        await batch.commit();
    } catch (error) {
        console.error("FATAL: Error adding order: ", error);
        toast({ title: "🔴 فشل إضافة الطلب!", description: `خطأ: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, activeStore.id]);

  const handleUpdateOrderStatus = useCallback(async (orderId: string, newStatus: OrderStatus) => {
    if (!activeStore.id) return;
    const lockKey = `status-${orderId}-${newStatus}`;
    if (orderUpdateLockRef.current.has(lockKey)) return;
    orderUpdateLockRef.current.add(lockKey);
    const orderToUpdate = orders.find(o => o.id === orderId && o.storeId === activeStore.id);
    if (!orderToUpdate) {
      orderUpdateLockRef.current.delete(lockKey);
      toast({ title: "خطأ", description: `الطلب ${orderId} غير موجود.`, variant: "destructive" });
      return;
    }
    const originalStatus = orderToUpdate.deliveryStatus;
    let itemsNeedStockAdjustment = false;
    let stockAdjustmentFactor = 0;
    if (originalStatus !== newStatus) {
      if (newStatus === 'returned' && originalStatus !== 'returned') { itemsNeedStockAdjustment = true; stockAdjustmentFactor = 1; } 
      else if (newStatus !== 'returned' && originalStatus === 'returned') {
        let canDeductAll = true;
        const itemIdsInOrder = orderToUpdate.items.filter(oi => !oi.isCustom && oi.itemId).map(oi => oi.itemId as string);
        if (itemIdsInOrder.length > 0) {
            const itemsQuery = query(collection(db, 'items'), where('__name__', 'in', itemIdsInOrder), where('storeId', '==', activeStore.id));
            const itemSnapshots = await getDocs(itemsQuery);
            const inventoryItemsMap = new Map<string, Item>();
            itemSnapshots.forEach(docSnap => inventoryItemsMap.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as Item));
            for (const orderItem of orderToUpdate.items) {
                if (orderItem.isCustom || !orderItem.itemId) continue; 
                const currentItem = inventoryItemsMap.get(orderItem.itemId);
                if (!currentItem) { canDeductAll = false; break; } 
                else if (currentItem.quantityInStock < orderItem.quantity) { canDeductAll = false; toast({ title: "كمية غير كافية", description: `مخزون ${orderItem.itemName} (${currentItem.quantityInStock}) أقل من كمية الطلب (${orderItem.quantity}).`, variant: "destructive" }); break; }
            }
        }
        if (!canDeductAll) { orderUpdateLockRef.current.delete(lockKey); return; }
        itemsNeedStockAdjustment = true; stockAdjustmentFactor = -1; 
      }
    }
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), { deliveryStatus: newStatus });
    if (itemsNeedStockAdjustment) {
      for (const orderItem of orderToUpdate.items) {
        if (!orderItem.isCustom && orderItem.itemId) batch.update(doc(db, 'items', orderItem.itemId), { quantityInStock: increment(orderItem.quantity * stockAdjustmentFactor) });
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      console.error(`FATAL: Error updating order status for ${orderId}: `, error);
      toast({ title: "🔴 فشل تحديث حالة الطلب!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    } finally {
      setTimeout(() => orderUpdateLockRef.current.delete(lockKey), 300); 
    }
  }, [orders, toast, activeStore.id]); 
  
 const handleEditOrder = useCallback(async (orderId: string, formData: OrderEditFormData) => {
    if (!activeStore.id) return;
    try {
      await runTransaction(db, async (transaction) => {
        const orderRef = doc(db, 'orders', orderId);
        const orderSnapshot = await transaction.get(orderRef);
        if (!orderSnapshot.exists() || orderSnapshot.data()?.storeId !== activeStore.id) {
          throw new Error(`الطلب ${orderId} غير موجود أو لا يتبع لهذا المتجر.`);
        }
        const currentOrderData = orderSnapshot.data() as Order;
        
        const newStockAdjustments = new Map<string, number>();
        const allInventoryItemIdsInEdit = new Set<string>();
        
        currentOrderData.items.filter(i => !i.isCustom && i.itemId).forEach(i => allInventoryItemIdsInEdit.add(i.itemId!));
        formData.items.filter(i => !i.isCustom && i.itemId).forEach(i => allInventoryItemIdsInEdit.add(i.itemId!));

        for (const itemId of allInventoryItemIdsInEdit) {
            const originalItem = currentOrderData.items.find(i => i.itemId === itemId && !i.isCustom);
            const updatedItem = formData.items.find(i => i.itemId === itemId && !i.isCustom);
            const originalQty = originalItem?.quantity || 0;
            const updatedQty = updatedItem?.quantity || 0;
            const diff = originalQty - updatedQty; // Positive if quantity decreased (stock to add back), Negative if quantity increased (stock to deduct)
            if (diff !== 0) newStockAdjustments.set(itemId, diff);
        }

        const itemRefsToFetchDetailsForDeduction = Array.from(newStockAdjustments.entries())
          .filter(([, change]) => change < 0) // Only fetch if we need to deduct stock (change is negative)
          .map(([itemId]) => itemId);

        const itemDetailsMap = new Map<string, Item>();
         if (itemRefsToFetchDetailsForDeduction.length > 0) {
            const itemDocs = await Promise.all(itemRefsToFetchDetailsForDeduction.map(id => transaction.get(doc(db, 'items', id))));
            itemDocs.forEach(itemDoc => { 
                if(itemDoc.exists() && itemDoc.data()?.storeId === activeStore.id) {
                    itemDetailsMap.set(itemDoc.id, { id: itemDoc.id, ...itemDoc.data() } as Item);
                }
            });
        }

        for (const [itemId, change] of newStockAdjustments.entries()) {
          if (change < 0) { // We need to deduct stock (change is negative, Math.abs(change) is amount to deduct)
            const itemToDeduct = itemDetailsMap.get(itemId) ?? items.find(i => i.id === itemId && i.storeId === activeStore.id);
            if (!itemToDeduct) throw new Error(`المنتج ${itemId} المطلوب للخصم غير موجود في مخزون هذا المتجر.`);
            if (itemToDeduct.quantityInStock < Math.abs(change)) {
              throw new Error(`كمية ${itemToDeduct.name} غير كافية. المطلوب إضافته للطلب: ${Math.abs(change)}, المتوفر: ${itemToDeduct.quantityInStock}.`);
            }
          }
        }
        
        let newCalculatedTotalItemSalePrice = formData.items.reduce((sum, item) => sum + (item.priceAtSale * item.quantity), 0);
        let newTotalPurchaseCost = formData.items.reduce((sum, item) => {
            let purchasePrice = item.purchasePriceAtSale; 
            if(!item.isCustom && item.itemId) {
                 const inventoryItemDetails = items.find(i => i.id === item.itemId && i.storeId === activeStore.id) || 
                                          currentOrderData.items.find(coi => coi.itemId === item.itemId && !coi.isCustom);
                 if (inventoryItemDetails && !inventoryItemDetails.isCustom) purchasePrice = inventoryItemDetails.purchasePrice;
            }
            return sum + (purchasePrice * item.quantity);
        },0);

        const newTotalSalePrice = newCalculatedTotalItemSalePrice - (formData.discountAmount || 0);
        const newTotalProfit = newTotalSalePrice - newTotalPurchaseCost;

        const orderUpdatePayload: Record<string, any> = { 
          finalBuyerName: formData.finalBuyerName, 
          finalBuyerPhone: formData.finalBuyerPhone || deleteField(),
          finalBuyerAddress: formData.finalBuyerAddress || deleteField(),
          notes: formData.notes || deleteField(), 
          items: formData.items, 
          discountAmount: (formData.discountAmount && formData.discountAmount > 0) ? formData.discountAmount : deleteField(), 
          calculatedTotalItemSalePrice: newCalculatedTotalItemSalePrice,
          totalSalePrice: newTotalSalePrice, 
          totalPurchaseCost: newTotalPurchaseCost, 
          totalProfit: newTotalProfit,
          saleChannel: formData.saleChannel, 
        };
        
        if (formData.saleChannel === 'client') {
            orderUpdatePayload.selectedCustomerId = formData.selectedCustomerId || deleteField();
            orderUpdatePayload.recipientName = formData.intermediaryClientName || deleteField();
            orderUpdatePayload.recipientPhone = formData.intermediaryClientPhone || deleteField();
            orderUpdatePayload.isIntermediarySale = formData.isIntermediarySale || false;

            if (formData.isIntermediarySale) {
                orderUpdatePayload.intermediaryResalePrice = formData.intermediaryResalePrice;
                orderUpdatePayload.intermediaryDeliveryFee = formData.intermediaryDeliveryFee || 0;
                orderUpdatePayload.intermediaryOrderStatus = formData.intermediaryOrderStatus;
            } else {
                orderUpdatePayload.intermediaryResalePrice = deleteField();
                orderUpdatePayload.intermediaryDeliveryFee = deleteField();
                orderUpdatePayload.intermediaryOrderStatus = deleteField();
            }
        } else { 
            orderUpdatePayload.selectedCustomerId = deleteField();
            orderUpdatePayload.recipientName = deleteField();
            orderUpdatePayload.recipientPhone = deleteField();
            orderUpdatePayload.isIntermediarySale = false; 
            orderUpdatePayload.intermediaryResalePrice = deleteField();
            orderUpdatePayload.intermediaryDeliveryFee = deleteField();
            orderUpdatePayload.intermediaryOrderStatus = deleteField();
        }
        
        Object.keys(orderUpdatePayload).forEach(key => {
            if (orderUpdatePayload[key] === undefined) {
                orderUpdatePayload[key] = deleteField();
            }
        });

        transaction.update(orderRef, orderUpdatePayload);
        newStockAdjustments.forEach((change, itemId) => transaction.update(doc(db, 'items', itemId), { quantityInStock: increment(change) }));

        const newSelectedClientId = formData.saleChannel === 'client' ? formData.selectedCustomerId : null;
        const originalSelectedClientId = currentOrderData.saleChannel === 'client' ? currentOrderData.selectedCustomerId : null;

        if (newSelectedClientId && newSelectedClientId !== originalSelectedClientId) {
            const newCustomerRef = doc(db, 'customers', newSelectedClientId);
            transaction.update(newCustomerRef, { lastTransactionDate: serverTimestamp(), updatedAt: serverTimestamp() });
        } else if (newSelectedClientId && newSelectedClientId === originalSelectedClientId) {
             const customerRef = doc(db, 'customers', newSelectedClientId);
             transaction.update(customerRef, { updatedAt: serverTimestamp() }); // No need to update lastTransactionDate if client is the same and it's just an order edit
        }
      });
      toast({ title: "تم تعديل الطلب", description: `تم تعديل الطلب #${orderId.substring(0, 6)}.` });
    } catch (error) {
      console.error(`FATAL: Error editing order ${orderId}: `, error);
      toast({ title: "🔴 فشل تعديل الطلب!", description: `خطأ: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, items, activeStore.id]);


  const handleUpdateOrderDivisionStatus = useCallback(async (orderId: string, newDivisionStatus: OrderDivisionStatus) => {
    if (!activeStore.id) return;
    const orderRef = doc(db, 'orders', orderId);
    try {
      await updateDoc(orderRef, { divisionStatus: newDivisionStatus });
      toast({ title: "تحديث حالة التقسيم", description: `تم تحديث حالة تقسيم الطلب #${orderId.substring(0,6)}.` });
    } catch (error) {
      console.error(`FATAL: Error updating order division status for ${orderId}: `, error);
      toast({ title: "🔴 فشل تحديث حالة التقسيم!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, activeStore.id]);

  const handleDeleteOrder = useCallback(async (orderId: string) => {
    if (!activeStore.id) return;
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', orderId);
    try {
      const orderSnapshot = await getDoc(orderRef);
      if (!orderSnapshot.exists() || orderSnapshot.data()?.storeId !== activeStore.id) {
        toast({ title: "خطأ", description: "الطلب غير موجود.", variant: "destructive" }); return;
      }
      const orderData = orderSnapshot.data() as Order;
      if (orderData.deliveryStatus === 'pending' || orderData.deliveryStatus === 'delivered') {
        orderData.items.forEach(orderItem => {
          if (!orderItem.isCustom && orderItem.itemId) batch.update(doc(db, 'items', orderItem.itemId), { quantityInStock: increment(orderItem.quantity) });
        });
      }
      batch.delete(orderRef);
      await batch.commit();
      toast({ title: "تم حذف الطلب", description: `تم حذف الطلب #${orderId.substring(0,6)}.` });
    } catch (error) {
      console.error(`FATAL: Error deleting order ${orderId}: `, error);
      toast({ title: "🔴 فشل حذف الطلب!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, activeStore.id]);

  const handleAddCustomer = useCallback(async (customerData: CustomerFormData) => {
    if (!activeStore.id) {
        toast({title: "خطأ", description: "لا يوجد متجر نشط لإضافة العميل إليه.", variant: "destructive"});
        return;
    }
    const customerPayload: Record<string, any> = { 
      ...customerData, 
      storeId: activeStore.id, 
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(), 
      lastTransactionDate: null, 
    };
    
    customerPayload.address = customerData.address?.trim() ? customerData.address.trim() : deleteField();
    customerPayload.deliveryType = customerData.deliveryType?.trim() ? customerData.deliveryType.trim() : deleteField();
    customerPayload.region = customerData.region?.trim() ? customerData.region.trim() : deleteField();
    
    Object.keys(customerPayload).forEach(key => {
        if (customerPayload[key] === undefined) {
             customerPayload[key] = deleteField();
        }
    });

    try {
      await addDoc(collection(db, 'customers'), customerPayload);
      toast({ title: "تمت إضافة العميل", description: `تمت إضافة العميل "${customerData.name}" بنجاح.` });
    } catch (error) {
      console.error("FATAL: Error adding customer: ", error);
      toast({ title: "🔴 فشل إضافة العميل!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, activeStore.id]);

  const handleEditCustomer = useCallback(async (customerId: string, customerData: CustomerPatchData) => {
    if (!customerId) {
        toast({ title: "خطأ في النظام", description: "معرف العميل مفقود.", variant: "destructive" });
        return;
    }
    const customerRef = doc(db, 'customers', customerId);
    const patchPayload: Record<string, any> = { 
        ...customerData,
        updatedAt: serverTimestamp(), 
    };

    patchPayload.address = customerData.address === '' ? deleteField() : (customerData.address || undefined);
    patchPayload.deliveryType = customerData.deliveryType === '' ? deleteField() : (customerData.deliveryType || undefined);
    patchPayload.region = customerData.region === '' ? deleteField() : (customerData.region || undefined);

    Object.keys(patchPayload).forEach(key => {
        if (patchPayload[key] === undefined) {
            delete patchPayload[key];
        }
    });
    
    if (customerData.hasOwnProperty('address') && customerData.address === '') patchPayload.address = deleteField();
    if (customerData.hasOwnProperty('deliveryType') && customerData.deliveryType === '') patchPayload.deliveryType = deleteField();
    if (customerData.hasOwnProperty('region') && customerData.region === '') patchPayload.region = deleteField();


    try {
        await updateDoc(customerRef, patchPayload);
        toast({ title: "تم تعديل العميل", description: `تم تعديل بيانات العميل "${customerData.name || ''}" بنجاح.` });
    } catch (error) {
        console.error(`FATAL: Error editing customer ${customerId}: `, error);
        toast({ title: "🔴 فشل تعديل العميل!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast]);

  const handleDeleteCustomer = useCallback(async (customerId: string) => {
    if (!customerId) {
        toast({ title: "خطأ في النظام", description: "معرف العميل مفقود.", variant: "destructive" });
        return;
    }
    const customerRef = doc(db, 'customers', customerId);
    try {
        
        const ordersQuery = query(collection(db, 'orders'), where('selectedCustomerId', '==', customerId), where('storeId', '==', activeStore.id));
        const ordersSnapshot = await getDocs(ordersQuery);
        if (!ordersSnapshot.empty) {
            toast({ title: "لا يمكن حذف العميل", description: "هذا العميل مرتبط بطلب واحد على الأقل في المبيعات. يرجى تعديل أو حذف تلك الطلبات أولاً.", variant: "destructive", duration: 10000 });
            return;
        }

        const transactionsRef = collection(db, 'customers', customerId, 'transactions');
        const transactionsSnapshot = await getDocs(transactionsRef);
        const deleteBatch = writeBatch(db);
        transactionsSnapshot.docs.forEach(docSnap => deleteBatch.delete(docSnap.ref));
        deleteBatch.delete(customerRef); 
        await deleteBatch.commit();

        toast({ title: "تم حذف العميل", description: "تم حذف العميل وجميع معاملاته بنجاح." });
    } catch (error) {
        console.error(`FATAL: Error deleting customer ${customerId} and their transactions: `, error);
        toast({ title: "🔴 فشل حذف العميل!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, activeStore.id]);

  const handleOpenAddTransactionModal = (customer: Customer) => {
    setSelectedCustomerForTransaction(customer);
    setIsAddTransactionModalOpen(true);
  };

  const handleAddCustomerTransaction = useCallback(async (
    customerId: string, 
    transactionData: CustomerTransactionFormData,
    calculatedProfits: { traderProfit: number; customerProfit: number; totalValueToBuyer: number }
  ) => {
    if (!activeStore.id || !customerId) {
      toast({ title: "خطأ", description: "المتجر أو العميل غير محدد.", variant: "destructive" });
      return;
    }

    const transactionPayload: Omit<CustomerTransaction, 'id' | 'createdAt'> & { createdAt: any } = {
      ...transactionData,
      ...calculatedProfits,
      customerId: customerId,
      storeId: activeStore.id,
      createdAt: serverTimestamp(), 
    };

    const finalPayload: Record<string, any> = {...transactionPayload};
    
    finalPayload.description = transactionData.description?.trim() ? transactionData.description.trim() : deleteField();
    finalPayload.buyerName = transactionData.buyerName?.trim() ? transactionData.buyerName.trim() : deleteField();
    finalPayload.buyerPhone = transactionData.buyerPhone?.trim() ? transactionData.buyerPhone.trim() : deleteField();
    finalPayload.buyerAddress = transactionData.buyerAddress?.trim() ? transactionData.buyerAddress.trim() : deleteField();
    
    Object.keys(finalPayload).forEach(key => {
        if (finalPayload[key] === undefined) {
            finalPayload[key] = deleteField();
        }
    });
    
    try {
      const customerTransactionsRef = collection(db, 'customers', customerId, 'transactions');
      await addDoc(customerTransactionsRef, finalPayload);
      
      const customerRef = doc(db, 'customers', customerId);
      await updateDoc(customerRef, {
        lastTransactionDate: Timestamp.fromDate(new Date(transactionData.date)), 
        updatedAt: serverTimestamp()
      });

      toast({ title: "تمت إضافة المعاملة", description: `تمت إضافة معاملة جديدة للعميل بنجاح.` });
    } catch (error) {
      console.error("FATAL: Error adding customer transaction: ", error);
      toast({ title: "🔴 فشل إضافة معاملة العميل!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, activeStore.id]);

  const handleViewCustomerDetails = useCallback(async (customer: Customer) => {
    if (!activeStore.id) return;
    setSelectedCustomerForDetails(customer);
    setIsCustomerDetailsModalOpen(true);
    setIsLoadingCustomerDetails(true);
    setCustomerTransactionsList([]);
    setCustomerOrdersAsClientList([]);

    try {
      // Fetch standalone transactions for the customer
      const transactionsCollectionRef = collection(db, 'customers', customer.id, 'transactions');
      const transactionsQuery = query(transactionsCollectionRef, where('storeId', '==', activeStore.id), orderBy('date', 'desc'));
      const transactionsSnapshot = await getDocs(transactionsQuery);
      const fetchedTransactions = transactionsSnapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data(),
        createdAt: (docSnap.data().createdAt as Timestamp)?.toDate().toISOString(),
      } as CustomerTransaction));
      setCustomerTransactionsList(fetchedTransactions);

      // Fetch orders where this customer was the selectedCustomerId (intermediary client)
      const ordersCollectionRef = collection(db, 'orders');
      const ordersQuery = query(ordersCollectionRef, 
        where('storeId', '==', activeStore.id), 
        where('selectedCustomerId', '==', customer.id),
        orderBy('createdAt', 'desc')
      );
      const ordersSnapshot = await getDocs(ordersQuery);
      const fetchedOrders = ordersSnapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data(),
        createdAt: (docSnap.data().createdAt as Timestamp)?.toDate().toISOString(),
      } as Order));
      setCustomerOrdersAsClientList(fetchedOrders);

    } catch (error) {
      console.error("Error fetching customer details:", error);
      if ((error as any).message?.includes('firestore/indexes?create_composite')) {
        toast({ title: "🔴 مطلوب فهرس Firestore!", description: `يرجى إنشاء الفهرس المطلوب في وحدة تحكم Firebase. تفاصيل الخطأ: ${(error as Error).message}`, variant: "destructive", duration: 60000 });
      } else {
        toast({ title: "خطأ في جلب تفاصيل العميل", description: (error as Error).message, variant: "destructive", duration: 15000 });
      }
    } finally {
      setIsLoadingCustomerDetails(false);
    }
  }, [activeStore.id, toast]);


  const inventoryItems = items; 

  if (!isMounted || !activeStore || !currentUserPermissions || !user) { 
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
            <svg className="animate-spin h-10 w-10 text-primary mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <p className="mt-4 text-xl font-semibold text-foreground">
                { !user ? "جاري التحقق..." : !activeStore ? "الرجاء اختيار أو إنشاء متجر..." : "جاري تحميل لوحة التحكم..." }
            </p>
             <p className="text-sm text-muted-foreground">
                إذا استغرق الأمر وقتًا طويلاً، تأكد من صحة تهيئة Firebase وقواعد الأمان والفهارس.
            </p>
        </div>
      </div>
    );
  }
  
  const noAccessibleTabs = !currentUserPermissions.canViewItems && !currentUserPermissions.canViewInventory && !currentUserPermissions.canViewSales && !currentUserPermissions.canViewCustomers;


  return (
    <div className="container mx-auto p-4 sm:p-6">
      <DashboardHeader 
        activeTab={activeTab} 
        onTabChange={setActiveTab} 
        activeStore={activeStore} 
        currentUserPermissions={currentUserPermissions}
      />
      <main>
        {noAccessibleTabs && isMounted && (
             <Alert variant="destructive" className="mt-6">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>لا توجد صلاحيات وصول</AlertTitle>
                <AlertDescription>
                    ليس لديك صلاحية للوصول إلى أي من تبويبات هذا المتجر. يرجى التواصل مع مالك المتجر.
                </AlertDescription>
            </Alert>
        )}
        <Tabs value={activeTab} dir="rtl">
          {currentUserPermissions.canViewItems && (
            <TabsContent value="items">
              <ItemsTabContent 
                items={items} 
                onAddItem={handleAddItem} 
                onPurchaseItem={handlePurchaseItem}
                onEditItem={handleEditItem}
                onDeleteItem={handleDeleteItem}
              />
            </TabsContent>
          )}
          {currentUserPermissions.canViewInventory && (
            <TabsContent value="inventory">
              <InventoryTabContent 
                inventoryItems={inventoryItems}
                customers={customers} 
                onAddOrder={handleAddOrder}
                onEditItem={handleEditItem} 
                onSetStockToZero={handleSetItemStockToZero}
              />
            </TabsContent>
          )}
          {currentUserPermissions.canViewSales && (
            <TabsContent value="sales">
              <SalesTabContent 
                orders={orders}
                inventoryItems={inventoryItems}
                customers={customers} 
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onUpdateOrderDivisionStatus={handleUpdateOrderDivisionStatus}
                onDeleteOrder={handleDeleteOrder}
                onEditOrder={handleEditOrder}
              />
            </TabsContent>
          )}
          {currentUserPermissions.canViewCustomers && (
            <TabsContent value="customers">
              <CustomersTabContent
                customers={customers}
                onAddCustomer={handleAddCustomer}
                onEditCustomer={handleEditCustomer}
                onDeleteCustomer={handleDeleteCustomer}
                onAddTransaction={handleOpenAddTransactionModal} 
                onViewCustomerDetails={handleViewCustomerDetails} 
              />
            </TabsContent>
          )}
        </Tabs>
      </main>
       {isMounted && !noAccessibleTabs && (
           <>
            {currentUserPermissions.canViewItems && items.length === 0 && activeTab === 'items' && (
              <div className="text-center py-10 text-muted-foreground">
                <p className="text-lg">لا توجد عناصر في هذا المتجر بعد.</p>
                <p>قم بإضافة عناصر جديدة لتبدأ.</p>
              </div>
            )}
            {currentUserPermissions.canViewSales && orders.length === 0 && activeTab === 'sales' && (
              <div className="text-center py-10 text-muted-foreground">
                <p className="text-lg">لا توجد طلبات مبيعات في هذا المتجر بعد.</p>
                <p>قم بإنشاء طلبات من تبويب المخزون.</p>
              </div>
            )}
            {currentUserPermissions.canViewCustomers && customers.length === 0 && activeTab === 'customers' && (
              <div className="text-center py-10 text-muted-foreground">
                <p className="text-lg">لا يوجد عملاء مضافون في هذا المتجر بعد.</p>
                <p>ابدأ بإضافة عملائك لإدارتهم هنا.</p>
              </div>
            )}
           </>
       )}
       {selectedCustomerForTransaction && (
        <AddCustomerTransactionModal
            isOpen={isAddTransactionModalOpen}
            onClose={() => {
                setIsAddTransactionModalOpen(false);
                setSelectedCustomerForTransaction(null);
            }}
            customer={selectedCustomerForTransaction}
            onAddTransaction={handleAddCustomerTransaction}
        />
       )}
       {isCustomerDetailsModalOpen && ( 
        <CustomerDetailsModal
          isOpen={isCustomerDetailsModalOpen}
          onClose={() => {
            setIsCustomerDetailsModalOpen(false);
            setSelectedCustomerForDetails(null);
            setCustomerTransactionsList([]);
            setCustomerOrdersAsClientList([]);
          }}
          customer={selectedCustomerForDetails}
          transactions={customerTransactionsList}
          ordersAsClient={customerOrdersAsClientList}
          isLoading={isLoadingCustomerDetails}
        />
       )}
    </div>
  );
}


    

    