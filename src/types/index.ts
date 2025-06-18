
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

  // Details of the intermediary client, if applicable (when saleChannel is 'client')
  recipientName?: string; // Name of the intermediary client for this order
  recipientPhone?: string; // Phone of the intermediary client for this order
  selectedCustomerId?: string; // ID of the selected intermediary client

  // Details of the final buyer/recipient (ALWAYS PRESENT)
  finalBuyerName: string; // Name of the person ultimately receiving the order
  finalBuyerPhone?: string;
  finalBuyerAddress?: string;
  
  saleChannel: 'client' | 'customer'; 
  items: OrderItem[];
  
  calculatedTotalItemSalePrice: number; 
  discountAmount?: number;
  totalSalePrice: number; // Price store sells at (to client or direct customer)
  totalPurchaseCost: number; 
  totalProfit: number; // Store's profit

  deliveryStatus: OrderStatus; 
  divisionStatus: OrderDivisionStatus;
  notes?: string; 
  createdAt: string; 

  // Intermediary (Client's) resale details, if applicable (when saleChannel is 'client' and isIntermediarySale is true)
  isIntermediarySale?: boolean; 
  intermediaryResalePrice?: number; // Price the client resells at to finalBuyer
  intermediaryDeliveryFee?: number; // Client's delivery fee to finalBuyer
  intermediaryOrderStatus?: CustomerTransactionStatus; 
  
  // Kept for backward compatibility or specific scenarios, but primary focus is on finalBuyerName for recipient.
  customerName?: string; // Could be deprecated or used as a fallback for finalBuyerName if it's missing in old data
  phoneNumber?: string; // Could be deprecated or used as a fallback for finalBuyerPhone if it's missing in old data
}


// Data structure for editing an order
export interface OrderEditFormData {
  // Corresponds to Order.finalBuyerName - this is the main recipient of the order
  customerName: string; // Will be mapped to finalBuyerName
  phoneNumber?: string;  // Will be mapped to finalBuyerPhone
  
  notes?: string;
  discountAmount: number; 
  items: OrderItem[]; 
  saleChannel: 'client' | 'customer'; 

  // For editing intermediary client details if the saleChannel is 'client'
  intermediaryClientName?: string; // Will be mapped to Order.recipientName
  intermediaryClientPhone?: string; // Will be mapped to Order.recipientPhone
  // selectedCustomerId is typically not changed during edit in this simple form, but could be added if needed
}

export type OrderPatchData = {
  customerName?: string; // This would map to finalBuyerName in practice
  phoneNumber?: string;  // This would map to finalBuyerPhone
  notes?: string;
  discountAmount?: number;
  // Potentially add client details here if they are editable separately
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

// Customer Interface - these are your intermediary clients primarily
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
  customerId: string; // ID of the intermediary client
  storeId: string; 

  itemCost: number; // Original cost of item to the store owner
  mySellingPriceToCustomer: number; // Price store owner sold to intermediary client
  customerSellingPriceToBuyer: number; // Price intermediary client sold to final buyer
  finalDeliveryFeeToBuyer: number; // Delivery fee charged by client to final buyer

  date: string; 
  description?: string;
  
  buyerName?: string; // Final buyer's name (associated with this specific transaction)
  buyerPhone?: string; // Final buyer's phone
  buyerAddress?: string; // Final buyer's address
  orderStatus: CustomerTransactionStatus; // Status of the client's sale to the final buyer

  traderProfit: number; // Store owner's profit from sale to client
  customerProfit: number; // Intermediary client's profit
  totalValueToBuyer: number; // Total cost for the final buyer
  
  createdAt: string; 
}

export type CustomerTransactionFormData = Omit<CustomerTransaction, 'id' | 'customerId' | 'storeId' | 'createdAt' | 'traderProfit' | 'customerProfit' | 'totalValueToBuyer'>;
export type CustomerTransactionPatchData = Partial<CustomerTransactionFormData>;

    
