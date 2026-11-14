import type { MobileOperator, OrderPaymentStatus, OrderStatus, TrafficLevel } from '@/lib/api-types'

export const OPERATORS: { value: MobileOperator; label: string }[] = [
  { value: 'mpesa', label: 'M-Pesa (Vodacom)' },
  { value: 'orange_money', label: 'Orange Money' },
  { value: 'airtel_money', label: 'Airtel Money' },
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