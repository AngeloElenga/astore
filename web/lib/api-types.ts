export type FulfillmentMode = 'driver' | 'pickup' | 'vendor'
export type SizeClass = 'standard' | 'bulky' | 'xl'
export type Currency = 'USD' | 'CDF'
/** Unité de vente : le prix s'applique à une unité (pièce, kg, botte, caisse…) */
export type ProductUnit = 'piece' | 'kg' | 'g' | 'litre' | 'bunch' | 'crate' | 'bag' | 'pack'
export type UserRole = 'client' | 'vendeur' | 'livreur' | 'admin'
export type OrderStatus = 'en_attente' | 'acceptee' | 'en_preparation' | 'prete' | 'en_livraison' | 'livree' | 'annulee'
export type OrderPaymentStatus = 'unpaid' | 'paid' | 'cash_due' | 'refunded'
export type CheckoutStatus = 'pending_payment' | 'paid' | 'cash_due' | 'expired'
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'expired' | 'review' | 'refunded'
export type DeliveryStatus = 'assignee' | 'acceptee' | 'en_cours' | 'arrivee' | 'confirmee' | 'annulee' | 'retour' | 'retournee'
export type PaymentMethod = 'mobile_money' | 'cash'
export type MobileOperator = 'orange_money' | 'mpesa' | 'airtel_money' | 'afrimoney'
export type VehicleType = 'velo' | 'moto' | 'voiture' | 'camionnette'
export type TrafficLevel = 'green' | 'yellow' | 'red'

export interface Location { latitude: number; longitude: number }
export interface Rating { average: number | null; count: number }

export interface Paginated<T> {
  data: T[]
  links: { first: string | null; last: string | null; prev: string | null; next: string | null }
  meta: { current_page: number; last_page: number; per_page: number; total: number }
}

export interface VendorProfile {
  businessName: string
  businessDescription: string | null
  businessAddress: { street: string; district: string | null; city: string; location: Location }
  isValidated: boolean
}

export interface DriverProfile {
  vehicleType: VehicleType
  licensePlate: string | null
  isValidated: boolean
  isAvailable: boolean
  currentLocation: Location | null
}

export interface User {
  id: number
  name: string
  email: string
  phone: string | null
  /** Langue des notifications, SMS et e-mails */
  locale?: 'fr' | 'ln' | 'sw'
  role: UserRole
  avatar: string | null
  phoneVerified: boolean
  /** false : compte créé à la commande (sans mot de passe) */
  hasPassword?: boolean
  displayCurrency?: Currency | null
  /** Équipe admin */
  isSuperAdmin?: boolean
  adminTitle?: string | null
  adminPermissions?: string[]
  /** Employé d'une boutique */
  staffOf?: { vendorId: number; businessName: string; role: 'manager' | 'preparer' | 'catalog'; roleLabel: string; areas: string[] } | null
  emailVerified: boolean
  whatsappOptIn: boolean
  pushEnabled: boolean
  legalPending?: string[]
  vendorProfile?: VendorProfileData | null
  driverProfile?: (DriverProfileData & { hasIdDocumentPhoto?: boolean; idDocumentPhotoUrl?: string }) | null
  isValidated?: boolean
  isActive?: boolean
  createdAt: string
  twoFactorEnabled?: boolean
}

export interface Category {
  id: number
  name: string
  slug: string
  icon: string | null
  description: string | null
  isActive: boolean
  position: number
  productCount?: number
}

export interface Product {
  /** Le client peut proposer un prix (marchandage) */
  negotiable?: boolean
  /** Achat groupé proposé : prix débloqué quand « size » participants ont payé */
  groupBuy?: { price: number; size: number; hours: number } | null
  /** Objets lourds : standard | bulky | xl */
  sizeClass?: SizeClass
  depositPercent?: number | null
  /** Réservation avec acompte (véhicules…) : payé en ligne, le reste à la boutique */
  deposit?: { percent: number; amount: number } | null
  /** Stock au seuil d'alerte de la boutique */
  isLowStock?: boolean
  id: number
  name: string
  description: string
  price: number
  /** Prix payé aujourd'hui, promotion comprise */
  finalPrice?: number
  onSale?: boolean
  salePercent?: number | null
  salePrice?: number | null
  saleStartsAt?: string | null
  saleEndsAt?: string | null
  currency: Currency
  stock: number
  /** Unité de vente (pièce par défaut) et son libellé, ex. « caisse » */
  unit?: ProductUnit
  unitLabel?: string
  /** Produits frais : date de récolte (AAAA-MM-JJ), récolté aujourd'hui ou hier, mois de saison (vide = toute l'année) */
  harvestedAt?: string | null
  freshToday?: boolean
  seasonMonths?: number[]
  inSeason?: boolean
  /** Vente en gros : quantité minimale par commande, prix de gros dès « minQty » unités */
  minOrderQty?: number | null
  bulk?: { price: number; minQty: number } | null
  isActive: boolean
  /** Caractéristiques : valeurs brutes et liste lisible (fiche produit) */
  specs?: Record<string, string | number>
  specList?: { label: string; value: string; unit: string | null }[]
  /** Options qui créent des variantes (taille, couleur…) et variantes vendables */
  variantAttributes?: CategoryAttribute[]
  variants?: ProductVariant[]
  hasVariants?: boolean
  /** Produit à variantes : prix le plus bas et le plus haut, variante affichée par défaut */
  priceFrom?: number
  priceTo?: number
  defaultVariantId?: number
  /** Valeurs proposées par option : { contenance: ["33 cl", "1 L"] } */
  optionValues?: Record<string, string[]>
  images: string[]
  thumbnails: string[]
  gallery?: { id: number; url: string }[]
  category?: Category
  vendor?: { id: number; name: string; rating: Rating; verification?: VerificationTier; isProducer?: boolean; productionPlace?: string | null }
  rating: Rating
  blocked: boolean
  blockedReason?: string | null
  /** Signalement de l'IA (visible de l'équipe seulement) */
  aiFlag?: { category: string; label: string; reason: string | null; confidence: number | null } | null
  distanceKm?: number
  /** Vues de la fiche */
  viewsCount?: number
  createdAt: string
}

export interface Address {
  id: number
  label: string
  street: string
  district: string | null
  city: string
  postalCode: string | null
  country: string
  location: Location | null
  isDefault: boolean
}

export interface OrderItem { id: number; productId: number; variantId?: number | null; variant?: string | null; name: string; quantity: number; unitPrice: number; total: number }
export interface Person { id: number; name: string; phone?: string | null; rating?: Rating }

export interface Delivery {
  id: number
  status: DeliveryStatus
  acceptedAt: string | null
  startedAt: string | null
  arrivedAt: string | null
  completedAt: string | null
  driver?: Person & { vehicleType: VehicleType | null }
  currentLocation?: (Location & { updatedAt: string | null }) | null
  hasProofPhoto: boolean
  etaUpdatedAt: string | null
  order?: Order
  /** Livraison ratée (client absent, refus…) et contrôle de remise */
  failureReason?: string | null
  failureLabel?: string | null
  failureNote?: string | null
  failedAt?: string | null
  returnedAt?: string | null
  handoverDistanceM?: number | null
  handoverFlagged?: boolean
}

export interface Order {
  id: number
  orderNumber: string
  checkoutId: string
  status: OrderStatus
  paymentStatus: OrderPaymentStatus
  currency: Currency
  paymentCurrency: Currency | null
  chargeAmount: number | null
  commissionAmount: number
  items?: OrderItem[]
  deliveryAddress: {
    street: string; district: string | null; city: string; postalCode: string | null; country: string; location: Location | null
  }
  distanceKm: number
  subtotal: number
  deliveryFee: number
  serviceFee: number
  total: number
  refundedAmount: number
  notes: string | null
  vendor?: { id: number; name: string }
  client?: Person
  driver?: Person | null
  pickup?: { businessName: string; street: string; district: string | null; city: string; location: Location; instructions?: string | null } | null
  delivery?: Delivery | null
  statusHistory?: { status: OrderStatus; note: string | null; at: string }[]
  traffic: { level: TrafficLevel | null; source: 'estimate' | 'google' | null }
  deliveryCode?: string
  pickupCode?: string
  vendorNet?: number
  driverEarning?: number
  pickupDistanceKm?: number
  estimatedDelivery: string | null
  createdAt: string
  updatedAt: string
  discountAmount?: number
  discountFundedBy?: 'vendor' | 'platform' | null
  /** Livraison groupée : les commandes du panier qui partent avec le même livreur */
  deliveryGroup?: DeliveryGroup
  /** Achat groupé : code du groupe, et commande en attente tant qu'il n'est pas complet */
  groupBuyCode?: string
  groupHold?: boolean
  /** Remise : livreur AStore, retrait en boutique ou livraison par la boutique */
  fulfillment?: FulfillmentMode
  sizeClass?: SizeClass
  isDeposit?: boolean
  /** Réservation avec acompte : reste à payer à la boutique */
  balanceDue?: number | null
  handedOverAt?: string | null
  fulfillmentOptions?: { modes: FulfillmentMode[]; vendorFee: { USD?: number | null; CDF?: number | null } | null } | null
  /** Bonus heures de pointe / pluie (livreur) : proposé avant d'accepter, ou acquis */
  bonus?: { amount: number; reason: string | null; fixed: boolean } | null
  passDiscount?: number
  /** Cadeau livré chez quelqu'un d'autre : à qui le remettre */
  recipient?: { name: string; phone: string | null }
  isGift?: boolean
}

export interface DeliveryGroup {
  size: number
  fees: Partial<Record<Currency, number>>
  /** Livreur : gain total de la course, et espèces à encaisser (par devise) */
  earnings?: Partial<Record<Currency, number>>
  cash?: Partial<Record<Currency, number>>
  orders: { id: number; orderNumber: string; status: OrderStatus; shop: string | null; address: string; location: Location }[]
}

export interface GroupedDeliveryInfo {
  possible: boolean
  applied: boolean
  reason: string | null
  saving: number
  shops: number
}

export interface GroupBuy {
  code: string
  status: 'open' | 'completed' | 'expired' | 'cancelled'
  unitPrice: number
  normalPrice: number | null
  currency: Currency
  target: number
  joined: number
  expiresAt: string
  completedAt: string | null
  leaderName: string
  isMember: boolean
  variant: { id: number; label: string } | null
  product: { id: number; name: string; image: string | null; shop: string | null; stock: number } | null
}

export interface Checkout {
  id: string
  status: CheckoutStatus
  paymentMethod: PaymentMethod
  paymentCurrency: Currency
  exchangeRate: number | null
  subtotal: number
  deliveryFee: number
  clientFee: number
  total: number
  expiresAt: string | null
  paidAt: string | null
  payment: { id: string; status: PaymentStatus; operator: MobileOperator; failureReason: string | null } | null
  orders?: Order[]
  discount?: number
  promoCode?: string | null
  /** Remise de l'abonnement livraison (devise de paiement) */
  passDiscount?: number
  /** Devis seulement : livraison groupée possible pour ce panier */
  groupedDelivery?: GroupedDeliveryInfo | null
}

export interface AppNotification {
  id: number
  type: string
  title: string
  body: string
  data: Record<string, unknown> | null
  read: boolean
  createdAt: string
}

export interface HomeFeed {
  forYou: Product[]
  nearYou: Product[]
  popular: Product[]
  recentlyViewed: Product[]
  needsPreferences: boolean
}

export type ProductFilterKey =
  | 'search' | 'category' | 'vendor' | 'currency' | 'price_currency' | 'min_price' | 'max_price'
  | 'in_stock' | 'min_rating' | 'lat' | 'lng' | 'radius_km' | 'sort' | 'page' | 'on_sale' | 'producer'

export type ProductFilterValues = Partial<Record<ProductFilterKey, string>>

export interface ReviewItem {
  id: number
  score: number
  comment: string | null
  author: string
  createdAt: string
  photos?: { url: string; thumb: string }[]
  reply?: { text: string; shop: string; at: string | null } | null
}

export type VerificationTier = 'unverified' | 'simplified' | 'official'

export interface VendorPublic {
  id: number
  /** Badge de confiance : « Vendeur Approuvé » (simplified) ou « Vendeur Vérifié » (official) */
  verification?: VerificationTier
  featured?: boolean
  /** Communes livrées (vide = toute la ville) */
  deliveryCommunes?: string[]
  offersPickup?: boolean
  pickupInstructions?: string | null
  offersOwnDelivery?: boolean
  ownDeliveryFee?: { USD?: number | null; CDF?: number | null } | null
  businessName: string
  description: string | null
  city: string
  district: string | null
  rating: Rating
  productsCount: number
  reviews: { score: number; comment: string | null; author: string; createdAt: string }[]
  slogan?: string | null
  logo?: string | null
  banners?: string[]
  openingHours?: OpeningHours
  isOpenNow?: boolean | null
  isTemporarilyClosed?: boolean
  closedMessage?: string | null
  whatsapp?: string | null
  socials?: Socials
  street?: string
  location?: Location | null
  memberSince?: string
  deliveredOrders?: number
  categories?: { id: number; name: string; count: number }[]
  onSaleCount?: number
  /** Cœur de la page boutique, pour la personne connectée */
  isFavorite?: boolean
  /** Clients qui suivent la boutique */
  followersCount?: number
}

/** Horaires par jour ISO (1 = lundi … 7 = dimanche) ; null = fermé ce jour-là */
export type OpeningHours = Partial<Record<'1' | '2' | '3' | '4' | '5' | '6' | '7', { open: string; close: string } | null>>
export type Socials = { facebook?: string | null; instagram?: string | null; tiktok?: string | null }

export interface ClientStats {
  ordersCount: number
  inProgress: number
  favoritesCount: number
  spent: Record<Currency, number>
}

export interface VendorStats {
  orders: {
    total: number; today: number; pending: number; inProgress: number; completed: number; cancelled: number
    byStatus: Record<OrderStatus, number>
  }
  revenue: Record<Currency, { orders: number; sales: number; commissions: number; net: number }>
  products: { total: number; active: number; outOfStock: number; lowStock: number }
  topProducts: { productId: number; name: string; currency: Currency; quantity: number; total_sold: string }[]
}

export type VendorProduct = Product & {
  isActive?: boolean
  blocked?: boolean
  blockedReason?: string | null
  gallery?: { id: number; url: string }[]
  searchKeywords?: string | null
  /** Seuil d'alerte de stock bas (boutique seulement ; null = 5) */
  lowStockAlert?: number | null
  /** Prix accepté d'office (visible par la boutique seulement) */
  autoAcceptPrice?: number | null
  /** Achat groupé (boutique seulement) */
  groupPrice?: number | null
  groupSize?: number | null
  groupHours?: number | null
}

export interface WalletBalance { available: number; pending: number; cashOwed?: number }

export interface WalletEntry {
  id: number
  currency: Currency
  amount: number
  kind: string
  orderId: number | null
  availableAt: string | null
  createdAt: string
}

export interface Wallet { balances: Record<Currency, WalletBalance>; entries: WalletEntry[] }

export interface Payout {
  id: number
  type: string
  status: string
  currency: Currency
  amount: number
  operator: MobileOperator
  failureReason: string | null
  createdAt: string
  completedAt: string | null
}

/** Pagination brute de Laravel (sans Resource), comme /vendor/payouts. */
export interface LaravelPage<T> { data: T[]; current_page: number; last_page: number; total: number }

export interface VendorProfileData {
  businessName: string
  /** Communes où la boutique livre (vide = toute la ville) */
  deliveryCommunes?: string[]
  offersPickup?: boolean
  pickupInstructions?: string | null
  offersOwnDelivery?: boolean
  ownDeliveryFee?: { USD?: number | null; CDF?: number | null } | null
  businessDescription: string | null
  businessAddress: {
    street: string
    district: string | null
    city: string
    location: { latitude: number; longitude: number } | null
  }
  isValidated: boolean
  slogan?: string | null
  logo?: string | null
  banners?: string[]
  openingHours?: OpeningHours
  whatsapp?: string | null
  socials?: Socials
  isTemporarilyClosed?: boolean
  closedMessage?: string | null
  /** Producteur qui vend sa propre production, et où il produit */
  isProducer?: boolean
  productionPlace?: string | null
}

export interface PickupPoint {
  businessName: string
  street: string
  district: string | null
  city: string
  /** Retrait en boutique : indications de la boutique */
  instructions?: string | null
  location: { latitude: number; longitude: number } | null
}

/** Une commande vue par un livreur. */
export type DriverOrder = Order & { pickup?: PickupPoint; driverEarning?: number; lockedReason?: string }

export type DeliveryStatusValue = 'acceptee' | 'en_cours' | 'arrivee' | 'confirmee' | string

export interface DriverDelivery {
  id: number
  status: DeliveryStatusValue
  acceptedAt: string | null
  startedAt: string | null
  arrivedAt: string | null
  completedAt: string | null
  hasProofPhoto: boolean
  driver: { id: number; name: string; phone: string | null; vehicleType: string | null }
  order: DriverOrder
  failureLabel?: string | null
  failedAt?: string | null
  handoverFlagged?: boolean
}

export interface DriverStats {
  isAvailable: boolean
  activeDeliveries: number
  completedToday: number
  completed: number
  deliveredDistanceKm: number
  revenue: Record<Currency, { orders: number; driverNet: number }>
}

export interface DriverProfileData {
  vehicleType: string | null
  licensePlate: string | null
  isValidated: boolean
  isAvailable: boolean
  currentLocation: { latitude: number; longitude: number } | null
}

export interface DriverProfileData {
  vehicleType: string | null
  licensePlate: string | null
  isValidated: boolean
  isAvailable: boolean
  currentLocation: { latitude: number; longitude: number } | null
  idDocumentType: string | null
  idDocumentNumber: string | null
  idDocumentPhotoUrl: string | null
  guarantorName: string | null
  guarantorPhone: string | null
  mobileMoneyProvider: string | null
  mobileMoneyNumber: string | null
  hasIdDocumentPhoto?: boolean
}

export interface AdminStats {
  users: { clients: number; vendors: number; drivers: number; pendingValidation: number }
  orders: { total: number; today: number; pending: number; inProgress: number; completed: number; cancelled: number; byStatus: Record<OrderStatus, number> }
  activeDeliveries: number
  availableDrivers: number
  revenue: Record<Currency, {
    orders: number; sales: number; commissions: number; serviceFees: number
    deliveryFees: number; total: number; deliveryCommissions: number
  }>
  daily: { date: string; orders: number; delivered?: number; cancelled?: number; volume?: Record<string, number>; revenue?: Record<string, number> }[]
}

export interface DriverMoney {
  balances: Record<Currency, { deposit: number; cashOwed: number }>
  depositMin: Record<Currency, number>
  cashLimit: Record<Currency, number> | null
  history: { id: number; account: string; kind: string; currency: Currency; amount: number; note: string | null; createdAt: string }[]
}

/**
 * D'où vient le revenu d'AStore et ce qu'elle prend en charge dessus.
 * La somme de gross, gatewayFees, commercialCosts, losses et other
 * égale net, qui égale le solde du compte « plateforme ».
 */
export interface RevenueBreakdown {
  /** Commissions, frais de service, abonnements */
  gross: number
  /** Frais du fournisseur de paiement, absorbés par AStore (négatif) */
  gatewayFees: number
  /** Promotions, abonnements livraison, bonus livreurs (négatif) */
  commercialCosts: number
  /** Remboursements, livraisons ratées, colis perdus (négatif) */
  losses: number
  /** Types d'écriture non classés, gardés pour que les totaux se recoupent */
  other: number
  net: number
  /** Part du brut mangée par les frais de passerelle, en pourcentage */
  gatewayFeeRatio: number | null
  byKind: Record<string, number>
  /** Vrai tant que les frais viennent des taux configurés et non du fournisseur */
  feesAreEstimated: boolean
}

export interface AdminFinance {
  currencies: Record<Currency, {
    escrowHeld: number; platformRevenue: number; owedToVendors: number
    owedToDrivers: number; driverCashOwed: number; driverDeposits: number
  }>
  revenue: Record<Currency, RevenueBreakdown>
  revenuePeriod: { from: string | null; to: string | null }
  driversOwingCash: {
    driverId: number; name: string | null; phone: string | null; currency: Currency
    owed: number; limit: number; percentUsed: number; isWarning: boolean; isBlocked: boolean
  }[]
  payoutsByStatus: Record<string, number>
  paymentsToReview: number
}

export type AdminPayout = Payout & { recipient: string | null; orderId: number | null }

export interface PaymentToReview { id: string; reason: string | null; amount: number; currency: Currency; clientId: number | null; createdAt: string }

export type ClaimReason = 'damaged' | 'missing_item' | 'wrong_item' | 'not_received' | 'other'

export interface Claim {
  id: number
  orderId: number
  orderNumber: string | null
  status: 'open' | 'resolved' | 'rejected'
  reason: ClaimReason
  description: string
  photos: string[]
  client?: { id: number; name: string }
  vendor?: { id: number; name: string }
  vendorResponse: string | null
  vendorRespondedAt: string | null
  adminResponse: string | null
  resolvedAt: string | null
  createdAt: string
}

export interface PromoCode {
  id: number
  code: string
  type: 'percent' | 'fixed'
  value: number
  currency: Currency
  minSubtotal: number | null
  maxDiscount: number | null
  startsAt: string | null
  endsAt: string | null
  maxUses: number | null
  maxUsesPerClient: number
  firstOrderOnly: boolean
  isActive: boolean
  /** Affiché à tous dans la fenêtre « Bons plans » */
  advertised: boolean
  uses: number
  vendor: { id: number; name: string } | null
  createdAt: string
}
export interface CategoryAttribute {
  id: number
  name: string
  key: string
  type: 'text' | 'number' | 'select'
  options: string[]
  unit: string | null
  isRequired: boolean
  isVariant: boolean
  position: number
}

export interface ProductVariant {
  id: number
  options: Record<string, string>
  label: string
  sku: string | null
  price: number | null
  finalPrice: number
  stock: number
  isActive: boolean
}

/** Ce que voit le livreur sur son argent et son niveau (GET /driver/money) */
export interface DriverOwnMoney {
  balances: Record<Currency, { deposit: number; cashOwed: number }>
  depositMin: Record<Currency, number>
  cashLimit: Record<Currency, number>
  warnPercent: number
  remitInstructions: string | null
  history: { id: number; account: string; kind: string; currency: Currency; amount: number; note: string | null; orderId: number | null; createdAt: string }[]
  level: { confirmedDeliveries: number; trustedAfter: number; isTrusted: boolean; highValue: Record<Currency, number> }
  rating: Rating
  ratings: { score: number; comment: string | null; author: string; createdAt: string }[]
}

export type OfferStatus = 'pending' | 'countered' | 'accepted' | 'used' | 'refused' | 'expired' | 'cancelled'

export interface PriceOffer {
  id: number
  status: OfferStatus
  product: { id: number; name: string; image: string | null; stock: number } | null
  variant: { id: number; label: string } | null
  vendor: { id: number; name: string }
  client: { name: string } | null
  quantity: number
  currency: Currency
  listPrice: number
  clientPrice: number
  vendorPrice: number | null
  agreedPrice: number | null
  rounds: number
  maxRounds: number
  clientNote: string | null
  vendorNote: string | null
  respondBy: string | null
  validUntil: string | null
  createdAt: string
}

// ─── Abonnements des boutiques ──────────────────────────────
export type SubscriptionPeriod = 'weekly' | 'monthly' | 'yearly'
export type PlanFeature = 'promo_codes' | 'sales_charts' | 'picking_slip' | 'price_offers' | 'group_buy' | 'product_import' | 'ai_assistant' | 'featured'

export interface SubscriptionPlan {
  id: number
  code: string
  name: string
  tagline: string | null
  position: number
  isActive: boolean
  commissionPercent: number
  prices: Partial<Record<SubscriptionPeriod, Partial<Record<Currency, number>>>>
  trialDays: number
  /** null : illimité */
  maxProducts: number | null
  maxStaff: number | null
  features: { key: PlanFeature; label: string; included: boolean }[]
}

export interface VendorSubscription {
  id: number
  plan: { code: string; name: string } | null
  period: SubscriptionPeriod | null
  status: 'pending' | 'trial' | 'active' | 'expired' | 'replaced' | 'failed'
  currency: Currency | null
  amount: number
  credit: number
  method: 'wallet' | 'mobile_money' | 'admin' | 'trial' | 'credit' | null
  autoRenew: boolean
  startsAt: string | null
  endsAt: string | null
  createdAt: string | null
  payment: { id: string; status: PaymentStatus; failureReason: string | null } | null
  note: string | null
}

export interface SubscriptionSummary {
  enabled: boolean
  plan: SubscriptionPlan
  current: VendorSubscription | null
  next: VendorSubscription | null
  pending: VendorSubscription | null
  trialAvailable: boolean
  usage: { products: number; hidden: number; staff: number }
  wallet: Record<Currency, number>
  plans: SubscriptionPlan[]
  history: VendorSubscription[]
}

/**
 * Carte d'une boutique dans une liste : annuaire (`GET /vendors`) et
 * boutiques favorites (`GET /me/favorite-vendors`) renvoient cette forme.
 * Côté API : App\Support\VendorCard.
 */
export interface ShopCard {
  id: number
  businessName: string
  slogan: string | null
  description: string
  logo: string | null
  banner: string | null
  district: string | null
  city: string
  rating: { average: number | null; count: number }
  productsCount: number
  /** Formule d'abonnement « mise en avant » */
  featured?: boolean
  verification?: VerificationTier
  /** Producteur qui vend sa propre production */
  isProducer: boolean
  productionPlace: string | null
  isOpenNow: boolean | null
  isTemporarilyClosed: boolean
  distanceKm: number | null
}
