export type Role = 'CUSTOMER' | 'ADMIN'
export type Gender = 'MEN' | 'WOMEN' | 'UNISEX'
export type OrderStatus = 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'
export type Availability = 'AVAILABLE' | 'INACTIVE' | 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK'
export interface User {
  id: number
  fullName: string
  email: string
  role: Role
  createdAt: string
}
export interface PaginationInfo {
  page: number
  limit: number
  total: number
  totalPages: number
}
export interface Category {
  id: number
  slug: string
  name: string
  imageUrl?: string | null
  description?: string | null
  productCount?: number
  _count?: { products: number }
}
export interface ProductImage {
  id: number
  url: string
  altText?: string | null
  sortOrder: number
}
export interface Product {
  id: number
  categoryId: number
  category: Category
  name: string
  description?: string
  sku?: string
  price: number
  discountedPrice: number | null
  effectivePrice: number
  discountPercentage: number
  stock: number
  gender: Gender
  brand?: string | null
  material?: string | null
  color?: string | null
  style?: string | null
  careInstructions?: string | null
  images: ProductImage[]
  isFeatured: boolean
  isActive?: boolean
  version?: number
}
export interface ProductPage {
  products: Product[]
  pagination: PaginationInfo
  inventory?: {
    totalProducts: number
    activeProducts: number
    lowStock: number
    outOfStock: number
  }
}
export interface ReviewedItem {
  productId: number
  quantity: number
  price: number
  discountedPrice: number | null
}
export interface CartItem extends ReviewedItem {
  name: string
  stock: number
  effectivePrice: number
  imageUrl: string | null
  availability: Availability
  priceChanged: boolean
}
export interface Totals {
  subtotal: number
  discountTotal: number
  total: number
}
export interface Cart extends Totals {
  id: number | null
  items: CartItem[]
  canCheckout: boolean
}
export interface OrderItem {
  productId: number
  productName: string
  imageUrl: string
  quantity: number
  originalUnitPrice: number
  finalUnitPrice: number
  lineTotal: number
}
export interface Order extends Totals {
  id: number
  orderNumber: string
  status: OrderStatus
  createdAt: string
  itemCount?: number
  items?: OrderItem[]
  user?: User | null
  completedAt?: string | null
  cancelledAt?: string | null
}
export interface OrderPage {
  orders: Order[]
  pagination: PaginationInfo
}
export interface Customer extends User {
  totalOrders: number
  totalPurchases: number
  recentOrders?: Order[]
}
export interface CustomerPage {
  customers: Customer[]
  purchasingCustomers: number
  pagination: PaginationInfo
}
export interface Dashboard {
  totalRevenue: number
  totalOrders: number
  totalProducts: number
  activeProducts: number
  totalCustomers: number
  sales: { date: string; revenue: number; orders: number }[]
  orderStatuses: Record<OrderStatus, number>
  stockAlerts: { id: number; name: string; sku: string; stock: number; version: number }[]
  recentOrders: Order[]
}
export interface ConversationEntry {
  role: 'user' | 'assistant'
  content: string
}
export interface Recommendation {
  id: number
  name: string
  price: number
  category: string
  imageUrl: string | null
  productUrl: string
  quantity?: number
}
export interface AssistantReply {
  message: string
  mode: 'none' | 'alternatives' | 'combination'
  products: Recommendation[]
  combinedTotal?: number
}
export interface Collections {
  data?: { categories: Category[] }
  loading: boolean
  issue: unknown
  refresh: () => void
}
export interface StoreActions {
  collections: Collections
  openCart: () => void
  openAssistant: () => void
}
export interface PendingCheckout {
  key: string
  items: ReviewedItem[]
  customerId: number
}
