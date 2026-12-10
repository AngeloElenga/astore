import type { ProductUnit, MobileOperator, OrderPaymentStatus, OrderStatus, TrafficLevel } from '@/lib/api-types'

export const OPERATORS: { value: MobileOperator; label: string }[] = [
  { value: 'mpesa', label: 'M-Pesa (Vodacom)' },
  { value: 'orange_money', label: 'Orange Money' },
  { value: 'airtel_money', label: 'Airtel Money' },
  { value: 'afrimoney', label: 'Afrimoney (Africell)' },
]

export const ORDER_STATUS: Record<OrderStatus, string> = {
  en_attente: 'En attente',
  acceptee: 'Acceptée',
  en_preparation: 'En préparation',
  prete: 'Prête',
  en_livraison: 'En livraison',
  livree: 'Livrée',
  annulee: 'Annulée',
}

export const PAYMENT_STATUS: Record<OrderPaymentStatus, string> = {
  unpaid: 'Paiement en attente',
  paid: 'Payée',
  cash_due: 'Espèces à la livraison',
  refunded: 'Remboursée',
}

export const TRAFFIC: Record<TrafficLevel, { label: string; className: string }> = {
  green: { label: 'Circulation fluide', className: 'bg-green-100 text-green-800' },
  yellow: { label: 'Circulation ralentie', className: 'bg-yellow-100 text-yellow-800' },
  red: { label: 'Embouteillages', className: 'bg-red-100 text-red-800' },
}

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

export function formatTime(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

export const VENDOR_NEXT_STEP: Partial<Record<OrderStatus, { action: 'accept' | 'prepare' | 'ready'; label: string }>> = {
  en_attente: { action: 'accept', label: 'Accepter la commande' },
  acceptee: { action: 'prepare', label: 'Commencer la préparation' },
  en_preparation: { action: 'ready', label: 'Colis prêt pour le livreur' },
}

export const PAYOUT_STATUS: Record<string, { label: string; className: string }> = {
  pending: { label: 'En attente', className: 'bg-yellow-100 text-yellow-800' },
  processing: { label: 'En cours', className: 'bg-blue-100 text-blue-800' },
  completed: { label: 'Versé', className: 'bg-green-100 text-green-800' },
  succeeded: { label: 'Versé', className: 'bg-green-100 text-green-800' },
  failed: { label: 'Échoué', className: 'bg-red-100 text-red-800' },
  cancelled: { label: 'Annulé', className: 'bg-muted text-muted-foreground' },
}

export const LEDGER_KIND: Record<string, string> = {
  order_sale: 'Vente',
  pickup_cash_commission: 'Part AStore (retrait payé en espèces)',
  delivery_earning: 'Livraison',
  commission: 'Commission AStore',
  payout: 'Retrait',
  payout_reversal: 'Retrait annulé (recrédité)',
  refund: 'Remboursement client',
  adjustment: 'Ajustement',
  adjustment_refund: 'Ajustement (remboursement)',
  subscription: 'Abonnement',
  // Compte de la plateforme
  order_commission: 'Commission sur la vente',
  order_delivery_commission: 'Part AStore sur la livraison',
  order_service: 'Frais de service client',
  order_release: 'Sortie du séquestre',
  order_delivery: 'Gain de livraison',
  cash_owed: 'Espèces dues par le livreur',
  payment_fee: 'Frais de paiement pris en charge',
  payout_fee: 'Frais de versement pris en charge',
  promo_cost: 'Coût d\'une promotion',
  delivery_pass_cost: 'Coût de l\'abonnement livraison',
  delivery_pass: 'Abonnement livraison vendu',
  driver_bonus: 'Bonus livreur',
  failed_delivery_fee: 'Livraison ratée (part gardée)',
  failed_delivery_driver: 'Livraison ratée (part livreur)',
  lost_parcel_vendor: 'Colis perdu (remboursé au vendeur)',
  deposit_deduction: 'Retenue sur caution',
}

export const operatorLabel = (value: string) => OPERATORS.find((op) => op.value === value)?.label ?? value

/** Montant à encaisser en espèces par le livreur (0 si déjà payé en ligne). */
export function cashToCollect(order: { paymentStatus: string; chargeAmount?: number | null; total: number; paymentCurrency?: string | null; currency: string }) {
  if (order.paymentStatus !== 'cash_due') return null
  return { amount: order.chargeAmount ?? order.total, currency: (order.paymentCurrency ?? order.currency) as 'USD' | 'CDF' }
}

// Mêmes valeurs que l'API (App\\Enums\\VehicleType)
export const VEHICLE_TYPES = [
  { value: 'moto', label: 'Moto', needsPlate: true },
  { value: 'tricycle', label: 'Tricycle (cargo)', needsPlate: true },
  { value: 'voiture', label: 'Voiture', needsPlate: true },
  { value: 'camionnette', label: 'Camionnette', needsPlate: true },
  { value: 'velo', label: 'Vélo', needsPlate: false },
]

export const SIZE_CLASSES = [
  { value: 'standard', label: 'Standard', hint: 'Tient sur une moto' },
  { value: 'bulky', label: 'Volumineux', hint: 'Tricycle, voiture ou camionnette (frigo, matelas, sac de ciment…)' },
  { value: 'xl', label: 'Très volumineux', hint: 'Camionnette seulement (meubles, gros électroménager…)' },
] as const

export const FULFILLMENT: Record<string, string> = {
  driver: 'Livreur AStore',
  pickup: 'Retrait en boutique',
  vendor: 'Livraison par la boutique',
}

export const VEHICLE: Record<string, string> = Object.fromEntries(VEHICLE_TYPES.map((v) => [v.value, v.label]))

export const ID_DOCUMENTS = [
  { value: 'carte_electeur', label: "Carte d'électeur" },
  { value: 'passeport', label: 'Passeport' },
  { value: 'permis_conduire', label: 'Permis de conduire' },
]

export const ROLE: Record<string, { label: string; className: string }> = {
  client: { label: 'Client', className: 'bg-blue-100 text-blue-700' },
  vendeur: { label: 'Vendeur', className: 'bg-green-100 text-green-700' },
  livreur: { label: 'Livreur', className: 'bg-orange-100 text-orange-700' },
  admin: { label: 'Admin', className: 'bg-purple-100 text-purple-700' },
}

/** Revenus d'AStore sur une devise : commissions vendeurs, frais de service et part sur la livraison. */
export const platformRevenue = (r: { commissions: number; serviceFees: number; deliveryCommissions: number }) =>
  r.commissions + r.serviceFees + r.deliveryCommissions

export const PAYOUT_TYPE: Record<string, string> = { vendor: 'Vendeur', driver: 'Livreur', refund: 'Remboursement client' }

export const MONEY_KIND: Record<string, string> = {
  deposit_received: 'Caution reçue',
  deposit_deduction: 'Retenue sur caution',
  deposit_returned: 'Caution rendue',
  cash_collected: 'Espèces encaissées',
  cash_remitted: 'Espèces reversées',
  cash_owed: 'Espèces encaissées (à reverser)',
}

export const CLAIM_REASON: Record<string, string> = {
  damaged: 'Colis abîmé',
  missing_item: 'Article manquant',
  wrong_item: 'Mauvais article',
  not_received: 'Pas reçu',
  other: 'Autre problème',
}

export const CLAIM_STATUS: Record<string, { label: string; className: string }> = {
  open: { label: 'En cours d’examen', className: 'bg-amber-100 text-amber-900' },
  resolved: { label: 'Fondée', className: 'bg-green-100 text-green-800' },
  rejected: { label: 'Non fondée', className: 'bg-muted text-muted-foreground' },
}

/** Unités de vente proposées au vendeur. Le prix s'applique à une unité. */
export const PRODUCT_UNITS: { value: ProductUnit; label: string; hint: string }[] = [
  { value: 'piece', label: 'Pièce', hint: 'À l’unité' },
  { value: 'kg', label: 'Kilo', hint: 'Prix au kg' },
  { value: 'g', label: 'Gramme', hint: 'Prix au gramme' },
  { value: 'litre', label: 'Litre', hint: 'Huile, lait, jus…' },
  { value: 'bunch', label: 'Botte', hint: 'Légumes, feuilles' },
  { value: 'crate', label: 'Caisse', hint: 'Tomates, fruits…' },
  { value: 'bag', label: 'Sac', hint: 'Riz, farine, maïs…' },
  { value: 'pack', label: 'Lot', hint: 'Paquet, régime…' },
]

/** « / caisse » après un prix ; rien pour une pièce. */
export function unitSuffix(unit?: ProductUnit | null, label?: string | null): string {
  if (!unit || unit === 'piece') return ''
  return ` / ${label ?? PRODUCT_UNITS.find((u) => u.value === unit)?.label.toLowerCase() ?? unit}`
}

export const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']
export const MONTHS_SHORT = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']

/** Mois de saison à afficher (chaque nom est traduit séparément) ; vide = toute l'année. */
export function seasonList(months?: number[] | null): string[] {
  if (!months || months.length === 0 || months.length === 12) return []
  return months.map((m) => MONTHS.at(m - 1) ?? '').filter(Boolean)
}

/** « mars, avril, mai » ; rien quand le produit est disponible toute l'année. */
export function seasonText(months?: number[] | null): string {
  if (!months || months.length === 0 || months.length === 12) return ''
  return months.map((m) => MONTHS.at(m - 1)?.toLowerCase()).filter(Boolean).join(', ')
}

/** Prochain mois de saison, pour « De retour en mars ». */
export function nextSeasonMonth(months?: number[] | null, now = new Date()): string | null {
  if (!months || months.length === 0) return null
  const current = now.getMonth() + 1
  const next = [...months].sort((a, b) => a - b).find((m) => m > current) ?? Math.min(...months)
  return MONTHS.at(next - 1) ?? null
}
