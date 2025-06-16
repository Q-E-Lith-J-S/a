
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
  // quantityInStock is part of the Firestore document for items
  quantityInStock: number;
}

// Used for AddItemModal and EditItemModal (without id, createdAt, quantityInStock)
export type ItemFormData = Omit<Item, 'id' | 'createdAt' | 'quantityInStock'>;
// Used for EditItemModal (with all optional fields for partial updates)
export type ItemPatchData = Partial<ItemFormData>;


export interface OrderItem {
  itemId: string; // Firestore document ID of the item
  itemName: string;
  quantity: number;
  priceAtSale: number;
  purchasePriceAtSale: number;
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
  totalSalePrice: number;
  calculatedTotalSalePrice: number; // Subtotal before overall discount
  discountAmount?: number;
  totalPurchaseCost: number;
  totalProfit: number;
  phoneNumber?: string;
  notes?: string;
  deliveryStatus: OrderStatus;
  divisionStatus: OrderDivisionStatus;
  items: OrderItem[];
  createdAt: string; // ISO date string (converted from Firestore Timestamp on read)
}

export type OrderPatchData = {
  customerName?: string;
  phoneNumber?: string;
  notes?: string;
  discountAmount?: number;
  // deliveryStatus is handled separately by its own select
  // saleChannel is not editable for now to simplify logic
};
