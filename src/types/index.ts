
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
  itemId?: string; // Firestore document ID of the item, OPTIONAL for custom products
  itemName: string; // Name of the item (from inventory or custom)
  quantity: number;
  priceAtSale: number; // Sale price per unit for this order (from inventory or custom)
  purchasePriceAtSale: number; // Purchase price per unit for this order (from inventory or custom)
  imageUrl?: string; // Only for inventory items
  isCustom?: boolean; // Flag to identify custom products
}

export type OrderStatus = 'pending' | 'delivered' | 'returned';
export type OrderDivisionStatus = 'divided' | 'not_divided';

export type FilterableOrderStatus = OrderStatus | 'all';
export type FilterableDivisionStatus = OrderDivisionStatus | 'all';

export type SalesFilterType = OrderStatus | OrderDivisionStatus | 'all';

// This type is specifically for the status of the intermediary's sale to their final buyer
export type CustomerTransactionStatus = 'قيد المعالجة' | 'تم التوصيل' | 'راجع';


export interface Order {
  id: string; // Firestore document ID
  storeId: string;

  // Details of who is receiving this order from the store
  recipientName: string; 
  recipientPhone?: string;
  selectedCustomerId?: string; 

  saleChannel: 'client' | 'customer'; 
  items: OrderItem[];
  
  calculatedTotalItemSalePrice: number; 
  discountAmount?: number;
  totalSalePrice: number; 
  totalPurchaseCost: number; 
  totalProfit: number; 

  deliveryStatus: OrderStatus; 
  divisionStatus: OrderDivisionStatus;
  notes?: string; 
  createdAt: string; 

  isIntermediarySale?: boolean; 
  
  finalBuyerName?: string; 
  finalBuyerPhone?: string; 
  finalBuyerAddress?: string;
  intermediaryResalePrice?: number; 
  intermediaryDeliveryFee?: number; 
  intermediaryOrderStatus?: CustomerTransactionStatus; 
  
  // Kept for backward compatibility.
  customerName?: string; 
  phoneNumber?: string;
}


// Data structure for editing an order, including potentially modified items
export interface OrderEditFormData {
  customerName: string; // Corresponds to Order.recipientName
  phoneNumber?: string;  // Corresponds to Order.recipientPhone
  notes?: string;
  discountAmount: number; 
  items: OrderItem[]; // Can include custom items
  saleChannel: 'client' | 'customer'; 
  // Intermediary fields are NOT part of this simplified edit form for now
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
  memberIds: string[]; 
  memberUsernames?: { [userId: string]: string }; 
  memberPermissions?: {
    [userId: string]: Partial<StoreMemberPermissions>; 
  };
  createdAt: string; 
  joinCode?: string; 
}

// Customer Interface
export interface Customer {
  id: string; 
  storeId: string;
  name: string;
  phone: string;
  address?: string;
  status: string; 
  deliveryType?: string; 
  region?: string; 
  createdAt: string; 
  updatedAt?: string; 
  lastTransactionDate?: string; 
}

export type CustomerFormData = Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'storeId' | 'lastTransactionDate'>;
export type CustomerPatchData = Partial<Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'storeId' | 'lastTransactionDate'>>;


// Customer Transaction Interface (Now primarily for non-order based financial entries)
export interface CustomerTransaction {
  id: string; 
  customerId: string; 
  storeId: string; 

  itemCost: number; 
  mySellingPriceToCustomer: number; 
  customerSellingPriceToBuyer: number; 
  finalDeliveryFeeToBuyer: number; 

  date: string; 
  description?: string;
  
  buyerName?: string; 
  buyerPhone?: string; 
  buyerAddress?: string; 
  orderStatus: CustomerTransactionStatus; 

  traderProfit: number; 
  customerProfit: number; 
  totalValueToBuyer: number; 
  
  createdAt: string; 
}

export type CustomerTransactionFormData = Omit<CustomerTransaction, 'id' | 'customerId' | 'storeId' | 'createdAt' | 'traderProfit' | 'customerProfit' | 'totalValueToBuyer'>;
export type CustomerTransactionPatchData = Partial<CustomerTransactionFormData>;

    
