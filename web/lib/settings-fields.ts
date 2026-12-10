export type SettingField = {
  path: string
  label: string
  hint?: string
  type: 'number' | 'boolean' | 'select' | 'text' | 'string' | 'multi'
  unit?: string
  /** Nombre pouvant être négatif (coordonnées GPS) */
  signed?: boolean
  options?: { value: string; label: string }[]
}

/** Villes où AStore peut ouvrir (même liste que l'API, App\Support\Cities). */
export const CITY_CATALOG = [
  'Kinshasa', 'Lubumbashi', 'Goma', 'Bukavu', 'Kisangani', 'Mbuji-Mayi', 'Kananga', 'Matadi',
  'Boma', 'Kolwezi', 'Likasi', 'Kikwit', 'Bunia', 'Mbandaka', 'Kindu',
] as const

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
      { path: 'features.ai_assistant', label: 'Assistant IA (questions-réponses)', type: 'boolean', hint: 'Ouvert à tous, même sans compte (visiteurs, clients, vendeurs, livreurs, admin). Nécessite la clé Gemini sur le serveur. Les questions sont traitées par le fournisseur d’IA' },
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
      { path: 'features.team_alerts', label: 'Bouton « Alerter l’équipe »', type: 'boolean', hint: 'Clients, vendeurs et livreurs (SOS avec position pour le livreur). SMS d’astreinte : ALERT_SMS_TO dans .env' },
      { path: 'features.work_zones', label: 'Zones et horaires de travail', type: 'boolean', hint: 'Communes et créneaux des livreurs, communes livrées par chaque boutique' },
      { path: 'features.vendor_kyb', label: 'Vérification des boutiques (KYB)', type: 'boolean', hint: '« Vendeur Approuvé » (téléphone + position confirmée) et « Vendeur Vérifié » (pièce, adresse, RCCM, n° national). Allumé : la position doit être confirmée avant de valider une boutique' },
      { path: 'features.subscriptions', label: 'Abonnements des boutiques', type: 'boolean', hint: 'Formules, prix, commissions et limites : menu Abonnements. Éteint = commission générale pour tous, sans limite' },
      { path: 'features.group_buy', label: 'Achat groupé entre amis', type: 'boolean', hint: 'Prix de groupe choisi par la boutique ; payé d’avance, remboursé si le groupe n’est pas complet' },
      { path: 'group_buy.default_hours', label: 'Achat groupé : durée par défaut', unit: 'h', type: 'number' },
      { path: 'group_buy.max_hours', label: 'Achat groupé : durée maximale', unit: 'h', type: 'number' },
      { path: 'group_buy.max_quantity', label: 'Achat groupé : articles max. par participant', type: 'number' },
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
      { path: 'features.loyalty', label: 'Points de fidélité', type: 'boolean', hint: 'Points à chaque commande livrée, échangés contre un bon financé par AStore' },
      { path: 'loyalty.points_per.USD', label: 'Fidélité : points par unité dépensée', unit: 'pt / $', type: 'number' },
      { path: 'loyalty.points_per.CDF', label: 'Fidélité : points par unité dépensée', unit: 'pt / FC', type: 'number', hint: '0,0004 = 1 point pour 2 500 FC' },
      { path: 'loyalty.point_value.USD', label: 'Fidélité : valeur d’un point', unit: 'USD', type: 'number' },
      { path: 'loyalty.point_value.CDF', label: 'Fidélité : valeur d’un point', unit: 'CDF', type: 'number' },
      { path: 'loyalty.min_redeem', label: 'Fidélité : points minimum pour un bon', type: 'number' },
      { path: 'loyalty.voucher_days', label: 'Fidélité : validité du bon', unit: 'jours', type: 'number' },
      { path: 'loyalty.min_order.USD', label: 'Fidélité : panier minimum pour le bon', unit: 'USD', type: 'number' },
      { path: 'loyalty.min_order.CDF', label: 'Fidélité : panier minimum pour le bon', unit: 'CDF', type: 'number' },
      { path: 'features.delivery_pass', label: 'Abonnement livraison des clients', type: 'boolean', hint: 'Remise sur les frais de livraison payée par AStore : le livreur garde sa part' },
      { path: 'delivery_pass.prices.weekly.USD', label: 'Abonnement livraison : prix semaine', unit: 'USD', type: 'number' },
      { path: 'delivery_pass.prices.weekly.CDF', label: 'Abonnement livraison : prix semaine', unit: 'CDF', type: 'number' },
      { path: 'delivery_pass.prices.monthly.USD', label: 'Abonnement livraison : prix mois', unit: 'USD', type: 'number' },
      { path: 'delivery_pass.prices.monthly.CDF', label: 'Abonnement livraison : prix mois', unit: 'CDF', type: 'number' },
      { path: 'delivery_pass.prices.quarterly.USD', label: 'Abonnement livraison : prix 3 mois', unit: 'USD', type: 'number' },
      { path: 'delivery_pass.prices.quarterly.CDF', label: 'Abonnement livraison : prix 3 mois', unit: 'CDF', type: 'number' },
      { path: 'delivery_pass.deliveries.weekly', label: 'Abonnement livraison : livraisons remisées (semaine)', type: 'number' },
      { path: 'delivery_pass.deliveries.monthly', label: 'Abonnement livraison : livraisons remisées (mois)', type: 'number' },
      { path: 'delivery_pass.deliveries.quarterly', label: 'Abonnement livraison : livraisons remisées (3 mois)', type: 'number' },
      { path: 'delivery_pass.discount_percent', label: 'Abonnement livraison : remise', unit: '%', type: 'number' },
      { path: 'delivery_pass.max_discount.USD', label: 'Abonnement livraison : remise max. par course', unit: 'USD', type: 'number' },
      { path: 'delivery_pass.max_discount.CDF', label: 'Abonnement livraison : remise max. par course', unit: 'CDF', type: 'number' },
      { path: 'features.heavy_items', label: 'Objets lourds (taille des colis)', type: 'boolean', hint: 'Les boutiques indiquent la taille ; les colis volumineux ont un supplément et vont aux livreurs équipés du bon véhicule' },
      { path: 'delivery.size_classes.bulky.surcharge.CDF', label: 'Supplément colis volumineux', unit: 'CDF', type: 'number' },
      { path: 'delivery.size_classes.bulky.surcharge.USD', label: 'Supplément colis volumineux', unit: 'USD', type: 'number' },
      { path: 'delivery.size_classes.xl.surcharge.CDF', label: 'Supplément colis très volumineux', unit: 'CDF', type: 'number' },
      { path: 'delivery.size_classes.xl.surcharge.USD', label: 'Supplément colis très volumineux', unit: 'USD', type: 'number' },
      { path: 'features.store_pickup', label: 'Retrait en boutique', type: 'boolean', hint: 'Chaque boutique choisit de le proposer (page Ma boutique). Payé en ligne' },
      { path: 'cash.pickup_allowed', label: 'Espèces acceptées au retrait en boutique', type: 'boolean', hint: 'La boutique encaisse tout ; la part d’AStore est déduite de ses prochains gains' },
      { path: 'cash.vendor_max_debt.CDF', label: 'Dette maximale d’une boutique (espèces)', unit: 'CDF', type: 'number', hint: 'Au-delà, ses clients paient en ligne jusqu’à ce que la dette soit remboursée par ses ventes' },
      { path: 'cash.vendor_max_debt.USD', label: 'Dette maximale d’une boutique (espèces)', unit: 'USD', type: 'number' },
      { path: 'delivery.pickup_hold_hours', label: 'Retrait en boutique : délai pour venir', unit: 'h', type: 'number', hint: 'Ensuite la commande est annulée, le stock remis et le client remboursé s’il a payé' },
      { path: 'features.vendor_delivery', label: 'Livraison par la boutique', type: 'boolean', hint: 'Pour les boutiques qui ont leur transport (meubles, matériaux). Elles gardent leurs frais. Payé en ligne' },
      { path: 'features.deposit_booking', label: 'Réservation avec acompte (véhicules…)', type: 'boolean', hint: 'Acompte payé en ligne, remise en main propre à la boutique ; la commission AStore est prise sur l’acompte' },
      { path: 'deposit.min_percent', label: 'Acompte minimum', unit: '%', type: 'number' },
      { path: 'deposit.max_percent', label: 'Acompte maximum', unit: '%', type: 'number' },
      { path: 'deposit.hold_days', label: 'Acompte : délai pour venir voir l’article', unit: 'jours', type: 'number' },
      { path: 'features.promo_popup', label: 'Fenêtre « Bons plans »', type: 'boolean', hint: 'Montre aux visiteurs les produits à prix barré et les codes que les boutiques choisissent d’afficher. Jamais pendant la commande ni dans les espaces pros' },
      { path: 'promo_popup.every_hours', label: 'Bons plans : la revoir au plus toutes les', unit: 'h', type: 'number' },
      { path: 'promo_popup.delay_seconds', label: 'Bons plans : attente avant de l’ouvrir', unit: 's', type: 'number' },
      { path: 'features.wishlists', label: 'Listes d’envies partageables', type: 'boolean', hint: 'Mariage, anniversaire, naissance : les proches offrent les articles depuis un lien' },
      { path: 'features.driver_levels', label: 'Niveaux des livreurs', type: 'boolean', hint: 'Débutant → Or : retraits plus rapides et courses vues en premier. Réglages : menu Bonus et niveaux' },
      { path: 'features.surge_bonus', label: 'Bonus livreurs (pointe et pluie)', type: 'boolean', hint: 'Payé par AStore, dans la limite du budget du jour. Réglages et bouton « Pluie » : menu Bonus et niveaux' },
      { path: 'features.chat_shop', label: 'Discussion client ↔ boutique', type: 'boolean' },
      { path: 'features.chat_mask_contacts', label: 'Masquer numéros et e-mails entre client et boutique', type: 'boolean', hint: 'Évite les ventes hors AStore (et les arnaques)' },
      { path: 'features.chat_admin', label: 'Discussion de l’équipe admin', type: 'boolean', hint: 'Salon commun + messages directs' },
      { path: 'features.chat_vendor_team', label: 'Discussion boutique ↔ employés', type: 'boolean', hint: 'Nécessite les employés des boutiques' },
      { path: 'features.admin_roles', label: 'Rôles de l’équipe admin (sous-admins)', type: 'boolean', hint: 'Éteint : tous les admins ont tous les droits. Allumé : chacun selon son rôle (page Équipe)' },
    ],
  },
  {
    id: 'langues-villes', title: 'Langues et villes', fields: [
      { path: 'features.lang_en', label: 'Anglais', type: 'boolean', hint: 'Proposé dans le menu des langues, et choisi tout seul si le téléphone est réglé en anglais. Faites relire les traductions avant d’allumer' },
      { path: 'features.lang_pt', label: 'Portugais', type: 'boolean', hint: 'Portugais d’Angola et du Mozambique' },
      { path: 'features.lang_es', label: 'Espagnol', type: 'boolean' },
      { path: 'features.multi_city', label: 'Plusieurs villes (couverture nationale)', type: 'boolean', hint: 'Éteint : tout est à Kinshasa. Allumé : chaque boutique et chaque livreur choisit sa ville, les clients voient les produits de leur ville' },
      { path: 'cities.enabled', label: 'Villes ouvertes', type: 'multi', hint: 'Ouvrez une ville seulement quand des boutiques et des livreurs y sont prêts. Vérifiez sur place la liste des communes', options: CITY_CATALOG.map((c) => ({ value: c, label: c })) },
    ],
  },
  {
    id: 'ia', title: 'IA', fields: [
      { path: 'ai.daily_limit', label: 'Appels IA par jour au maximum', type: 'number', hint: 'Garde l’IA dans le quota gratuit. 0 = sans limite' },
      { path: 'ai.chat_per_user_daily', label: 'Questions à l’assistant par personne et par jour', type: 'number', hint: '0 = sans limite' },
      { path: 'ai.chat_per_guest_daily', label: 'Questions par visiteur sans compte et par jour', type: 'number', hint: 'Compté par adresse IP. 0 = sans limite' },
      { path: 'ai.chat_guest_daily_total', label: 'Plafond commun à tous les visiteurs, par jour', type: 'number', hint: 'Garde le quota gratuit pour les comptes connectés. 0 = sans limite' },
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
      { path: 'fees.delivery_commission_percent', label: 'Part AStore sur la livraison', unit: '%', type: 'number', hint: 'Le reste revient au livreur' },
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
      { path: 'features.grouped_delivery', label: 'Livraison groupée', type: 'boolean', hint: 'Panier de plusieurs boutiques proches : un seul livreur, un seul code, frais réduits' },
      { path: 'delivery.group_discount_percent', label: 'Livraison groupée : remise par boutique en plus', unit: '%', type: 'number', hint: 'La boutique la plus chère en livraison garde ses frais' },
      { path: 'delivery.group_max_shops', label: 'Livraison groupée : boutiques maximum', type: 'number' },
      { path: 'delivery.group_radius_km', label: 'Livraison groupée : distance max. entre boutiques', unit: 'km', type: 'number' },
      { path: 'delivery.group_wait_minutes', label: 'Livraison groupée : attente max. d’une boutique en retard', unit: 'min', type: 'number', hint: 'Passé ce délai, les colis prêts partent sans elle' },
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