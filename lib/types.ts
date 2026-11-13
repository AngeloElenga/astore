// Types pour la plateforme de livraison

export type UserRole = "client" | "vendeur" | "livreur" | "admin"

export type OrderStatus = 
  | "en_attente"
  | "acceptee"
  | "en_preparation"
  | "prete"
  | "en_livraison"
  | "livree"
  | "annulee"

export type DeliveryStatus =
  | "assignee"
  | "acceptee"
  | "en_cours"
  | "arrivee"
  | "confirmee"

export interface User {
  id: string
  email: string
  name: string
  phone: string
  role: UserRole
  avatar?: string
  isActive: boolean
  createdAt: Date
}

export interface Client extends User {
  role: "client"
  addresses: Address[]
}

export interface Vendor extends User {
  role: "vendeur"
  businessName: string
  businessDescription?: string
  businessAddress: Address
  isValidated: boolean
  commission: number
}

export interface Driver extends User {
  role: "livreur"
  vehicleType: string
  licensePlate?: string
  isValidated: boolean
  isAvailable: boolean
  currentLocation?: Location
}

export interface Admin extends User {
  role: "admin"
  permissions: string[]
}

export interface Address {
  id: string
  label: string
  street: string
  city: string
  postalCode?: string
  country: string
  location: Location
  isDefault: boolean
}

export interface Location {
  latitude: number
  longitude: number
}

export interface Category {
  id: string
  name: string
  slug: string
  icon?: string
  description?: string
  productCount: number
}

export interface Product {
  id: string
  name: string
  description: string
  price: number
  images: string[]
  category: Category
  vendor: Vendor
  isActive: boolean
  stock: number
  createdAt: Date
}

export interface CartItem {
  product: Product
  quantity: number
}

export interface Cart {
  items: CartItem[]
  total: number
}

export interface Order {
  id: string
  orderNumber: string
  client: Client
  items: OrderItem[]
  status: OrderStatus
  deliveryAddress: Address
  subtotal: number
  deliveryFee: number
  serviceFee: number
  total: number
  driver?: Driver
  createdAt: Date
  updatedAt: Date
  estimatedDelivery?: Date
}

export interface OrderItem {
  product: Product
  quantity: number
  unitPrice: number
  total: number
}

export interface Delivery {
  id: string
  order: Order
  driver: Driver
  status: DeliveryStatus
  pickupLocation: Location
  deliveryLocation: Location
  currentLocation?: Location
  startedAt?: Date
  completedAt?: Date
  estimatedArrival?: Date
}

export interface DashboardStats {
  totalOrders: number
  pendingOrders: number
  completedOrders: number
  totalRevenue: number
  todayOrders: number
  activeDeliveries: number
}
