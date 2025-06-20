

export type UserRole = 'owner' | 'admin' | 'assistant' | 'client';

export interface Item {
  id: string; 
  storeId: string; 
  name: string;
  purchasePrice: number;
  clientSalePrice: number;
  customerSalePrice: number;
  measurements?: string;
  notes?: string;
  imageUrl?: string;
  createdAt: string; 
  quantityInStock: number;
}

export type ItemFormData = Omit<Item, 'id' | 'createdAt' | 'storeId'>; 
export type ItemPatchData = Partial<Omit<Item, 'id' | 'createdAt' | 'storeId'>>;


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
  orderPlacerUserId?: string; // ID of the user who placed the order

  finalBuyerName: string; 
  finalBuyerPhone?: string;
  finalBuyerAddress?: string;
  
  selectedCustomerId?: string; 
  recipientName?: string; 
  recipientPhone?: string; 
  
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
  intermediaryResalePrice?: number; 
  intermediaryDeliveryFee?: number; 
  intermediaryOrderStatus?: CustomerTransactionStatus; 
}

export interface OrderEditFormData {
  finalBuyerName: string; 
  finalBuyerPhone?: string;  
  finalBuyerAddress?: string; 
  
  notes?: string;
  discountAmount: number; 
  items: OrderItem[]; 
  
  saleChannel: 'client' | 'customer'; 
  selectedCustomerId?: string; 
  intermediaryClientName?: string; 
  intermediaryClientPhone?: string; 
  
  isIntermediarySale?: boolean; 
  intermediaryResalePrice?: number; 
  intermediaryDeliveryFee?: number; 
  intermediaryOrderStatus?: CustomerTransactionStatus; 
}

export type TabKey = 'overview' | 'items' | 'inventory' | 'sales' | 'customers'; 

export interface StoreMemberPermissions {
  // View permissions (largely driven by role now, but can be fine-tuned)
  canViewOverview: boolean;
  canViewItems: boolean;
  canViewInventory: boolean;
  canViewSales: boolean;
  canViewCustomersTab: boolean; // Specific for tab visibility

  // Item related
  canAddItems: boolean;
  canEditItems: boolean;
  canDeleteItems: boolean;
  canSeePurchasePrices: boolean; // Crucial for inventory display

  // Customer related
  canAddCustomers: boolean;
  canEditCustomers: boolean;
  canDeleteCustomers: boolean;
  
  // Order related
  canEditAllOrders: boolean; // Can edit orders not placed by them
  canDeleteAllOrders: boolean; // Can delete orders not placed by them
  canChangeOrderStatusForAll: boolean; // Can change status of orders not placed by them

  // Store management
  canManageStoreSettings: boolean; // e.g., edit store name
  canManageMembers: boolean; // Add/remove members, change basic permissions (not roles)
  canAssignRoles: boolean; // Change other users' roles (Owner, Admin)
  canTransferOwnership: boolean; // Owner only
  canSeeJoinCode: boolean; // Owner only
}

export interface Store {
  id: string;
  name: string;
  ownerId: string;
  memberIds: string[]; 
  memberUsernames?: { [userId: string]: string }; 
  memberRoles: { [userId: string]: UserRole }; // Role for each member
  memberPermissions?: { // Optional: Fine-grained overrides, less used now
    [userId: string]: Partial<StoreMemberPermissions>; 
  };
  createdAt: string; 
  joinCode?: string; 
}

export interface Customer {
  id: string; 
  storeId: string;
  name: string; // Can be username if linked
  phone: string;
  address?: string;
  status: string; 
  deliveryType?: string; 
  region?: string; 
  linkedUserId?: string; // ID of the Firebase user this customer record is linked to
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
    
