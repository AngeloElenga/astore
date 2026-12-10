import type { Currency } from '@/lib/api-types'
import { formatMoney } from '@/lib/format'

type ByCurrency = Record<Currency, number>

export interface PublicInfo {
  company: {
    name: string
    tagline: string | null
    about: string | null
    phone: string | null
    whatsapp: string | null
    email: string | null
    address: string | null
    hours: string | null
    location: { latitude: number; longitude: number } | null
    socials: { facebook?: string; instagram?: string; tiktok?: string }
    validationDelay: string | null
  }
  rules: {
    clientFeePercent: number
    clientFeeMinimum: ByCurrency
    vendorCommission: number
    driverSharePercent: number
    deliveryBaseFee: ByCurrency
    deliveryPerKm: ByCurrency
    maxDistanceKm: number
    proofPhoto: boolean
    cashEnabled: boolean
    cashMaxPerOrder: ByCurrency
    cashMinOrders: number
    paymentMinutes: number
    payoutMinimum: ByCurrency
    payoutHoldHours: number
    driverDeposit: ByCurrency
    driverTrustedAfter: number
    driverHighValue: ByCurrency
    driverCashCap: ByCurrency
    reviewDays: number
    claimsEnabled: boolean
    claimDays: number
    promoCodes: boolean
    contactForm: boolean
    groupedDelivery?: boolean
    groupDeliveryDiscount?: number
    groupBuy?: boolean
    groupBuyMaxQuantity?: number
    operators: { value: string; label: string }[]
    vehicles: { value: string; label: string }[]
  }
  /** null : l'admin n'a pas encore publié les chiffres. Un chiffre null : sous le seuil, non affiché. */
  stats: {
    vendors: number | null
    products: number | null
    drivers: number | null
    clients: number | null
    deliveries: number | null
    averageDeliveryMinutes: number | null
    districts: string[]
  } | null
}

/** Valeurs de secours si l'API ne répond pas (les pages restent lisibles). */
export const FALLBACK_INFO: PublicInfo = {
  company: {
    name: 'AStore', tagline: 'Achetez chez les commerçants de Kinshasa, faites-vous livrer chez vous.', about: null,
    phone: null, whatsapp: null, email: null, address: 'Kinshasa, RDC', hours: null, location: null, socials: {}, validationDelay: '24 à 48 heures',
  },
  rules: {
    clientFeePercent: 2, clientFeeMinimum: { USD: 0.3, CDF: 800 }, vendorCommission: 5, driverSharePercent: 95,
    deliveryBaseFee: { USD: 5, CDF: 12000 }, deliveryPerKm: { USD: 0.5, CDF: 1000 }, maxDistanceKm: 30, proofPhoto: false,
    cashEnabled: true, cashMaxPerOrder: { USD: 50, CDF: 120000 }, cashMinOrders: 0, paymentMinutes: 15,
    payoutMinimum: { USD: 5, CDF: 14000 }, payoutHoldHours: 6, driverDeposit: { USD: 50, CDF: 140000 }, driverTrustedAfter: 10,
    driverHighValue: { USD: 100, CDF: 280000 }, driverCashCap: { USD: 50, CDF: 120000 }, reviewDays: 7,
    claimsEnabled: false, claimDays: 3, promoCodes: false, contactForm: true,
    operators: [
      { value: 'mpesa', label: 'M-Pesa (Vodacom)' }, { value: 'orange_money', label: 'Orange Money' },
      { value: 'airtel_money', label: 'Airtel Money' }, { value: 'afrimoney', label: 'Afrimoney (Africell)' },
    ],
    vehicles: [
      { value: 'velo', label: 'Vélo' }, { value: 'moto', label: 'Moto' }, { value: 'voiture', label: 'Voiture' }, { value: 'camionnette', label: 'Camionnette' },
    ],
  },
  stats: null,
}

/** « 5,00 $ ou 12 000 FC » */
export const both = (v: ByCurrency) => `${formatMoney(v.USD, 'USD')} ou ${formatMoney(v.CDF, 'CDF')}`

/** « +243 813 761 498 » */
export function formatPhone(digits: string | null): string | null {
  if (!digits) return null
  const d = digits.replace(/\D/g, '')
  return d.startsWith('243') && d.length === 12 ? `+243 ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9)}` : `+${d}`
}

export const whatsappLink = (digits: string | null, text?: string) =>
  digits ? `https://wa.me/${digits.replace(/\D/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}` : null

/** « 12 400 » ; « 1,2 k » au-delà de 10 000 */
export function formatCount(n: number): string {
  return n >= 10000 ? `${(n / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} k` : n.toLocaleString('fr-FR')
}
