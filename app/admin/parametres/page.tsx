"use client";

import { useState } from "react";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Settings,
  Percent,
  Truck,
  CreditCard,
  Bell,
  Shield,
  Globe,
  Palette,
  Save,
  RefreshCw,
} from "lucide-react";

export default function AdminSettingsPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Commission settings
  const [commissionVendeur, setCommissionVendeur] = useState("10");
  const [commissionLivreur, setCommissionLivreur] = useState("15");

  // Delivery settings
  const [fraisLivraisonBase, setFraisLivraisonBase] = useState("1500");
  const [fraisParKm, setFraisParKm] = useState("200");
  const [rayonLivraison, setRayonLivraison] = useState("25");
  const [tempsPreparation, setTempsPreparation] = useState("30");

  // Payment settings
  const [paiementEspeces, setPaiementEspeces] = useState(true);
  const [paiementMobileMoney, setPaiementMobileMoney] = useState(true);
  const [paiementCarte, setPaiementCarte] = useState(true);

  // Notification settings
  const [notifEmail, setNotifEmail] = useState(true);
  const [notifSMS, setNotifSMS] = useState(true);
  const [notifPush, setNotifPush] = useState(true);

  // Platform settings
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [inscriptionOuverte, setInscriptionOuverte] = useState(true);
  const [validationManuelle, setValidationManuelle] = useState(true);

  return (
    <div className="min-h-screen bg-background">
      <DashboardSidebar
        role="admin"
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
      />

      <main
        className={`transition-all duration-300 ${sidebarOpen ? "lg:ml-64" : "lg:ml-20"}`}
      >
        <div className="p-4 lg:p-8">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-foreground lg:text-3xl">
              Parametres de la plateforme
            </h1>
            <p className="mt-1 text-muted-foreground">
              Configurez les parametres generaux de RapidLiv
            </p>
          </div>

          <Tabs defaultValue="commissions" className="space-y-6">
            <TabsList className="flex h-auto flex-wrap gap-2 bg-transparent p-0">
              <TabsTrigger
                value="commissions"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <Percent className="mr-2 h-4 w-4" />
                Commissions
              </TabsTrigger>
              <TabsTrigger
                value="livraison"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <Truck className="mr-2 h-4 w-4" />
                Livraison
              </TabsTrigger>
              <TabsTrigger
                value="paiements"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <CreditCard className="mr-2 h-4 w-4" />
                Paiements
              </TabsTrigger>
              <TabsTrigger
                value="notifications"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <Bell className="mr-2 h-4 w-4" />
                Notifications
              </TabsTrigger>
              <TabsTrigger
                value="plateforme"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <Settings className="mr-2 h-4 w-4" />
                Plateforme
              </TabsTrigger>
            </TabsList>

            {/* Commissions Tab */}
            <TabsContent value="commissions">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Percent className="h-5 w-5 text-primary" />
                    Parametres des commissions
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="commission-vendeur">
                        Commission vendeur (%)
                      </Label>
                      <div className="flex items-center gap-2">
                        <Input
                          id="commission-vendeur"
                          type="number"
                          value={commissionVendeur}
                          onChange={(e) => setCommissionVendeur(e.target.value)}
                          className="max-w-24"
                        />
                        <span className="text-muted-foreground">%</span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Pourcentage preleve sur chaque vente
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="commission-livreur">
                        Commission livreur (%)
                      </Label>
                      <div className="flex items-center gap-2">
                        <Input
                          id="commission-livreur"
                          type="number"
                          value={commissionLivreur}
                          onChange={(e) => setCommissionLivreur(e.target.value)}
                          className="max-w-24"
                        />
                        <span className="text-muted-foreground">%</span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Pourcentage reverse au livreur sur les frais de livraison
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg bg-muted p-4">
                    <h4 className="mb-2 font-medium">Exemple de calcul</h4>
                    <p className="text-sm text-muted-foreground">
                      Pour une vente de 50,000 FCFA avec frais de livraison de
                      2,500 FCFA :
                    </p>
                    <ul className="mt-2 space-y-1 text-sm">
                      <li>
                        Commission vendeur: 50,000 x {commissionVendeur}% ={" "}
                        <strong>
                          {(50000 * Number(commissionVendeur)) / 100} FCFA
                        </strong>
                      </li>
                      <li>
                        Commission livraison: 2,500 x {commissionLivreur}% ={" "}
                        <strong>
                          {(2500 * Number(commissionLivreur)) / 100} FCFA
                        </strong>
                      </li>
                    </ul>
                  </div>

                  <Button className="w-full sm:w-auto">
                    <Save className="mr-2 h-4 w-4" />
                    Enregistrer les modifications
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Livraison Tab */}
            <TabsContent value="livraison">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Truck className="h-5 w-5 text-primary" />
                    Parametres de livraison
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="frais-base">
                        Frais de livraison de base (FCFA)
                      </Label>
                      <Input
                        id="frais-base"
                        type="number"
                        value={fraisLivraisonBase}
                        onChange={(e) => setFraisLivraisonBase(e.target.value)}
                      />
                      <p className="text-sm text-muted-foreground">
                        Frais minimum pour toute livraison
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="frais-km">Frais par km (FCFA)</Label>
                      <Input
                        id="frais-km"
                        type="number"
                        value={fraisParKm}
                        onChange={(e) => setFraisParKm(e.target.value)}
                      />
                      <p className="text-sm text-muted-foreground">
                        Frais supplementaires par kilometre
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="rayon">Rayon de livraison (km)</Label>
                      <Input
                        id="rayon"
                        type="number"
                        value={rayonLivraison}
                        onChange={(e) => setRayonLivraison(e.target.value)}
                      />
                      <p className="text-sm text-muted-foreground">
                        Distance maximale de livraison
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="temps">Temps de preparation (min)</Label>
                      <Input
                        id="temps"
                        type="number"
                        value={tempsPreparation}
                        onChange={(e) => setTempsPreparation(e.target.value)}
                      />
                      <p className="text-sm text-muted-foreground">
                        Temps moyen de preparation d'une commande
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg bg-muted p-4">
                    <h4 className="mb-2 font-medium">
                      Calcul des frais de livraison
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      Frais totaux = {fraisLivraisonBase} FCFA + (distance x{" "}
                      {fraisParKm} FCFA)
                    </p>
                    <p className="mt-2 text-sm">
                      Exemple pour 5 km:{" "}
                      <strong>
                        {Number(fraisLivraisonBase) + 5 * Number(fraisParKm)} FCFA
                      </strong>
                    </p>
                  </div>

                  <Button className="w-full sm:w-auto">
                    <Save className="mr-2 h-4 w-4" />
                    Enregistrer les modifications
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Paiements Tab */}
            <TabsContent value="paiements">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-primary" />
                    Modes de paiement
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-lg border p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100">
                          <CreditCard className="h-5 w-5 text-green-600" />
                        </div>
                        <div>
                          <p className="font-medium">Paiement en especes</p>
                          <p className="text-sm text-muted-foreground">
                            A la livraison
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={paiementEspeces}
                        onCheckedChange={setPaiementEspeces}
                      />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100">
                          <CreditCard className="h-5 w-5 text-orange-600" />
                        </div>
                        <div>
                          <p className="font-medium">Mobile Money</p>
                          <p className="text-sm text-muted-foreground">
                            Orange Money, MTN Money, Wave
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={paiementMobileMoney}
                        onCheckedChange={setPaiementMobileMoney}
                      />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
                          <CreditCard className="h-5 w-5 text-blue-600" />
                        </div>
                        <div>
                          <p className="font-medium">Carte bancaire</p>
                          <p className="text-sm text-muted-foreground">
                            Visa, Mastercard
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={paiementCarte}
                        onCheckedChange={setPaiementCarte}
                      />
                    </div>
                  </div>

                  <Button className="w-full sm:w-auto">
                    <Save className="mr-2 h-4 w-4" />
                    Enregistrer les modifications
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Notifications Tab */}
            <TabsContent value="notifications">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Bell className="h-5 w-5 text-primary" />
                    Parametres de notifications
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-lg border p-4">
                      <div>
                        <p className="font-medium">Notifications par email</p>
                        <p className="text-sm text-muted-foreground">
                          Envoi d'emails pour les mises a jour importantes
                        </p>
                      </div>
                      <Switch
                        checked={notifEmail}
                        onCheckedChange={setNotifEmail}
                      />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-4">
                      <div>
                        <p className="font-medium">Notifications SMS</p>
                        <p className="text-sm text-muted-foreground">
                          Envoi de SMS pour les commandes et livraisons
                        </p>
                      </div>
                      <Switch checked={notifSMS} onCheckedChange={setNotifSMS} />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-4">
                      <div>
                        <p className="font-medium">Notifications push</p>
                        <p className="text-sm text-muted-foreground">
                          Notifications en temps reel sur l'application
                        </p>
                      </div>
                      <Switch
                        checked={notifPush}
                        onCheckedChange={setNotifPush}
                      />
                    </div>
                  </div>

                  <Button className="w-full sm:w-auto">
                    <Save className="mr-2 h-4 w-4" />
                    Enregistrer les modifications
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Plateforme Tab */}
            <TabsContent value="plateforme">
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Shield className="h-5 w-5 text-primary" />
                      Securite et acces
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between rounded-lg border p-4">
                      <div>
                        <p className="font-medium">Mode maintenance</p>
                        <p className="text-sm text-muted-foreground">
                          Desactive l'acces au site pour les utilisateurs
                        </p>
                      </div>
                      <Switch
                        checked={maintenanceMode}
                        onCheckedChange={setMaintenanceMode}
                      />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-4">
                      <div>
                        <p className="font-medium">Inscriptions ouvertes</p>
                        <p className="text-sm text-muted-foreground">
                          Autoriser les nouvelles inscriptions
                        </p>
                      </div>
                      <Switch
                        checked={inscriptionOuverte}
                        onCheckedChange={setInscriptionOuverte}
                      />
                    </div>

                    <div className="flex items-center justify-between rounded-lg border p-4">
                      <div>
                        <p className="font-medium">
                          Validation manuelle des vendeurs/livreurs
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Les comptes necessitent une approbation admin
                        </p>
                      </div>
                      <Switch
                        checked={validationManuelle}
                        onCheckedChange={setValidationManuelle}
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Globe className="h-5 w-5 text-primary" />
                      Informations de la plateforme
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Nom de la plateforme</Label>
                        <Input defaultValue="RapidLiv" />
                      </div>
                      <div className="space-y-2">
                        <Label>Email de contact</Label>
                        <Input defaultValue="contact@rapidliv.ci" />
                      </div>
                      <div className="space-y-2">
                        <Label>Telephone</Label>
                        <Input defaultValue="+225 07 00 00 00 00" />
                      </div>
                      <div className="space-y-2">
                        <Label>Devise</Label>
                        <Select defaultValue="fcfa">
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="fcfa">FCFA (XOF)</SelectItem>
                            <SelectItem value="eur">Euro (EUR)</SelectItem>
                            <SelectItem value="usd">Dollar (USD)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <Button className="w-full sm:w-auto">
                      <Save className="mr-2 h-4 w-4" />
                      Enregistrer les modifications
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
