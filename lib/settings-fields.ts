export type SettingField = {
  path: string
  label: string
  hint?: string
  type: 'number' | 'boolean' | 'select' | 'text' | 'string'
  unit?: string
  /** Nombre pouvant être négatif (coordonnées GPS) */
  signed?: boolean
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
      { path: 'features.public_stats', label: 'Chiffres réels sur les pages publiques', type: 'boolean', hint: 'Seuls les chiffres au-dessus du seuil (onglet Entreprise) sont affichés' },
      { path: 'features.contact_form', label: 'Formulaire de contact', type: 'boolean' },
      { path: 'features.vendor_staff', label: 'Employés des boutiques', type: 'boolean', hint: 'Les vendeurs ajoutent des employés (Gérant, Préparateur, Catalogue), sans accès à l’argent' },
      { path: 'features.handover_geofence', label: 'Contrôle de position à la remise', type: 'boolean', hint: 'Le livreur doit être chez le client pour terminer (sinon photo obligatoire et signalement)' },
      { path: 'features.product_views', label: 'Nombre de vues sur les fiches produit', type: 'boolean', hint: 'Affiché à partir de 10 vues' },
      { path: 'features.review_replies', label: 'Réponses des boutiques aux avis', type: 'boolean', hint: 'Affichées publiquement sous l’avis' },
      { path: 'features.review_photos', label: 'Photos dans les avis', type: 'boolean', hint: '3 photos au maximum par produit noté' },
      { path: 'features.sales_charts', label: 'Graphiques de ventes (vendeurs)', type: 'boolean' },
      { path: 'features.picking_slip', label: 'Bon de préparation imprimable', type: 'boolean' },
      { path: 'features.product_import', label: 'Import / export des produits en Excel', type: 'boolean' },
      { path: 'features.price_offers', label: 'Négociation du prix', type: 'boolean', hint: 'Chaque boutique choisit ses produits négociables' },
      { path: 'offers.min_percent', label: 'Négociation : offre minimum', unit: '% du prix', type: 'number' },
      { path: 'offers.max_rounds', label: 'Négociation : allers-retours maximum', type: 'number' },
      { path: 'offers.respond_hours', label: 'Négociation : délai pour répondre', unit: 'h', type: 'number' },
      { path: 'offers.valid_hours', label: 'Négociation : prix convenu valable', unit: 'h', type: 'number' },
      { path: 'features.guest_checkout', label: 'Commander sans compte', type: 'boolean', hint: 'Nom + numéro confirmé par code WhatsApp/SMS' },
      { path: 'features.referral', label: 'Parrainage', type: 'boolean', hint: 'Bons financés par AStore (montants ci-dessous)' },
      { path: 'referral.referee_discount.USD', label: 'Parrainage : bon du filleul', unit: 'USD', type: 'number' },
      { path: 'referral.referee_discount.CDF', label: 'Parrainage : bon du filleul', unit: 'CDF', type: 'number' },
      { path: 'referral.referrer_reward.USD', label: 'Parrainage : bon du parrain', unit: 'USD', type: 'number' },
      { path: 'referral.referrer_reward.CDF', label: 'Parrainage : bon du parrain', unit: 'CDF', type: 'number' },
      { path: 'referral.min_order.USD', label: 'Parrainage : panier minimum', unit: 'USD', type: 'number' },
      { path: 'referral.min_order.CDF', label: 'Parrainage : panier minimum', unit: 'CDF', type: 'number' },
      { path: 'referral.valid_days', label: 'Parrainage : validité des bons', unit: 'jours', type: 'number' },
      { path: 'referral.max_per_month', label: 'Parrainage : bons de parrain max. par mois', type: 'number' },
      { path: 'features.chat_shop', label: 'Discussion client ↔ boutique', type: 'boolean' },
      { path: 'features.chat_mask_contacts', label: 'Masquer numéros et e-mails entre client et boutique', type: 'boolean', hint: 'Évite les ventes hors AStore (et les arnaques)' },
      { path: 'features.chat_admin', label: 'Discussion de l’équipe admin', type: 'boolean', hint: 'Salon commun + messages directs' },
      { path: 'features.chat_vendor_team', label: 'Discussion boutique ↔ employés', type: 'boolean', hint: 'Nécessite les employés des boutiques' },
      { path: 'features.admin_roles', label: 'Rôles de l’équipe admin (sous-admins)', type: 'boolean', hint: 'Éteint : tous les admins ont tous les droits. Allumé : chacun selon son rôle (page Équipe)' },
    ],
  },
  {
    id: 'ia', title: 'IA', fields: [
      { path: 'ai.daily_limit', label: 'Appels IA par jour au maximum', type: 'number', hint: 'Garde l’IA dans le quota gratuit. 0 = sans limite' },
      { path: 'ai.moderation_auto_hide', label: 'Masquer automatiquement les cas évidents', type: 'boolean', hint: 'Sinon l’IA signale seulement : l’équipe décide (recommandé au début)' },
    ],
  },
  {
    id: 'entreprise', title: 'Entreprise', fields: [
      { path: 'company.name', label: 'Nom affiché', type: 'string' },
      { path: 'company.tagline', label: 'Phrase d’accroche', type: 'string', hint: 'Pied de page et pages publiques' },
      { path: 'company.about', label: 'Présentation (page À propos)', type: 'text', hint: 'Une ligne vide sépare les paragraphes' },
      { path: 'company.phone', label: 'Téléphone', type: 'string', hint: 'Format 243…' },
      { path: 'company.whatsapp', label: 'WhatsApp du support', type: 'string', hint: 'Format 243… : bouton WhatsApp partout' },
      { path: 'company.email', label: 'Email de contact', type: 'string' },
      { path: 'company.address', label: 'Adresse des bureaux', type: 'string' },
      { path: 'company.hours', label: 'Horaires du support', type: 'string' },
      { path: 'company.latitude', label: 'Latitude des bureaux', type: 'number', signed: true, hint: 'Pour la carte de la page Contact' },
      { path: 'company.longitude', label: 'Longitude des bureaux', type: 'number', signed: true },
      { path: 'company.facebook', label: 'Page Facebook', type: 'string', hint: 'Lien complet https://…' },
      { path: 'company.instagram', label: 'Compte Instagram', type: 'string', hint: 'Lien complet https://…' },
      { path: 'company.tiktok', label: 'Compte TikTok', type: 'string', hint: 'Lien complet https://…' },
      { path: 'company.validation_delay', label: 'Délai de validation annoncé', type: 'string', hint: 'Ex. « 24 à 48 heures »' },
      { path: 'company.stats_min', label: 'Seuil d’affichage des chiffres', type: 'number', hint: 'Un chiffre plus petit n’est pas affiché publiquement' },
    ],
  },
  {
    id: 'notifications', title: 'Notifications', fields: [
      { path: 'notifications.drivers_new_order', label: 'Prévenir les livreurs proches d’une commande prête', type: 'boolean', hint: 'Notification et son chez les livreurs disponibles dans le rayon' },
      { path: 'notifications.admin_every_step', label: 'L’équipe reçoit chaque étape de chaque commande', type: 'boolean', hint: 'Sinon : seulement annulations, désistements, réclamations et paiements à vérifier' },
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
      { path: 'delivery.handover_radius_m', label: 'Distance maximale à la remise', unit: 'm', type: 'number', hint: 'Avec le contrôle de position' },
      { path: 'delivery.failed_driver_paid', label: 'Livreur payé si le client est absent ou refuse', type: 'boolean', hint: 'Le client n’est alors pas remboursé des frais de livraison' },
      { path: 'delivery.proof_photo_required', label: 'Photo de remise obligatoire', type: 'boolean' },
    ],
  },
  {
    id: 'especes', title: 'Espèces et livreurs', fields: [
      { path: 'cash.enabled', label: 'Paiement en espèces autorisé', type: 'boolean' },
      { path: 'cash.max_per_order.USD', label: 'Espèces maximum par commande (dollars)', unit: 'USD', type: 'number' },
      { path: 'cash.max_per_order.CDF', label: 'Espèces maximum par commande (francs)', unit: 'FC', type: 'number' },
      { path: 'cash.min_completed_orders', label: 'Commandes livrées avant de payer en espèces', type: 'number', hint: '0 = dès la première commande' },
      { path: 'cash.max_failed_deliveries', label: 'Livraisons ratées avant de bloquer les espèces', type: 'number', hint: 'Client absent ou refus : au-delà, il doit payer par mobile money' },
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
      { path: 'fx.max_age_hours', label: 'Taux de change périmé après', unit: 'h', type: 'number', hint: 'Au-delà, les paiements entre devises sont bloqués et l’équipe est prévenue' },
      { path: 'fx.source', label: 'Mise à jour du taux', type: 'select', options: [{ value: 'manual', label: 'Manuelle (saisie par l’équipe)' }, { value: 'auto', label: 'Automatique toutes les 6 h (taux du marché)' }], hint: 'En automatique, un écart brutal n’est jamais appliqué : l’équipe est prévenue' },
      { path: 'fx.auto_max_change_percent', label: 'Écart maximal accepté automatiquement', unit: '%', type: 'number' },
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