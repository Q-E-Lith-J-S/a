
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

// This type is specifically for the status of the intermediary's sale to their final buyer
export type CustomerTransactionStatus = 'قيد المعالجة' | 'تم التوصيل' | 'راجع';


export interface Order {
  id: string; // Firestore document ID
  storeId: string;

  // Details of who is receiving this order from the store
  // recipientName should always be populated, either from selected customer or manual input.
  recipientName: string; 
  recipientPhone?: string;
  // selectedCustomerId is set if an existing customer from the 'customers' collection is chosen
  selectedCustomerId?: string; 

  saleChannel: 'client' | 'customer'; // Determines pricing for items in THIS order
  items: OrderItem[];
  
  // Store's financials for this order
  calculatedTotalItemSalePrice: number; // Sum of (item.priceAtSale * item.quantity) before overall discount
  discountAmount?: number;
  totalSalePrice: number; // Final price store charges the recipient (calculatedTotalItemSalePrice - discountAmount)
  totalPurchaseCost: number; // Store's cost for items in this order
  totalProfit: number; // Store's profit from this order (totalSalePrice - totalPurchaseCost)

  deliveryStatus: OrderStatus; // Store's delivery status to the recipient
  divisionStatus: OrderDivisionStatus;
  notes?: string; // Store's notes for this order
  createdAt: string; // ISO date string

  // --- Fields for Intermediary Re-Sale (if selectedCustomerId is an intermediary and they resell this order) ---
  isIntermediarySale?: boolean; // Flag: true if the selectedCustomer is reselling this order's contents
  
  // Details of the intermediary's sale to their final buyer
  finalBuyerName?: string; 
  finalBuyerPhone?: string; 
  finalBuyerAddress?: string;
  intermediaryResalePrice?: number; // Total amount intermediary sells for to their final buyer
  intermediaryDeliveryFee?: number; // Delivery fee intermediary charges their final buyer
  intermediaryOrderStatus?: CustomerTransactionStatus; // Status of the intermediary's sale to their final buyer
  // Intermediary's profit for this specific resale could be calculated as:
  // intermediaryResalePrice - totalSalePrice (what they paid the store) - intermediaryDeliveryFee
  
  // Kept for backward compatibility if older orders exist with this field.
  // New orders should use recipientName.
  customerName?: string; 
  phoneNumber?: string;
}


// Data structure for editing an order, including potentially modified items
export interface OrderEditFormData {
  // customerName: string; // This should likely be recipientName if we align
  // For editing, we'll stick to original fields as recipient/intermediary logic is complex for edit
  customerName: string; // Corresponds to Order.recipientName in new orders.
  phoneNumber?: string;  // Corresponds to Order.recipientPhone in new orders.
  notes?: string;
  discountAmount: number; 
  items: OrderItem[];
  saleChannel: 'client' | 'customer'; 
  // TODO: Add intermediary fields to edit form if needed
}

export type OrderPatchData = {
  customerName?: string; // Should be recipientName
  phoneNumber?: string;  // Should be recipientPhone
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
  lastTransactionDate?: string; // ISO date string for the latest transaction (Order or CustomerTransaction)
}

export type CustomerFormData = Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'storeId' | 'lastTransactionDate'>;
export type CustomerPatchData = Partial<Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'storeId' | 'lastTransactionDate'>>;


// Customer Transaction Interface (Now primarily for non-order based financial entries)
export interface CustomerTransaction {
  id: string; // Firestore document ID
  customerId: string; // ID of the parent Customer document
  storeId: string; // ID of the store this transaction belongs to

  // Fields from the old system, representing direct financial interaction with customer
  itemCost: number; // e.g. cost of a service provided, or base for a manual entry
  mySellingPriceToCustomer: number; // Price charged to customer for this transaction
  customerSellingPriceToBuyer: number; // Only if this transaction itself represents an intermediary sale (less common now)
  finalDeliveryFeeToBuyer: number; // Only if this transaction itself represents an intermediary sale

  date: string; // ISO date string
  description?: string;
  
  buyerName?: string; 
  buyerPhone?: string; 
  buyerAddress?: string; 
  orderStatus: CustomerTransactionStatus; // Status if this transaction is an "order"

  traderProfit: number; 
  customerProfit: number; 
  totalValueToBuyer: number; 
  
  createdAt: string; // ISO date string for Firestore timestamp
}

export type CustomerTransactionFormData = Omit<CustomerTransaction, 'id' | 'customerId' | 'storeId' | 'createdAt' | 'traderProfit' | 'customerProfit' | 'totalValueToBuyer'>;
export type CustomerTransactionPatchData = Partial<CustomerTransactionFormData>;

    
