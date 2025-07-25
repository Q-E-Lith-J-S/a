
'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import type { Item, Order, OrderStatus, OrderDivisionStatus, ItemFormData, ItemPatchData, OrderEditFormData, Store, Customer, CustomerFormData, CustomerPatchData, StoreMemberPermissions, CustomerTransaction, CustomerTransactionFormData, OrderItem, UserRole, TabKey, Notification } from '@/types';
import DashboardHeader from './dashboard-header';
import OverviewTabContent from './OverviewTabContent'; 
import ItemsTabContent from '../items/items-tab-content';
import InventoryTabContent from '../inventory/inventory-tab-content';
import SalesTabContent from '../sales/sales-tab-content';
import CustomersTabContent from '../customers/CustomersTabContent';
import AiChatTabContent from '../ai/AiChatTabContent';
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
  deleteField,
  arrayUnion,
  limit
} from 'firebase/firestore';
import { AlertCircle, ArrowUp } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { cn } from '@/lib/utils';
import { Button } from '../ui/button';

interface MainDashboardProps {
  activeStore: Store; 
}

function MainDashboardComponent({ activeStore }: MainDashboardProps) {
  const { currentUserPermissions, currentUserRole, user, activeUserCustomerId, uploadImage, fetchUsernameByUid } = useAuth(); 
  
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get('tab') as TabKey || (currentUserPermissions?.canViewOverview ? 'overview' : (currentUserPermissions?.canViewItems ? 'items' : 'ai-chat'));

  const [items, setItems] = useState<Item[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isMounted, setIsMounted] = useState(false);
  const [showScrollToTop, setShowScrollToTop] = useState(false);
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
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 300) {
        setShowScrollToTop(true);
      } else {
        setShowScrollToTop(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  
  const handleTabChange = (tab: string) => {
    router.push(`${pathname}?tab=${tab}`);
  };

  useEffect(() => {
    if (!isMounted || !activeStore.id || !user) return;
    const notificationsCollectionRef = collection(db, 'notifications');
    const q = query(
      notificationsCollectionRef, 
      where('userId', '==', user.uid), 
      where('storeId', '==', activeStore.id), 
      orderBy('createdAt', 'desc'),
      limit(15)
    );
    const unsubscribeNotifications = onSnapshot(q, (snapshot) => {
      const notificationsData = snapshot.docs.map(docSnapshot => ({
        ...docSnapshot.data(),
        id: docSnapshot.id,
        createdAt: (docSnapshot.data().createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
      } as Notification));
      setNotifications(notificationsData);
    }, (error) => {
      console.error(`Error fetching notifications for user ${user.uid} in store ${activeStore.id}:`, error);
      toast({ title: "🔴 فشل في تحميل الإشعارات!", description: (error as Error).message, variant: "destructive" });
    });
    return () => unsubscribeNotifications();
  }, [isMounted, activeStore.id, user, toast]);

  useEffect(() => {
    if (!isMounted || !activeStore.id || !(currentUserPermissions?.canViewItems || currentUserPermissions?.canViewInventory || currentUserPermissions?.canViewOverview)) return; 
    const itemsCollectionRef = collection(db, 'items');
    const q = query(itemsCollectionRef, where('storeId', '==', activeStore.id), orderBy('createdAt', 'desc'));
    const unsubscribeItems = onSnapshot(q, (snapshot) => {
      const itemsData = snapshot.docs.map(docSnapshot => ({
        ...docSnapshot.data(),
        id: docSnapshot.id,
        createdAt: (docSnapshot.data().createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
      } as Item));
      setItems(itemsData);
    }, (error) => {
      console.error(`FATAL: Error fetching items for store ${activeStore.id}: `, error);
      toast({ title: "🔴 فشل فادح في تحميل العناصر!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    });
    return () => unsubscribeItems();
  }, [isMounted, activeStore.id, toast, currentUserPermissions]);

  useEffect(() => {
    if (!isMounted || !activeStore.id || !(currentUserPermissions?.canViewSales || currentUserPermissions?.canViewOverview)) return; 
    
    let ordersQuery = query(collection(db, 'orders'), where('storeId', '==', activeStore.id), orderBy('createdAt', 'desc'));

    const unsubscribeOrders = onSnapshot(ordersQuery, (snapshot) => {
      let ordersData = snapshot.docs.map(docSnapshot => ({
        ...docSnapshot.data(),
        id: docSnapshot.id,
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
    if (!isMounted || !activeStore.id || !(currentUserPermissions?.canViewCustomersTab || currentUserPermissions?.canViewOverview)) return; 
    const customersCollectionRef = collection(db, 'customers');
    // Simplified query: Remove orderBy to avoid needing a complex index. Sorting will be done client-side.
    const q = query(customersCollectionRef, where('storeId', '==', activeStore.id));
    const unsubscribeCustomers = onSnapshot(q, (snapshot) => {
      let customersData = snapshot.docs.map(docSnapshot => ({
        ...docSnapshot.data(),
        id: docSnapshot.id,
        createdAt: (docSnapshot.data().createdAt as Timestamp)?.toDate().toISOString() || new Date().toISOString(),
        updatedAt: (docSnapshot.data().updatedAt as Timestamp)?.toDate().toISOString(),
        lastTransactionDate: (docSnapshot.data().lastTransactionDate as Timestamp)?.toDate().toISOString(),
      } as Customer));
      
      // Sort customers by creation date client-side
      customersData.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      setCustomers(customersData);
    }, (error) => {
      console.error(`FATAL: Error fetching customers for store ${activeStore.id}: `, error);
      if ((error as any).code === 'failed-precondition') {
         toast({ title: "🔴 مطلوب فهرس Firestore!", description: `يرجى إنشاء الفهرس المطلوب. الخطأ: ${(error as Error).message}`, variant: "destructive", duration: 60000 });
      } else {
        toast({ title: "🔴 فشل فادح في تحميل العملاء!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
      }
    });
    return () => unsubscribeCustomers();
  }, [isMounted, activeStore.id, toast, currentUserPermissions]);

  const handleMarkNotificationAsRead = useCallback(async (notificationId: string) => {
    const notificationRef = doc(db, 'notifications', notificationId);
    try {
      await updateDoc(notificationRef, { isRead: true });
    } catch (error) {
      console.error("Error marking notification as read:", error);
    }
  }, []);

  const handleMarkAllAsRead = useCallback(async () => {
    if (!user) return;
    const batch = writeBatch(db);
    const unreadNotifs = notifications.filter(n => !n.isRead && n.userId === user.uid);
    if (unreadNotifs.length === 0) return;
    
    unreadNotifs.forEach(n => {
        const ref = doc(db, 'notifications', n.id);
        batch.update(ref, { isRead: true });
    });
    
    try {
      await batch.commit();
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
    }
  }, [notifications, user]);

  const createNotificationsForNewOrder = useCallback(async (orderId: string, orderData: any) => {
    if (!activeStore || !user) return;

    try {
      const batch = writeBatch(db);
      const notificationsRef = collection(db, "notifications");
      
      const placerUsername = (await fetchUsernameByUid(orderData.orderPlacerUserId)) || 'مستخدم غير معروف';
      
      const title = `طلب جديد #${orderId.substring(0, 6)}`;
      const message = `تم إنشاء طلب جديد بواسطة ${placerUsername} للمستلم ${orderData.finalBuyerName}.`;
      const link = `/?tab=sales&orderId=${orderId}`;

      const recipients = new Set<string>();

      Object.entries(activeStore.memberRoles || {}).forEach(([memberId, role]) => {
        if (role === 'owner' || role === 'admin') {
          recipients.add(memberId);
        }
      });
      
      const placerRole = activeStore.memberRoles?.[orderData.orderPlacerUserId];
      if (placerRole && placerRole !== 'owner' && placerRole !== 'admin') {
          recipients.add(orderData.orderPlacerUserId);
      }

      if (orderData.selectedCustomerId) {
          const customerDoc = await getDoc(doc(db, 'customers', orderData.selectedCustomerId));
          if(customerDoc.exists() && customerDoc.data().linkedUserId) {
              recipients.add(customerDoc.data().linkedUserId);
          }
      }

      recipients.forEach(userId => {
        const newNotifRef = doc(notificationsRef);
        batch.set(newNotifRef, {
          userId,
          storeId: activeStore.id,
          title,
          message,
          link,
          isRead: false,
          type: 'new_order',
          createdAt: serverTimestamp()
        });
      });

      await batch.commit();
    } catch (error) {
      console.error("Failed to create notifications for new order:", error);
      toast({
        title: "فشل في إنشاء الإشعارات",
        description: `تم إنشاء الطلب بنجاح، ولكن فشل إرسال الإشعارات. الخطأ: ${(error as Error).message}`,
        variant: "destructive"
      });
    }
  }, [activeStore, user, toast, fetchUsernameByUid]);


  const handleAddItem = useCallback(async (itemData: ItemFormData) => {
    if (!activeStore.id || !currentUserPermissions?.canAddItems) {
        toast({title: "غير مصرح به", description: "ليس لديك صلاحية لإضافة عناصر.", variant: "destructive"});
        return;
    }

    toast({ title: "جاري الحفظ...", description: `جاري حفظ العنصر "${itemData.name}" في قاعدة البيانات.` });

    let uploadedImageUrls: string[] = [];
    if (itemData.imageFiles && itemData.imageFiles.length > 0) {
        try {
            const uploadPromises = itemData.imageFiles.map(file => uploadImage(file, activeStore.id));
            uploadedImageUrls = await Promise.all(uploadPromises);
        } catch (uploadError: any) {
            toast({
                title: "🔴 فشل كارثي في رفع الصورة!",
                description: `لم يتم حفظ العنصر. الخطأ: ${uploadError.message}`,
                variant: "destructive",
                duration: 15000 
            });
            return;
        }
    }
    
    const itemPayload: any = {
        name: itemData.name,
        purchasePrice: itemData.purchasePrice,
        clientSalePrice: itemData.clientSalePrice,
        customerSalePrice: itemData.customerSalePrice,
        quantityInStock: itemData.quantityInStock || 0,
        storeId: activeStore.id,
        createdAt: serverTimestamp(),
    };

    if (uploadedImageUrls.length > 0) {
        itemPayload.imageUrls = uploadedImageUrls;
    }
    if (itemData.minSalePrice) itemPayload.minSalePrice = itemData.minSalePrice;
    if (itemData.maxSalePrice) itemPayload.maxSalePrice = itemData.maxSalePrice;
    if (itemData.measurements) itemPayload.measurements = itemData.measurements.trim();
    if (itemData.notes) itemPayload.notes = itemData.notes.trim();

    try {
        await addDoc(collection(db, 'items'), itemPayload);
        toast({ title: "✅ نجاح", description: `تمت إضافة العنصر "${itemData.name}" بنجاح.` });
    } catch (dbError: any) {
        toast({
             title: "🔴 فشل حفظ العنصر في قاعدة البيانات!",
            description: `حدث خطأ أثناء الحفظ. الخطأ: ${dbError.message}`,
            variant: "destructive",
            duration: 15000 
        });
    }
  }, [toast, activeStore.id, currentUserPermissions, uploadImage]);

  const handleEditItem = useCallback(async (itemId: string, itemData: ItemPatchData) => {
    if (!itemId || !currentUserPermissions?.canEditItems) {
        toast({ title: "غير مصرح به أو خطأ", description: "لا يمكنك تعديل هذا العنصر أو معرف العنصر مفقود.", variant: "destructive" });
        return;
    }

    toast({ title: "جاري التعديل...", description: `جاري تعديل العنصر في قاعدة البيانات.` });

    let newImageUrls: string[] = [];
    if (itemData.imageFiles && itemData.imageFiles.length > 0) {
        try {
            const uploadPromises = itemData.imageFiles.map(file => uploadImage(file, activeStore.id));
            newImageUrls = await Promise.all(uploadPromises);
        } catch (uploadError: any) {
            toast({
                title: "🔴 فشل رفع الصور الجديدة!",
                description: `لم نتمكن من رفع الصور الجديدة. الخطأ: ${uploadError.message}`,
                variant: "destructive",
                duration: 15000
            });
            return;
        }
    }

    const itemRef = doc(db, 'items', itemId);
    const patchPayload: Record<string, any> = {};

    if (newImageUrls.length > 0) {
        patchPayload.imageUrls = arrayUnion(...newImageUrls);
    }
    
    if (itemData.name !== undefined) patchPayload.name = itemData.name;
    if (itemData.purchasePrice !== undefined) patchPayload.purchasePrice = itemData.purchasePrice;
    if (itemData.clientSalePrice !== undefined) patchPayload.clientSalePrice = itemData.clientSalePrice;
    if (itemData.customerSalePrice !== undefined) patchPayload.customerSalePrice = itemData.customerSalePrice;
    if (itemData.minSalePrice !== undefined) patchPayload.minSalePrice = itemData.minSalePrice;
    if (itemData.maxSalePrice !== undefined) patchPayload.maxSalePrice = itemData.maxSalePrice;
    if (itemData.quantityInStock !== undefined) patchPayload.quantityInStock = itemData.quantityInStock;
    if (itemData.measurements !== undefined) patchPayload.measurements = itemData.measurements.trim() === '' ? deleteField() : itemData.measurements.trim();
    if (itemData.notes !== undefined) patchPayload.notes = itemData.notes.trim() === '' ? deleteField() : itemData.notes.trim();
    
    try {
        if (Object.keys(patchPayload).length > 0) {
            await updateDoc(itemRef, patchPayload);
            toast({ title: "✅ نجاح", description: "تم تعديل العنصر بنجاح."});
        } else {
             toast({ title: "معلومة", description: "لم يتم إجراء أي تغييرات.", variant: 'default' });
        }
    } catch (dbError) {
        toast({
            title: "🔴 فشل تعديل العنصر!",
            description: `فشل تحديث بيانات العنصر. الخطأ: ${(dbError as Error).message}.`,
            variant: "destructive",
            duration: 15000
        });
    }
  }, [toast, currentUserPermissions, activeStore.id, uploadImage]);

  const handleDeleteItem = useCallback(async (itemId: string) => {
    if (!itemId || !currentUserPermissions?.canDeleteItems) {
        toast({ title: "غير مصرح به أو خطأ", description: "لا يمكنك حذف هذا العنصر أو معرف العنصر مفقود.", variant: "destructive" });
        return;
    }
    const itemRef = doc(db, 'items', itemId);
    let itemInOrder = false;
    for (const order of orders) { 
        if (order.items.some(oi => !oi.isCustom && oi.itemId === itemId)) { 
            itemInOrder = true; break;
        }
    }
    if (itemInOrder) {
        toast({ title: "لا يمكن حذف العنصر", description: "هذا العنصر مستخدم في طلب واحد على الأقل.", variant: "destructive", duration: 10000 });
        return;
    }

    toast({ title: "جاري الحذف...", description: `جاري حذف العنصر من قاعدة البيانات.` });

    try {
        await deleteDoc(itemRef);
        toast({ title: "✅ نجاح", description: "تم حذف العنصر بنجاح."});
    } catch (error) {
        toast({ title: "🔴 فشل حذف العنصر!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, orders, currentUserPermissions]);

  const handlePurchaseItem = useCallback(async (itemToPurchase: Item, quantity: number) => {
    if (!itemToPurchase.id || !currentUserPermissions?.canEditItems) { 
      toast({ title: "خطأ أو غير مصرح به", description: "معرف العنصر غير موجود أو ليس لديك صلاحية لتعديل المخزون.", variant: "destructive", duration: 10000 });
      return;
    }
    const itemRef = doc(db, 'items', itemToPurchase.id);
    
    toast({ title: "جاري الشراء...", description: `جاري إضافة ${quantity} قطعة من "${itemToPurchase.name}" إلى المخزون.` });

    try {
      await updateDoc(itemRef, { quantityInStock: increment(quantity) });
      toast({ title: "✅ نجاح", description: `تمت إضافة ${quantity} قطعة بنجاح.` });
    } catch (error) {
      toast({ title: "🔴 فشل شراء العنصر!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, currentUserPermissions]);
  
  const handleSetItemStockToZero = useCallback(async (itemId: string) => {
    if (!itemId || !currentUserPermissions?.canEditItems) { 
      toast({ title: "خطأ أو غير مصرح به", description: "معرف العنصر مفقود أو ليس لديك صلاحية لتعديل المخزون.", variant: "destructive" });
      return;
    }
    const itemRef = doc(db, 'items', itemId);
    toast({ title: "جاري التصفير...", description: `جاري تصفير كمية المنتج في المخزون.` });
    try {
      await updateDoc(itemRef, { quantityInStock: 0 });
      toast({ title: "✅ نجاح", description: "تم تصفير كمية المنتج بنجاح." });
    } catch (error) {
      toast({ title: "🔴 فشل تصفير المخزون!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, currentUserPermissions]);

  const handleAddOrder = useCallback(async (
    orderData: Omit<Order, 'id' | 'createdAt' | 'totalProfit' | 'totalPurchaseCost' | 'calculatedTotalItemSalePrice' | 'storeId'> & { imageFiles?: File[] }
  ) => {
    if (!activeStore.id || !user) {
        toast({title: "خطأ", description: "المتجر أو المستخدم غير محدد.", variant: "destructive"});
        return;
    }
    if (!orderData.finalBuyerName) { 
        toast({title: "خطأ في الإدخال", description: "يجب إدخال اسم مستلم الطلب النهائي.", variant: "destructive"});
        return;
    }
    if (orderData.items.length === 0) {
        toast({ title: "خطأ في الطلب", description: "لا يمكن إنشاء طلب بدون عناصر.", variant: "destructive", duration: 10000 });
        return;
    }
    
    toast({ title: "جاري إنشاء الطلب...", description: `جاري حفظ طلب المستلم "${orderData.finalBuyerName}".` });

    let uploadedImageUrls: string[] = [];
    if (orderData.imageFiles && orderData.imageFiles.length > 0) {
        try {
            const uploadPromises = orderData.imageFiles.map(file => uploadImage(file, activeStore.id));
            uploadedImageUrls = await Promise.all(uploadPromises);
        } catch (uploadError: any) {
             toast({
                title: "🔴 فشل رفع صور الطلب!",
                description: `لم يتم إنشاء الطلب. الخطأ: ${uploadError.message}`,
                variant: "destructive",
                duration: 15000
            });
            return;
        }
    }
    
    const batch = writeBatch(db);
    const newOrderDocRef = doc(collection(db, 'orders'));
    let finalOrderDataForFirestore: any = {};
    
    try {
        const inventoryItemIdsInOrder = orderData.items.filter(oi => !oi.isCustom && oi.itemId).map(oi => oi.itemId as string);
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
             updatedOrderItems.push({ itemName: orderItem.itemName, quantity: orderItem.quantity, priceAtSale: orderItem.priceAtSale, purchasePriceAtSale: orderItem.purchasePriceAtSale, isCustom: true });
          } else { 
            const inventoryItem = inventoryItemsMap.get(orderItem.itemId);
            if (!inventoryItem) throw new Error(`المنتج ${orderItem.itemName} غير موجود في مخزون هذا المتجر.`);
            if (inventoryItem.quantityInStock < orderItem.quantity) throw new Error(`كمية ${orderItem.itemName} المطلوبة (${orderItem.quantity}) تتجاوز المتوفر (${inventoryItem.quantityInStock}).`);
            totalPurchaseCost += inventoryItem.purchasePrice * orderItem.quantity;
            const itemForFirestore: OrderItem = { itemId: orderItem.itemId, itemName: orderItem.itemName, quantity: orderItem.quantity, priceAtSale: orderItem.priceAtSale, purchasePriceAtSale: inventoryItem.purchasePrice, isCustom: false };
            if (inventoryItem.imageUrls && inventoryItem.imageUrls.length > 0) itemForFirestore.imageUrl = inventoryItem.imageUrls[0]; 
            updatedOrderItems.push(itemForFirestore);
          }
        }
        
        const finalTotalSalePrice = orderData.totalSalePrice; 
        const totalProfit = finalTotalSalePrice - totalPurchaseCost; 

        finalOrderDataForFirestore = {
          storeId: activeStore.id,
          orderPlacerUserId: user.uid, 
          finalBuyerName: orderData.finalBuyerName,
          items: updatedOrderItems,
          calculatedTotalItemSalePrice,
          totalSalePrice: finalTotalSalePrice,
          totalPurchaseCost,
          totalProfit,
          saleChannel: orderData.saleChannel,
          deliveryStatus: orderData.deliveryStatus,
          divisionStatus: orderData.divisionStatus || 'not_divided',
          createdAt: serverTimestamp(), 
        };
        
        if (uploadedImageUrls.length > 0) finalOrderDataForFirestore.imageUrls = uploadedImageUrls;
        if (orderData.finalBuyerPhone?.trim()) finalOrderDataForFirestore.finalBuyerPhone = orderData.finalBuyerPhone.trim();
        if (orderData.finalBuyerAddress?.trim()) finalOrderDataForFirestore.finalBuyerAddress = orderData.finalBuyerAddress.trim();
        if (orderData.notes?.trim()) finalOrderDataForFirestore.notes = orderData.notes.trim();
        if (orderData.discountAmount && orderData.discountAmount > 0) finalOrderDataForFirestore.discountAmount = orderData.discountAmount;
        
        if (orderData.saleChannel === 'client') {
            if (orderData.selectedCustomerId) finalOrderDataForFirestore.selectedCustomerId = orderData.selectedCustomerId;
            if (orderData.recipientName?.trim()) finalOrderDataForFirestore.recipientName = orderData.recipientName.trim();
            if (orderData.recipientPhone?.trim()) finalOrderDataForFirestore.recipientPhone = orderData.recipientPhone.trim();
            finalOrderDataForFirestore.isSecondarySale = orderData.isSecondarySale || false; 
            if (orderData.isSecondarySale) {
                if(typeof orderData.primaryClientSalePriceToSecondary === 'number') finalOrderDataForFirestore.primaryClientSalePriceToSecondary = orderData.primaryClientSalePriceToSecondary; 
                if(orderData.secondaryClientId) finalOrderDataForFirestore.secondaryClientId = orderData.secondaryClientId;
                if(orderData.secondaryClientName) finalOrderDataForFirestore.secondaryClientName = orderData.secondaryClientName;
                if(orderData.secondaryClientPhone) finalOrderDataForFirestore.secondaryClientPhone = orderData.secondaryClientPhone;
            }
        } else {
            finalOrderDataForFirestore.isSecondarySale = false;
        }

        batch.set(newOrderDocRef, finalOrderDataForFirestore); 
        
        updatedOrderItems.forEach(oi => {
          if (!oi.isCustom && oi.itemId) batch.update(doc(db, 'items', oi.itemId), { quantityInStock: increment(-oi.quantity) });
        });

        if (finalOrderDataForFirestore.selectedCustomerId && finalOrderDataForFirestore.saleChannel === 'client') { 
            const customerRef = doc(db, 'customers', finalOrderDataForFirestore.selectedCustomerId);
            batch.update(customerRef, { lastTransactionDate: serverTimestamp(), updatedAt: serverTimestamp() });
        }
        await batch.commit();
        await createNotificationsForNewOrder(newOrderDocRef.id, finalOrderDataForFirestore);
        toast({ title: "✅ نجاح", description: `تم إنشاء الطلب #${newOrderDocRef.id.substring(0,6)} بنجاح.` });

    } catch (error) {
        toast({ title: "🔴 فشل إضافة الطلب!", description: `خطأ: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, activeStore.id, user, uploadImage, createNotificationsForNewOrder]);

  const handleUpdateOrderStatus = useCallback(async (orderId: string, newStatus: OrderStatus, isBulk: boolean = false) => {
    if (!activeStore.id || !user) return;
    const orderToUpdate = orders.find(o => o.id === orderId && o.storeId === activeStore.id);
    if (!orderToUpdate) {
      if(!isBulk) toast({ title: "خطأ", description: `الطلب ${orderId} غير موجود.`, variant: "destructive" }); return;
    }
    
    const canChangeThisOrderStatus = currentUserPermissions?.canChangeOrderStatusForAll;
    if (!canChangeThisOrderStatus) {
        if(!isBulk) toast({ title: "غير مصرح به", description: "ليس لديك صلاحية لتغيير حالة هذا الطلب.", variant: "destructive" }); return;
    }

    const lockKey = `status-${orderId}-${newStatus}`;
    if (orderUpdateLockRef.current.has(lockKey)) return;
    orderUpdateLockRef.current.add(lockKey);
    
    if(!isBulk) toast({ title: "جاري التحديث...", description: `جاري تحديث حالة الطلب #${orderId.substring(0, 6)}.` });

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
                else if (currentItem.quantityInStock < orderItem.quantity) { canDeductAll = false; if(!isBulk) toast({ title: "كمية غير كافية", description: `مخزون ${orderItem.itemName} (${currentItem.quantityInStock}) أقل من كمية الطلب (${orderItem.quantity}).`, variant: "destructive" }); break; }
            }
        }
        if (!canDeductAll) { 
            if(!isBulk) toast({ title: "فشل التحديث", description: `لا يمكن تحديث الحالة بسبب عدم كفاية المخزون لمنتج واحد على الأقل.`, variant: "destructive" });
            orderUpdateLockRef.current.delete(lockKey); 
            return; 
        }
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
      if(!isBulk) toast({ title: "✅ نجاح", description: `تم تحديث حالة الطلب بنجاح.` });
    } catch (error) {
      if(!isBulk) toast({ title: "🔴 فشل تحديث حالة الطلب!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    } finally {
      setTimeout(() => orderUpdateLockRef.current.delete(lockKey), 300); 
    }
  }, [orders, toast, activeStore.id, currentUserPermissions, user]); 
  
 const handleEditOrder = useCallback(async (orderId: string, formData: OrderEditFormData) => {
    if (!activeStore.id || !user) return;
    
    toast({ title: "جاري تعديل الطلب...", description: `جاري حفظ التعديلات للطلب #${orderId.substring(0, 6)}.` });

    let newImageUrls: string[] = [];
    if (formData.newImageFiles && formData.newImageFiles.length > 0) {
      try {
        const uploadPromises = formData.newImageFiles.map(file => uploadImage(file, activeStore.id));
        newImageUrls = await Promise.all(uploadPromises);
      } catch (uploadError: any) {
        toast({
          title: "🔴 فشل رفع صور الطلب الجديدة!",
          description: `لم يتم حفظ التعديلات. الخطأ: ${uploadError.message}`,
          variant: "destructive",
          duration: 15000
        });
        return; 
      }
    }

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
            const diff = originalQty - updatedQty; 
            if (diff !== 0) newStockAdjustments.set(itemId, diff);
        }

        const itemRefsToFetchDetailsForDeduction = Array.from(newStockAdjustments.entries())
          .filter(([, change]) => change < 0) 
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
          if (change < 0) { 
            const itemToDeduct = itemDetailsMap.get(itemId) ?? items.find(i => i.id === itemId && i.storeId === activeStore.id);
            if (!itemToDeduct) throw new Error(`المنتج ${itemId} المطلوب للخصم غير موجود.`);
            if (itemToDeduct.quantityInStock < Math.abs(change)) {
              throw new Error(`كمية ${itemToDeduct.name} غير كافية. المطلوب: ${Math.abs(change)}, المتوفر: ${itemToDeduct.quantityInStock}.`);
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
          items: formData.items, 
          calculatedTotalItemSalePrice: newCalculatedTotalItemSalePrice,
          totalSalePrice: newTotalSalePrice, 
          totalPurchaseCost: newTotalPurchaseCost, 
          totalProfit: newTotalProfit,
          saleChannel: formData.saleChannel, 
        };
        
        if (newImageUrls.length > 0) {
            orderUpdatePayload.imageUrls = arrayUnion(...newImageUrls);
        }

        orderUpdatePayload.finalBuyerPhone = formData.finalBuyerPhone?.trim() ? formData.finalBuyerPhone.trim() : deleteField();
        orderUpdatePayload.finalBuyerAddress = formData.finalBuyerAddress?.trim() ? formData.finalBuyerAddress.trim() : deleteField();
        orderUpdatePayload.notes = formData.notes?.trim() ? formData.notes.trim() : deleteField(); 
        orderUpdatePayload.discountAmount = (formData.discountAmount && formData.discountAmount > 0) ? formData.discountAmount : deleteField();
        
        if (formData.saleChannel === 'client') {
            orderUpdatePayload.selectedCustomerId = formData.selectedCustomerId || deleteField();
            orderUpdatePayload.recipientName = formData.intermediaryClientName?.trim() ? formData.intermediaryClientName.trim() : deleteField();
            orderUpdatePayload.recipientPhone = formData.intermediaryClientPhone?.trim() ? formData.intermediaryClientPhone.trim() : deleteField();
            orderUpdatePayload.isSecondarySale = formData.isSecondarySale || false;
            if (formData.isSecondarySale) {
                orderUpdatePayload.primaryClientSalePriceToSecondary = typeof formData.primaryClientSalePriceToSecondary === 'number' ? formData.primaryClientSalePriceToSecondary : deleteField();
                orderUpdatePayload.secondaryClientId = formData.secondaryClientId || deleteField();
                orderUpdatePayload.secondaryClientName = formData.secondaryClientName?.trim() ? formData.secondaryClientName.trim() : deleteField();
                orderUpdatePayload.secondaryClientPhone = formData.secondaryClientPhone?.trim() ? formData.secondaryClientPhone.trim() : deleteField();
            } else {
                orderUpdatePayload.primaryClientSalePriceToSecondary = deleteField(); 
                orderUpdatePayload.secondaryClientId = deleteField();
                orderUpdatePayload.secondaryClientName = deleteField();
                orderUpdatePayload.secondaryClientPhone = deleteField();
            }
        } else { 
            orderUpdatePayload.selectedCustomerId = deleteField(); orderUpdatePayload.recipientName = deleteField(); orderUpdatePayload.recipientPhone = deleteField();
            orderUpdatePayload.isSecondarySale = false; 
            orderUpdatePayload.primaryClientSalePriceToSecondary = deleteField(); 
            orderUpdatePayload.secondaryClientId = deleteField();
            orderUpdatePayload.secondaryClientName = deleteField();
            orderUpdatePayload.secondaryClientPhone = deleteField();
        }
        
        transaction.update(orderRef, orderUpdatePayload);
        newStockAdjustments.forEach((change, itemId) => transaction.update(doc(db, 'items', itemId), { quantityInStock: increment(change) }));

        const newSelectedClientId = formData.saleChannel === 'client' ? formData.selectedCustomerId : null;
        const originalSelectedClientId = currentOrderData.saleChannel === 'client' ? currentOrderData.selectedCustomerId : null;
        if (newSelectedClientId && newSelectedClientId !== originalSelectedClientId) {
            transaction.update(doc(db, 'customers', newSelectedClientId), { lastTransactionDate: serverTimestamp(), updatedAt: serverTimestamp() });
            if (originalSelectedClientId) transaction.update(doc(db, 'customers', originalSelectedClientId), { updatedAt: serverTimestamp() }); 
        } else if (!newSelectedClientId && originalSelectedClientId) { 
            transaction.update(doc(db, 'customers', originalSelectedClientId), { updatedAt: serverTimestamp() });
        } else if (newSelectedClientId && newSelectedClientId === originalSelectedClientId) { 
             transaction.update(doc(db, 'customers', newSelectedClientId), { updatedAt: serverTimestamp() }); 
        }
      });
      toast({ title: "✅ نجاح", description: "تم تعديل الطلب بنجاح."});
    } catch (error) {
      toast({ title: "🔴 فشل تعديل الطلب!", description: `خطأ: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, items, activeStore.id, user, uploadImage]);


  const handleUpdateOrderDivisionStatus = useCallback(async (orderId: string, newDivisionStatus: OrderDivisionStatus, isBulk: boolean = false) => {
    if (!activeStore.id || !user) return;
    const orderToUpdate = orders.find(o => o.id === orderId && o.storeId === activeStore.id);
    if (!orderToUpdate) { if(!isBulk) toast({ title: "خطأ", description: "الطلب غير موجود.", variant: "destructive" }); return; }
    const canChangeThisOrder = currentUserPermissions?.canEditAllOrders;
    if (!canChangeThisOrder) {
        if(!isBulk) toast({ title: "غير مصرح به", description: "ليس لديك صلاحية لتغيير حالة تقسيم هذا الطلب.", variant: "destructive" }); return;
    }
    
    if(!isBulk) toast({ title: "جاري التحديث...", description: `جاري تحديث حالة تقسيم الطلب #${orderId.substring(0, 6)}.` });

    const orderRef = doc(db, 'orders', orderId);
    try {
      await updateDoc(orderRef, { divisionStatus: newDivisionStatus });
       if(!isBulk) toast({ title: "✅ نجاح", description: "تم تحديث حالة التقسيم بنجاح." });
    } catch (error) {
      if(!isBulk) toast({ title: "🔴 فشل تحديث حالة التقسيم!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, activeStore.id, currentUserPermissions, user, orders]);

  const handleDeleteOrder = useCallback(async (orderId: string) => {
    if (!activeStore.id || !user) return;
    const orderToDelete = orders.find(o => o.id === orderId && o.storeId === activeStore.id);
    if (!orderToDelete) { toast({ title: "خطأ", description: "الطلب غير موجود.", variant: "destructive" }); return; }
    
    const canDeleteThisOrder = currentUserPermissions?.canDeleteAllOrders;
     if (!canDeleteThisOrder) {
        toast({ title: "غير مصرح به", description: "ليس لديك صلاحية لحذف هذا الطلب.", variant: "destructive" }); return;
    }

    toast({ title: "جاري الحذف...", description: `جاري حذف الطلب #${orderId.substring(0, 6)}.` });

    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', orderId);
    try {
      const orderSnapshot = await getDoc(orderRef); 
      if (!orderSnapshot.exists() || orderSnapshot.data()?.storeId !== activeStore.id) {
        toast({ title: "خطأ", description: "الطلب غير موجود (للحذف).", variant: "destructive" }); return;
      }
      const orderData = orderSnapshot.data() as Order;
      if (orderData.deliveryStatus === 'pending' || orderData.deliveryStatus === 'delivered') {
        orderData.items.forEach(orderItem => {
          if (!orderItem.isCustom && orderItem.itemId) batch.update(doc(db, 'items', orderItem.itemId), { quantityInStock: increment(orderItem.quantity) });
        });
      }
      batch.delete(orderRef);
      await batch.commit();
      toast({ title: "✅ نجاح", description: "تم حذف الطلب بنجاح." });
    } catch (error) {
      toast({ title: "🔴 فشل حذف الطلب!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, activeStore.id, currentUserPermissions, user, orders]);

  const handleAddCustomer = useCallback(async (customerData: CustomerFormData) => {
    if (!activeStore.id || !currentUserPermissions?.canAddCustomers) {
        toast({title: "غير مصرح به", description: "ليس لديك صلاحية لإضافة عملاء.", variant: "destructive"});
        return;
    }
    const customerPayload: any = { 
      name: customerData.name, phone: customerData.phone, status: customerData.status,
      storeId: activeStore.id, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), 
    };
    if (customerData.address?.trim()) customerPayload.address = customerData.address.trim();
    if (customerData.deliveryType?.trim()) customerPayload.deliveryType = customerData.deliveryType.trim();
    if (customerData.region?.trim()) customerPayload.region = customerData.region.trim();
    if (customerData.linkedUserId) customerPayload.linkedUserId = customerData.linkedUserId;
    
    toast({ title: "جاري الحفظ...", description: `جاري إضافة العميل "${customerData.name}".` });

    try {
      await addDoc(collection(db, 'customers'), customerPayload);
      toast({ title: "✅ نجاح", description: "تمت إضافة العميل بنجاح." });
    } catch (error) {
      toast({ title: "🔴 فشل إضافة العميل!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, activeStore.id, currentUserPermissions]);

  const handleEditCustomer = useCallback(async (customerId: string, customerData: CustomerPatchData) => {
    if (!customerId || !currentUserPermissions?.canEditCustomers) {
        toast({ title: "غير مصرح به أو خطأ", description: "لا يمكنك تعديل هذا العميل أو معرف العميل مفقود.", variant: "destructive" });
        return;
    }
    const customerRef = doc(db, 'customers', customerId);
    const patchPayload: Record<string, any> = { updatedAt: serverTimestamp() };
    if(customerData.name !== undefined) patchPayload.name = customerData.name;
    if(customerData.phone !== undefined) patchPayload.phone = customerData.phone;
    if(customerData.status !== undefined) patchPayload.status = customerData.status;
    if (customerData.address !== undefined) {
      patchPayload.address = customerData.address.trim() === '' ? deleteField() : customerData.address.trim();
    }
    if (customerData.deliveryType !== undefined) {
      patchPayload.deliveryType = customerData.deliveryType.trim() === '' ? deleteField() : customerData.deliveryType.trim();
    }
    if (customerData.region !== undefined) {
      patchPayload.region = customerData.region.trim() === '' ? deleteField() : customerData.region.trim();
    }

    toast({ title: "جاري التعديل...", description: `جاري تعديل بيانات العميل.` });

    try {
        if (Object.keys(patchPayload).length > 1) {
            await updateDoc(customerRef, patchPayload);
            toast({ title: "✅ نجاح", description: "تم تعديل بيانات العميل بنجاح." });
        } else {
            toast({ title: "معلومة", description: "لم يتم إجراء أي تغييرات.", variant: "default" });
        }
    } catch (error) {
        toast({ title: "🔴 فشل تعديل العميل!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, currentUserPermissions]);

  const handleDeleteCustomer = useCallback(async (customerId: string) => {
    if (!customerId || !currentUserPermissions?.canDeleteCustomers) {
        toast({ title: "غير مصرح به أو خطأ", description: "لا يمكنك حذف هذا العميل أو معرف العميل مفقود.", variant: "destructive" });
        return;
    }
    const customerToDelete = customers.find(c => c.id === customerId);
    if (customerToDelete?.linkedUserId === activeStore.ownerId) {
         toast({ title: "خطأ", description: "لا يمكن حذف سجل العميل المرتبط بمالك المتجر.", variant: "destructive" });
         return;
    }
    if (currentUserRole !== 'owner' && customerToDelete?.linkedUserId && customerToDelete.linkedUserId !== user?.uid) {
    }


    const customerRef = doc(db, 'customers', customerId);
    try {
        const ordersQuery = query(collection(db, 'orders'), where('selectedCustomerId', '==', customerId), where('storeId', '==', activeStore.id));
        const ordersSnapshot = await getDocs(ordersQuery);
        if (!ordersSnapshot.empty) {
            toast({ title: "لا يمكن حذف العميل", description: "هذا العميل مرتبط بطلب واحد على الأقل.", variant: "destructive", duration: 10000 });
            return;
        }

        toast({ title: "جاري الحذف...", description: `جاري حذف العميل ومعاملاته.` });

        const transactionsRef = collection(db, 'customers', customerId, 'transactions');
        const transactionsSnapshot = await getDocs(transactionsRef);
        const deleteBatch = writeBatch(db);
        transactionsSnapshot.docs.forEach(docSnap => deleteBatch.delete(docSnap.ref));
        deleteBatch.delete(customerRef); 
        await deleteBatch.commit();
        toast({ title: "✅ نجاح", description: "تم حذف العميل بنجاح." });
    } catch (error) {
        toast({ title: "🔴 فشل حذف العميل!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, activeStore.id, currentUserPermissions, customers, currentUserRole, user?.uid]);

  const handleOpenAddTransactionModal = (customer: Customer) => {
    if (!currentUserPermissions?.canAddCustomers) { 
        toast({title: "غير مصرح به", description: "ليس لديك صلاحية لإضافة معاملات للعملاء.", variant: "destructive"});
        return;
    }
    setSelectedCustomerForTransaction(customer);
    setIsAddTransactionModalOpen(true);
  };

  const handleAddCustomerTransaction = useCallback(async (
    customerId: string, 
    transactionData: CustomerTransactionFormData,
    calculatedProfits: { traderProfit: number; customerProfit: number; totalValueToBuyer: number }
  ) => {
    if (!activeStore.id || !customerId || !currentUserPermissions?.canAddCustomers) {
      toast({ title: "خطأ أو غير مصرح به", description: "المتجر أو العميل غير محدد أو ليس لديك صلاحية.", variant: "destructive" });
      return;
    }
    const transactionPayload: any = {
      ...calculatedProfits, itemCost: transactionData.itemCost, mySellingPriceToCustomer: transactionData.mySellingPriceToCustomer,
      customerSellingPriceToBuyer: transactionData.customerSellingPriceToBuyer, finalDeliveryFeeToBuyer: transactionData.finalDeliveryFeeToBuyer,
      date: transactionData.date, orderStatus: transactionData.orderStatus, customerId: customerId, storeId: activeStore.id, createdAt: serverTimestamp(), 
    };
    if (transactionData.description?.trim()) transactionPayload.description = transactionData.description.trim();
    if (transactionData.buyerName?.trim()) transactionPayload.buyerName = transactionData.buyerName.trim();
    if (transactionData.buyerPhone?.trim()) transactionPayload.buyerPhone = transactionData.buyerPhone.trim();
    if (transactionData.buyerAddress?.trim()) transactionPayload.buyerAddress = transactionData.buyerAddress.trim();

    toast({ title: "جاري الحفظ...", description: `جاري إضافة معاملة جديدة للعميل.` });

    try {
      await addDoc(collection(db, 'customers', customerId, 'transactions'), transactionPayload);
      await updateDoc(doc(db, 'customers', customerId), { lastTransactionDate: Timestamp.fromDate(new Date(transactionData.date)), updatedAt: serverTimestamp() });
       toast({ title: "✅ نجاح", description: "تمت إضافة المعاملة بنجاح." });
    } catch (error) {
      toast({ title: "🔴 فشل إضافة معاملة!", description: `خطأ Firestore: ${(error as Error).message}.`, variant: "destructive", duration: 60000 });
    }
  }, [toast, activeStore.id, currentUserPermissions]);

  const handleViewCustomerDetails = useCallback(async (customer: Customer) => {
    if (!activeStore.id || !currentUserPermissions?.canViewCustomersTab) {
         toast({title: "غير مصرح به", description: "ليس لديك صلاحية لعرض تفاصيل العملاء.", variant: "destructive"});
         return;
    }
    setSelectedCustomerForDetails(customer);
    setIsCustomerDetailsModalOpen(true);
    setIsLoadingCustomerDetails(true);
    setCustomerTransactionsList([]);
    setCustomerOrdersAsClientList([]);
    try {
      const transactionsQuery = query(collection(db, 'customers', customer.id, 'transactions'), where('storeId', '==', activeStore.id), orderBy('date', 'desc'));
      const transactionsSnapshot = await getDocs(transactionsQuery);
      setCustomerTransactionsList(transactionsSnapshot.docs.map(d => ({ id: d.id, ...d.data(), createdAt: (d.data().createdAt as Timestamp)?.toDate().toISOString() } as CustomerTransaction)));
      
      const ordersQuery = query(collection(db, 'orders'), where('storeId', '==', activeStore.id), where('selectedCustomerId', '==', customer.id), orderBy('createdAt', 'desc'));
      const ordersSnapshot = await getDocs(ordersQuery);
      setCustomerOrdersAsClientList(ordersSnapshot.docs.map(d => ({ id: d.id, ...d.data(), createdAt: (d.data().createdAt as Timestamp)?.toDate().toISOString() } as Order)));
    } catch (error) {
      console.error("Error fetching customer details:", error);
      const errorMessage = (error as Error).message;
      if (errorMessage.includes('firestore/indexes?create_composite') || errorMessage.includes('requires an index')) {
        toast({ title: "🔴 مطلوب فهرس Firestore!", description: `يرجى إنشاء الفهرس المطلوب. الخطأ: ${errorMessage}`, variant: "destructive", duration: 60000 });
      } else {
        toast({ title: "خطأ في جلب التفاصيل", description: errorMessage, variant: "destructive", duration: 15000 });
      }
    } finally {
      setIsLoadingCustomerDetails(false);
    }
  }, [activeStore.id, toast, currentUserPermissions]);

  const inventoryItems = items; 
  const noAccessibleTabs = currentUserPermissions && Object.values(currentUserPermissions).every(p => p === false);

  const filteredOrders = useMemo(() => {
    if (currentUserRole === 'client' && activeUserCustomerId) {
        return orders.filter(o => o.selectedCustomerId === activeUserCustomerId);
    }
    return orders;
  }, [orders, currentUserRole, activeUserCustomerId]);


  if (!isMounted || !activeStore || !currentUserPermissions || !user) { 
    return (
      <div className="flex justify-center items-center min-h-screen bg-background">
        <div className="text-center">
            <svg className="animate-spin h-10 w-10 text-primary mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <p className="mt-4 text-xl font-semibold text-foreground">
                { !user ? "جاري التحقق..." : !activeStore ? "الرجاء اختيار متجر..." : "جاري تحميل لوحة التحكم..." }
            </p>
             <p className="text-sm text-muted-foreground">
                تأكد من إعداد Firebase وقواعد الأمان والفهارس.
            </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-background">
      <DashboardHeader 
        activeTab={activeTab} 
        onTabChange={handleTabChange} 
        activeStore={activeStore} 
        currentUserPermissions={currentUserPermissions}
        notifications={notifications}
        onMarkNotificationAsRead={handleMarkNotificationAsRead}
        onMarkAllAsRead={handleMarkAllAsRead}
      />
      <main className={cn("p-4 sm:p-6", activeTab === 'ai-chat' && 'p-0 sm:p-0' )}>
        {noAccessibleTabs && isMounted && (
             <Alert variant="destructive" className="mt-6">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>لا توجد صلاحيات وصول</AlertTitle>
                <AlertDescription>
                    ليس لديك صلاحية للوصول لأي تبويب. تواصل مع مالك المتجر.
                </AlertDescription>
            </Alert>
        )}
        <Tabs value={activeTab} onValueChange={handleTabChange} dir="rtl" className="w-full">
          {currentUserPermissions.canViewOverview && (
            <TabsContent value="overview">
              <OverviewTabContent 
                items={items}
                orders={filteredOrders}
                customers={customers} 
                currentUserRole={currentUserRole}
              />
            </TabsContent>
          )}
          {currentUserPermissions.canViewItems && (
            <TabsContent value="items">
              <ItemsTabContent 
                items={items} 
                onAddItem={handleAddItem} 
                onPurchaseItem={handlePurchaseItem}
                onEditItem={handleEditItem}
                onDeleteItem={handleDeleteItem}
                canAddItem={currentUserPermissions.canAddItems}
                canEditItems={currentUserPermissions.canEditItems}
                canDeleteItems={currentUserPermissions.canDeleteItems}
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
                currentUserRole={currentUserRole}
                canEditItems={currentUserPermissions.canEditItems}
                canSeePurchasePrices={currentUserPermissions.canSeePurchasePrices}
              />
            </TabsContent>
          )}
          {currentUserPermissions.canViewSales && (
            <TabsContent value="sales">
              <SalesTabContent 
                orders={filteredOrders} 
                inventoryItems={inventoryItems}
                customers={customers} 
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onUpdateOrderDivisionStatus={handleUpdateOrderDivisionStatus}
                onDeleteOrder={handleDeleteOrder}
                onEditOrder={handleEditOrder}
                currentUserPermissions={currentUserPermissions}
                currentUserId={user.uid}
                currentUserRole={currentUserRole}
              />
            </TabsContent>
          )}
          {currentUserPermissions.canViewCustomersTab && (
            <TabsContent value="customers">
              <CustomersTabContent
                customers={customers}
                activeStore={activeStore}
                onAddCustomer={handleAddCustomer}
                onEditCustomer={handleEditCustomer}
                onDeleteCustomer={handleDeleteCustomer}
                onAddTransaction={handleOpenAddTransactionModal} 
                onViewCustomerDetails={handleViewCustomerDetails}
                canAddCustomers={currentUserPermissions.canAddCustomers}
                canEditCustomers={currentUserPermissions.canEditCustomers}
                canDeleteCustomers={currentUserPermissions.canDeleteCustomers}
              />
            </TabsContent>
          )}
           {currentUserPermissions.canUseAiChat && (
            <TabsContent value="ai-chat" className="mt-0">
                <AiChatTabContent 
                    activeStore={activeStore} 
                    currentUserRole={currentUserRole}
                />
            </TabsContent>
          )}
        </Tabs>
      </main>
       
       {selectedCustomerForTransaction && currentUserPermissions.canAddCustomers && (
        <AddCustomerTransactionModal
            isOpen={isAddTransactionModalOpen}
            onClose={() => { setIsAddTransactionModalOpen(false); setSelectedCustomerForTransaction(null); }}
            customer={selectedCustomerForTransaction}
            onAddTransaction={handleAddCustomerTransaction}
        />
       )}
       {isCustomerDetailsModalOpen && currentUserPermissions.canViewCustomersTab && ( 
        <CustomerDetailsModal
          isOpen={isCustomerDetailsModalOpen}
          onClose={() => { setIsCustomerDetailsModalOpen(false); setSelectedCustomerForDetails(null); setCustomerTransactionsList([]); setCustomerOrdersAsClientList([]); }}
          customer={selectedCustomerForDetails} transactions={customerTransactionsList} ordersAsClient={customerOrdersAsClientList} isLoading={isLoadingCustomerDetails}
        />
       )}
        {showScrollToTop && (
          <Button
            onClick={scrollToTop}
            className="fixed bottom-6 left-6 z-50 h-12 w-12 rounded-full shadow-lg"
            size="icon"
          >
            <ArrowUp className="h-6 w-6" />
          </Button>
        )}
    </div>
  );
}

export default function MainDashboard(props: MainDashboardProps) {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <MainDashboardComponent {...props} />
    </Suspense>
  )
}
