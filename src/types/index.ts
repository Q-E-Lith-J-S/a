export interface Item {
  id: string;
  name: string;
  purchasePrice: number;
  clientSalePrice: number;
  customerSalePrice: number;
  measurements?: string;
  notes?: string;
  imageUrl?: string;
  createdAt: string; // ISO date string
  quantityInStock: number;
}

export interface OrderItem {
  itemId: string;
  itemName: string;
  quantity: number;
  priceAtSale: number; // Price (client or customer) at the time of sale
  purchasePriceAtSale: number; // Purchase price at the time of sale
  imageUrl?: string;
}

export type OrderStatus = 'pending' | 'delivered' | 'returned';

export interface Order {
  id: string;
  customerName: string;
  saleChannel: 'client' | 'customer';
  totalSalePrice: number; // Could be auto-calculated or manually overridden
  calculatedTotalSalePrice: number; // Store the auto-calculated one for reference
  totalPurchaseCost: number; // Sum of purchasePriceAtSale * quantity for all items
  totalProfit: number; // totalSalePrice - totalPurchaseCost
  phoneNumber?: string;
  notes?: string;
  deliveryStatus: OrderStatus;
  items: OrderItem[];
  createdAt: string; // ISO date string
}
