
// import type { Timestamp } from 'firebase/firestore'; // Not strictly needed if we convert to ISO string

export interface Item {
  id: string; // Firestore document ID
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
export type ItemFormData = Omit<Item, 'id' | 'createdAt'>;

// Used for EditItemModal (with all optional fields for partial updates)
export type ItemPatchData = Partial<ItemFormData>;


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

// This type might still be useful for simpler patches not involving items.
// However, with full order editing, OrderEditFormData is primary.
export type OrderPatchData = {
  customerName?: string;
  phoneNumber?: string;
  notes?: string;
  discountAmount?: number;
  // deliveryStatus is handled separately
  // items array changes are handled by a more complex mechanism via OrderEditFormData
};

