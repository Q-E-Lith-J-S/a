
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
export type OrderDivisionStatus = 'divided' | 'not_divided';

// Used for individual filter selection, allowing "all"
export type FilterableOrderStatus = OrderStatus | 'all';
export type FilterableDivisionStatus = OrderDivisionStatus | 'all';

// Represents the type of value coming from a stat card click
export type SalesFilterType = OrderStatus | OrderDivisionStatus | 'all';


export interface Order {
  id: string;
  customerName: string;
  saleChannel: 'client' | 'customer';
  totalSalePrice: number; // Final price after any discount, this is what the customer pays.
  calculatedTotalSalePrice: number; // Auto-calculated price of items before discount (for reference on the order if needed)
  discountAmount?: number; // The amount of discount applied
  totalPurchaseCost: number; // Sum of purchasePriceAtSale * quantity for all items
  totalProfit: number; // totalSalePrice (net) - totalPurchaseCost
  phoneNumber?: string;
  notes?: string;
  deliveryStatus: OrderStatus;
  divisionStatus: OrderDivisionStatus; // Added new field, default to 'not_divided'
  items: OrderItem[];
  createdAt: string; // ISO date string
}
