export type SettingField = {
  path: string
  label: string
  hint?: string
  type: 'number' | 'boolean' | 'select' | 'text'
  unit?: string
  options?: { value: string; label: string }[]
}

export const SETTINGS_SECTIONS: { id: string; title: string; fields: SettingField[] }[] = [
  {
    id: 'fonctionnalites', title: 'Fonctionnalités', fields: [
      { path: 'features.claims', label: 'Signaler un problème (réclamations)', type: 'boolean' },
      { path: 'features.promo_codes', label: 'Codes promo', type: 'boolean' },
      { path: 'features.map_picker', label: 'Adresse placée sur une carte', type: 'boolean' },
      { path: 'features.storefront', label: 'Vitrine enrichie des boutiques', type: 'boolean' },
      { path: 'features.realtime', label: 'Temps réel', type: 'boolean', hint: 'Nécessite le serveur Reverb' },
      { path: 'features.sound', label: 'Son des nouvelles commandes', type: 'boolean' },
      { path: 'features.login_google', label: 'Connexion avec Google', type: 'boolean', hint: 'Nécessite la clé Google' },
      { path: 'features.login_apple', label: 'Connexion avec Apple', type: 'boolean', hint: 'Nécessite le compte développeur Apple' },
      { path: 'features.ai_product_assistant', label: 'IA : rédaction des fiches produit', type: 'boolean', hint: 'Nécessite la clé du fournisseur d’IA' },
      { path: 'features.ai_search', label: 'IA : recherche tolérante aux fautes', type: 'boolean' },
      { path: 'features.ai_moderation', label: 'IA : aide à la modération', type: 'boolean' },
    ],
  },
  {
    id: 'frais', title: 'Frais et commissions', fields: [
      { path: 'fees.client_percent', label: 'Frais de service client', unit: '%', type: 'number', hint: 'Ajoutés au panier du client' },
      { path: 'fees.client_minimum.USD', label: 'Frais client minimum (dollars)', unit: 'USD', type: 'number' },
      { path: 'fees.client_minimum.CDF', label: 'Frais client minimum (francs)', unit: 'FC', type: 'number' },
      { path: 'fees.vendor_percent', label: 'Commission sur les ventes', unit: '%', type: 'number', hint: 'Prélevée sur chaque vente livrée' },
      { path: 'fees.delivery_commision_percent', label: 'Part AStore sur la livraison', unit: '%', type: 'number', hint: 'Le reste revient au livreur' },
    ],
  },
  {
    id: 'livraison', title: 'Livraison', fields: [
      { path: 'delivery.base_fee.USD', label: 'Frais de base (dollars)', unit: 'USD', type: 'number' },
      { path: 'delivery.base_fee.CDF', label: 'Frais de base (francs)', unit: 'FC', type: 'number' },
      { path: 'delivery.per_km_fee.USD', label: 'Par kilomètre (dollars)', unit: 'USD', type: 'number' },
      { path: 'delivery.per_km_fee.CDF', label: 'Par kilomètre (francs)', unit: 'FC', type: 'number' },
      { path: 'delivery.max_distance_km', label: 'Distance maximale de livraison', unit: 'km', type: 'number' },
      { path: 'delivery.driver_radius_km', label: 'Rayon de recherche des livreurs', unit: 'km', type: 'number' },
      { path: 'delivery.proof_photo_required', label: 'Photo de remise obligatoire', type: 'boolean' },
    ],
  },
  {
    id: 'especes', title: 'Espèces et livreurs', fields: [
      { path: 'cash.enabled', label: 'Paiement en espèces autorisé', type: 'boolean' },
      { path: 'cash.max_per_order.USD', label: 'Espèces maximum par commande (dollars)', unit: 'USD', type: 'number' },
      { path: 'cash.max_per_order.CDF', label: 'Espèces maximum par commande (francs)', unit: 'FC', type: 'number' },
      { path: 'cash.min_completed_orders', label: 'Commandes livrées avant de payer en espèces', type: 'number', hint: '0 = dès la première commande' },
      { path: 'cash.driver_max_holding.USD', label: 'Plafond d’espèces d’un livreur (dollars)', unit: 'USD', type: 'number' },
      { path: 'cash.driver_max_holding.CDF', label: 'Plafond d’espèces d’un livreur (francs)', unit: 'FC', type: 'number' },
      { path: 'cash.warn_at_percent', label: 'Alerte au livreur à partir de', unit: '%', type: 'number' },
      { path: 'driver.deposit_min.USD', label: 'Caution minimum (dollars)', unit: 'USD', type: 'number' },
      { path: 'driver.deposit_min.CDF', label: 'Caution minimum (francs)', unit: 'FC', type: 'number' },
      { path: 'driver.trusted_after', label: 'Livraisons avant les grosses commandes', type: 'number' },
      { path: 'driver.high_value.USD', label: 'Grosse commande à partir de (dollars)', unit: 'USD', type: 'number' },
      { path: 'driver.high_value.CDF', label: 'Grosse commande à partir de (francs)', unit: 'FC', type: 'number' },
      { path: 'driver.remit_instructions', label: 'Consignes de reversement des espèces (vues par les livreurs)', type: 'text' },
    ],
  },
  {
    id: 'paiements', title: 'Paiements et retraits', fields: [
      { path: 'payment.pending_minutes', label: 'Délai pour payer une commande', unit: 'min', type: 'number' },
      { path: 'payout.minimum.USD', label: 'Retrait minimum (dollars)', unit: 'USD', type: 'number' },
      { path: 'payout.minimum.CDF', label: 'Retrait minimum (francs)', unit: 'FC', type: 'number' },
      { path: 'payout.hold_hours', label: 'Délai avant retrait après livraison', unit: 'h', type: 'number' },
      { path: 'fx.margin_percent', label: 'Marge sur le taux de change', unit: '%', type: 'number' },
      { path: 'fx.max_age_hours', label: 'Taux de change périmé après', unit: 'h', type: 'number', hint: 'Au-delà, les paiements entre devises sont bloqués' },
    ],
  },
  {
    id: 'avis', title: 'Avis et données', fields: [
      { path: 'reviews.window_days', label: 'Délai pour donner un avis', unit: 'jours', type: 'number' },
      { path: 'reviews.alert_below', label: 'Alerte si la note passe sous', unit: '/ 5', type: 'number' },
      { path: 'reviews.alert_min_count', label: 'À partir de combien d’avis', type: 'number' },
      { path: 'history.retention_days', label: 'Conservation de l’historique de navigation', unit: 'jours', type: 'number' },
      { path: 'history.proof_photo_days', label: 'Conservation des photos de remise', unit: 'jours', type: 'number' },
      { path: 'claims.window_days', label: 'Délai pour signaler un problème', unit: 'jours', type: 'number' }
    ],
  },
  {
    id: 'technique', title: 'Codes et trafic', fields: [
      { path: 'otp.channel', label: 'Canal des codes', type: 'select', options: [{ value: 'whatsapp', label: 'WhatsApp' }, { value: 'sms', label: 'SMS' }] },
      { path: 'otp.fallback', label: 'SMS automatique si WhatsApp échoue', type: 'boolean' },
      { path: 'otp.daily_sms_cap', label: 'SMS maximum par jour', type: 'number', hint: 'Protection contre la fraude aux SMS' },
      { path: 'routing.driver', label: 'Calcul des trajets', type: 'select', options: [{ value: 'estimate', label: 'Estimation (gratuit)' }, { value: 'google', label: 'Google avec trafic (payant)' }] },
      { path: 'routing.average_speed_kmh', label: 'Vitesse moyenne estimée', unit: 'km/h', type: 'number' },
      { path: 'routing.yellow_ratio', label: 'Seuil « circulation ralentie »', type: 'number' },
      { path: 'routing.red_ratio', label: 'Seuil « embouteillages »', type: 'number' },
    ],
  },
]

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const getPath = (obj: any, path: string) => path.split('.').reduce((o, k) => o?.[k], obj)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function setPath(obj: any, path: string, value: unknown) {
  const copy = structuredClone(obj ?? {})
  const keys = path.split('.')
  let node = copy
  for (const key of keys.slice(0, -1)) node = node[key] ??= {}
  node[keys[keys.length - 1]] = value
  return copy
}