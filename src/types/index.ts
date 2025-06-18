
// import type { Timestamp } from 'firebase/firestore'; // Not strictly needed if we convert to ISO string

export interface Item {
  id: string; // Firestore document ID
  storeId: string; // Added: ID of the store this item belongs to
  name: string;
  purchasePrice: number;
  clientSalePrice: number;
  customerSalePrice: number;
  measurements?: string;
  notes?: string;
  imageUrl?: string;
  createdAt: string; // ISO date string (converted from Firestore Timestamp on read)
  quantityInStock: number;
}

// Used for AddItemModal and EditItemModal (without id, createdAt)
// Now includes quantityInStock for editing from inventory
export type ItemFormData = Omit<Item, 'id' | 'createdAt' | 'storeId'>; // storeId will be added by handler

// Used for EditItemModal (with all optional fields for partial updates)
export type ItemPatchData = Partial<Omit<Item, 'id' | 'createdAt' | 'storeId'>>;


export interface OrderItem {
  itemId: string; // Firestore document ID of the item
  itemName: string;
  quantity: number;
  priceAtSale: number; // Sale price per unit at the time of original sale/addition
  purchasePriceAtSale: number; // Purchase price per unit at the time of original sale/addition
  imageUrl?: string;
}

export type OrderStatus = 'pending' | 'delivered' | 'returned';
export type OrderDivisionStatus = 'divided' | 'not_divided';

export type FilterableOrderStatus = OrderStatus | 'all';
export type FilterableDivisionStatus = OrderDivisionStatus | 'all';

export type SalesFilterType = OrderStatus | OrderDivisionStatus | 'all';

export interface Order {
  id: string; // Firestore document ID
  storeId: string; // Added: ID of the store this order belongs to
  customerName: string;
  saleChannel: 'client' | 'customer';
  totalSalePrice: number; // Final price after discount
  calculatedTotalSalePrice: number; // Subtotal of items (priceAtSale * quantity) before overall discount
  discountAmount?: number;
  totalPurchaseCost: number; // Sum of (purchasePriceAtSale * quantity) for items
  totalProfit: number; // totalSalePrice - totalPurchaseCost
  phoneNumber?: string;
  notes?: string;
  deliveryStatus: OrderStatus;
  divisionStatus: OrderDivisionStatus;
  items: OrderItem[];
  createdAt: string; // ISO date string (converted from Firestore Timestamp on read)
}

// Data structure for editing an order, including potentially modified items
export interface OrderEditFormData {
  customerName: string;
  phoneNumber?: string;
  notes?: string;
  discountAmount: number; 
  items: OrderItem[]; // The new/modified list of items for the order
  // saleChannel is part of the original order and needed for new item pricing
  saleChannel: 'client' | 'customer'; 
}

export type OrderPatchData = {
  customerName?: string;
  phoneNumber?: string;
  notes?: string;
  discountAmount?: number;
};

// Store Interface
export type TabKey = 'items' | 'inventory' | 'sales' | 'customers';

export interface StoreMemberPermissions {
  canViewItems: boolean;
  canViewInventory: boolean;
  canViewSales: boolean;
  canViewCustomers: boolean;
}

export interface Store {
  id: string;
  name: string;
  ownerId: string;
  memberIds: string[]; // Array of user UIDs
  memberUsernames?: { [userId: string]: string }; // Optional: map UID to username for display
  memberPermissions?: {
    [userId: string]: Partial<StoreMemberPermissions>; // Permissions per member
  };
  createdAt: string; // ISO date string
  joinCode?: string; // For allowing others to join the store
}

// Customer Interface
export interface Customer {
  id: string; // Firestore document ID
  storeId: string;
  name: string;
  phone: string;
  address?: string;
  status: string; // e.g., "نشط", "غير نشط", "متوقع"
  deliveryType?: string; 
  region?: string; 
  createdAt: string; // ISO date string
  updatedAt?: string; // ISO date string
  lastTransactionDate?: string; // ISO date string for the latest transaction
}

export type CustomerFormData = Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'storeId' | 'lastTransactionDate'>;
export type CustomerPatchData = Partial<Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'storeId' | 'lastTransactionDate'>>;


// Customer Transaction Interface (based on old system)
export type CustomerTransactionStatus = 'قيد المعالجة' | 'تم التوصيل' | 'راجع';

export interface CustomerTransaction {
  id: string; // Firestore document ID
  customerId: string; // ID of the parent Customer document
  storeId: string; // ID of the store this transaction belongs to

  itemCost: number; // تكلفة البند على التاجر
  mySellingPriceToCustomer: number; // سعر بيع التاجر للعميل (الوسيط)
  customerSellingPriceToBuyer: number; // سعر بيع العميل (الوسيط) للزبون النهائي
  finalDeliveryFeeToBuyer: number; // رسوم التوصيل النهائية التي يدفعها الزبون النهائي

  date: string; // ISO date string
  description?: string;
  
  buyerName?: string; // اسم الزبون النهائي
  buyerPhone?: string; // هاتف الزبون النهائي
  buyerAddress?: string; // عنوان الزبون النهائي
  orderStatus: CustomerTransactionStatus; // حالة الطلب مع الزبون النهائي

  // Calculated fields (can be stored or calculated on the fly)
  traderProfit: number; // ربح التاجر: mySellingPriceToCustomer - itemCost
  customerProfit: number; // ربح العميل: customerSellingPriceToBuyer - mySellingPriceToCustomer - finalDeliveryFeeToBuyer
  totalValueToBuyer: number; // القيمة الإجمالية على الزبون النهائي: customerSellingPriceToBuyer + finalDeliveryFeeToBuyer
  
  createdAt: string; // ISO date string for Firestore timestamp
}

export type CustomerTransactionFormData = Omit<CustomerTransaction, 'id' | 'customerId' | 'storeId' | 'createdAt' | 'traderProfit' | 'customerProfit' | 'totalValueToBuyer'>;
export type CustomerTransactionPatchData = Partial<CustomerTransactionFormData>;

