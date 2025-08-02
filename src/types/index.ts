

export type UserRole = 'owner' | 'admin' | 'assistant' | 'client';

export interface Item {
  id: string; 
  storeId: string; 
  name: string;
  purchasePrice: number;
  clientSalePrice: number;
  customerSalePrice: number;
  minSalePrice?: number;
  maxSalePrice?: number;
  measurements?: string;
  notes?: string;
  imageUrls?: string[];
  createdAt: string; 
  quantityInStock: number;
}

export type ItemFormData = {
  name: string;
  purchasePrice: number;
  clientSalePrice: number;
  customerSalePrice: number;
  quantityInStock: number;
  minSalePrice?: number;
  maxSalePrice?: number;
  measurements?: string;
  notes?: string;
  imageFiles?: File[] | null;
};

export type ItemPatchData = Partial<Omit<Item, 'id' | 'createdAt' | 'storeId'>> & {
  imageFiles?: File[] | null;
};


export interface OrderItem {
  itemId?: string; 
  itemName: string; 
  quantity: number;
  priceAtSale: number; 
  purchasePriceAtSale: number; 
  imageUrl?: string; 
  isCustom?: boolean; 
}

export type OrderStatus = 'pending' | 'delivered' | 'returned';
export type OrderDivisionStatus = 'divided' | 'not_divided';

export type FilterableOrderStatus = OrderStatus | 'all';
export type FilterableDivisionStatus = OrderDivisionStatus | 'all';

export type SalesFilterType = OrderStatus | OrderDivisionStatus | 'all';
export type CustomerTransactionStatus = 'قيد المعالجة' | 'تم التوصيل' | 'راجع';


export interface Order {
  id: string; 
  storeId: string;
  orderPlacerUserId: string; 

  // Final recipient of the order, could be a direct customer or a secondary client.
  finalBuyerName: string; 
  finalBuyerPhone?: string;
  finalBuyerAddress?: string;
  
  // The primary client who is buying from the store.
  // This is only relevant if saleChannel is 'client'.
  selectedCustomerId?: string; 
  // Name/phone of the client buying from the store. This might be a one-off client not in the DB.
  recipientName?: string; 
  recipientPhone?: string; 
  
  saleChannel: 'client' | 'customer'; 
  items: OrderItem[];
  
  calculatedTotalItemSalePrice: number; 
  discountAmount?: number;
  totalSalePrice: number; // The price the STORE is selling for. To the primary client if channel is 'client'.
  totalPurchaseCost: number; 
  totalProfit: number; // Store's profit

  deliveryStatus: OrderStatus; 
  divisionStatus: OrderDivisionStatus;
  notes?: string; 
  imageUrls?: string[];
  createdAt: string; 

  // Secondary sale details. This is when the primary client resells the order.
  isSecondarySale?: boolean;
  // This is the price the PRIMARY client sells to the FINAL buyer.
  primaryClientSalePriceToSecondary?: number;

  // Deprecated fields, kept for compatibility, replaced by finalBuyer...
  secondaryClientId?: string;
  secondaryClientName?: string;
  secondaryClientPhone?: string;
}

export interface OrderEditFormData {
  finalBuyerName: string; 
  finalBuyerPhone?: string;  
  finalBuyerAddress?: string; 
  
  notes?: string;
  discountAmount: number; 
  items: OrderItem[];
  newImageFiles?: File[];
  
  saleChannel: 'client' | 'customer'; 
  selectedCustomerId?: string; 
  intermediaryClientName?: string; 
  intermediaryClientPhone?: string; 
  
  isSecondarySale?: boolean;
  primaryClientSalePriceToSecondary?: number;
}

export type TabKey = 'overview' | 'items' | 'inventory' | 'sales' | 'customers' | 'ai-chat'; 

export interface StoreMemberPermissions {
  canViewOverview: boolean;
  canViewItems: boolean;
  canViewInventory: boolean;
  canViewSales: boolean;
  canViewCustomersTab: boolean;
  canUseAiChat: boolean;
  canAddItems: boolean;
  canEditItems: boolean;
  canDeleteItems: boolean;
  canSeePurchasePrices: boolean;
  canAddCustomers: boolean;
  canEditCustomers: boolean;
  canDeleteCustomers: boolean;
  canEditAllOrders: boolean;
  canDeleteAllOrders: boolean;
  canChangeOrderStatusForAll: boolean;
  canManageStoreSettings: boolean;
  canManageMembers: boolean;
  canAssignRoles: boolean;
  canTransferOwnership: boolean;
  canSeeJoinCode: boolean;
  canManageApiKeys: boolean;
}

export interface Store {
  id: string;
  name: string;
  description?: string;
  welcomeMessage?: string;
  ownerId: string;
  memberIds: string[]; 
  memberUsernames?: { [userId: string]: string }; 
  memberRoles?: { [userId: string]: UserRole }; 
  memberPermissions?: { 
    [userId: string]: Partial<StoreMemberPermissions>; 
  };
  createdAt: string; 
  joinCode?: string; 
}

export interface Customer {
  id: string; 
  storeId: string;
  name: string; 
  phone: string;
  address?: string;
  status: string; 
  deliveryType?: string; 
  region?: string; 
  linkedUserId?: string; 
  createdAt: string; 
  updatedAt?: string; 
  lastTransactionDate?: string; 
}

export type CustomerFormData = Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'storeId' | 'lastTransactionDate'>;
export type CustomerPatchData = Partial<Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'storeId' | 'lastTransactionDate'>>;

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
    
export interface ApiKey {
  id: string;
  name: string;
  key?: string; // Key is only available on creation, not when fetched
  storeId: string;
  createdAt: string;
  firstChars: string;
  createdBy: string;
}

export interface ChatMessage {
    id: string;
    role: 'user' | 'model';
    content: string;
    imageUrl?: string; // Kept for potential future use, though not directly sent to agent
    createdAt: any; 
}

export interface Notification {
  id: string;
  storeId: string;
  userId: string; // The user who receives the notification
  title: string;
  message: string;
  link: string;
  isRead: boolean;
  createdAt: string; // ISO string
  type: 'new_order' | 'stock_alert' | 'system_message';
}
