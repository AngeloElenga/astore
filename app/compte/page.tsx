"use client";

import React from "react"

import { useState } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  User,
  Mail,
  Phone,
  MapPin,
  Package,
  Heart,
  Settings,
  CreditCard,
  Bell,
  Shield,
  Edit,
  Save,
  Camera,
  ChevronRight,
  ShoppingBag,
  Clock,
  CheckCircle,
  Truck,
} from "lucide-react";

const recentOrders = [
  {
    id: "CMD-2024-001",
    date: "25 Jan 2024",
    total: "45,000 FCFA",
    statut: "livree",
    items: 2,
  },
  {
    id: "CMD-2024-002",
    date: "22 Jan 2024",
    total: "125,000 FCFA",
    statut: "en_livraison",
    items: 3,
  },
  {
    id: "CMD-2024-003",
    date: "18 Jan 2024",
    total: "32,500 FCFA",
    statut: "livree",
    items: 1,
  },
];

const favoriteProducts = [
  {
    id: 1,
    nom: "Robe de soiree elegante",
    prix: 35000,
    image: "/placeholder.svg?height=100&width=100",
  },
  {
    id: 2,
    nom: "Ecouteurs Bluetooth Pro",
    prix: 45000,
    image: "/placeholder.svg?height=100&width=100",
  },
  {
    id: 3,
    nom: "Sac a main cuir",
    prix: 28000,
    image: "/placeholder.svg?height=100&width=100",
  },
];

const statusConfig: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  en_attente: {
    label: "En attente",
    icon: <Clock className="h-4 w-4" />,
    color: "bg-yellow-100 text-yellow-700",
  },
  en_livraison: {
    label: "En livraison",
    icon: <Truck className="h-4 w-4" />,
    color: "bg-blue-100 text-blue-700",
  },
  livree: {
    label: "Livree",
    icon: <CheckCircle className="h-4 w-4" />,
    color: "bg-green-100 text-green-700",
  },
};

export default function AccountPage() {
  const [isEditing, setIsEditing] = useState(false);
  const [nom, setNom] = useState("Marie Dupont");
  const [email, setEmail] = useState("marie.dupont@email.com");
  const [telephone, setTelephone] = useState("+225 07 12 34 56 78");
  const [adresse, setAdresse] = useState("Cocody Riviera 3, Rue des Jardins");

  const handleSave = () => {
    setIsEditing(false);
    // Save logic here
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />

      <main className="flex-1">
        <div className="container mx-auto px-4 py-8">
          {/* Profile Header */}
          <div className="mb-8 rounded-2xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-6 lg:p-8">
            <div className="flex flex-col items-center gap-6 lg:flex-row">
              <div className="relative">
                <Avatar className="h-24 w-24 border-4 border-background shadow-lg lg:h-32 lg:w-32">
                  <AvatarImage
                    src="/placeholder.svg?height=128&width=128"
                    alt="Profile"
                  />
                  <AvatarFallback className="text-2xl">MD</AvatarFallback>
                </Avatar>
                <button className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-110">
                  <Camera className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 text-center lg:text-left">
                <h1 className="text-2xl font-bold text-foreground lg:text-3xl">
                  {nom}
                </h1>
                <p className="mt-1 text-muted-foreground">{email}</p>
                <div className="mt-3 flex flex-wrap justify-center gap-2 lg:justify-start">
                  <Badge variant="secondary">Client depuis Jan 2024</Badge>
                  <Badge className="bg-green-100 text-green-700">
                    12 commandes
                  </Badge>
                </div>
              </div>
              <div className="flex gap-3">
                <Button variant="outline" size="sm">
                  <Settings className="mr-2 h-4 w-4" />
                  Parametres
                </Button>
              </div>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100">
                  <Package className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">12</p>
                  <p className="text-sm text-muted-foreground">Commandes</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-pink-100">
                  <Heart className="h-6 w-6 text-pink-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">8</p>
                  <p className="text-sm text-muted-foreground">Favoris</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-100">
                  <CreditCard className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">
                    450K
                  </p>
                  <p className="text-sm text-muted-foreground">FCFA depenses</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-100">
                  <Truck className="h-6 w-6 text-orange-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">1</p>
                  <p className="text-sm text-muted-foreground">En cours</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Tabs */}
          <Tabs defaultValue="profil" className="space-y-6">
            <TabsList className="flex h-auto flex-wrap gap-2 bg-transparent p-0">
              <TabsTrigger
                value="profil"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <User className="mr-2 h-4 w-4" />
                Profil
              </TabsTrigger>
              <TabsTrigger
                value="commandes"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <Package className="mr-2 h-4 w-4" />
                Commandes
              </TabsTrigger>
              <TabsTrigger
                value="favoris"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <Heart className="mr-2 h-4 w-4" />
                Favoris
              </TabsTrigger>
              <TabsTrigger
                value="securite"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <Shield className="mr-2 h-4 w-4" />
                Securite
              </TabsTrigger>
            </TabsList>

            {/* Profile Tab */}
            <TabsContent value="profil">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Informations personnelles</CardTitle>
                  {isEditing ? (
                    <Button onClick={handleSave} size="sm">
                      <Save className="mr-2 h-4 w-4" />
                      Enregistrer
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditing(true)}
                    >
                      <Edit className="mr-2 h-4 w-4" />
                      Modifier
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="nom">Nom complet</Label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="nom"
                          value={nom}
                          onChange={(e) => setNom(e.target.value)}
                          disabled={!isEditing}
                          className="pl-10"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          disabled={!isEditing}
                          className="pl-10"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="telephone">Telephone</Label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="telephone"
                          value={telephone}
                          onChange={(e) => setTelephone(e.target.value)}
                          disabled={!isEditing}
                          className="pl-10"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="adresse">Adresse de livraison</Label>
                      <div className="relative">
                        <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="adresse"
                          value={adresse}
                          onChange={(e) => setAdresse(e.target.value)}
                          disabled={!isEditing}
                          className="pl-10"
                        />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Orders Tab */}
            <TabsContent value="commandes">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Mes commandes recentes</CardTitle>
                  <Link href="/compte/commandes">
                    <Button variant="outline" size="sm">
                      Voir tout
                      <ChevronRight className="ml-2 h-4 w-4" />
                    </Button>
                  </Link>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {recentOrders.map((order) => (
                      <div
                        key={order.id}
                        className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-muted/50"
                      >
                        <div className="flex items-center gap-4">
                          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                            <ShoppingBag className="h-6 w-6 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium text-foreground">
                              {order.id}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {order.date} - {order.items} article(s)
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-foreground">
                            {order.total}
                          </p>
                          <Badge
                            className={`${statusConfig[order.statut].color} flex w-fit items-center gap-1`}
                          >
                            {statusConfig[order.statut].icon}
                            {statusConfig[order.statut].label}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Favorites Tab */}
            <TabsContent value="favoris">
              <Card>
                <CardHeader>
                  <CardTitle>Mes produits favoris</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {favoriteProducts.map((product) => (
                      <div
                        key={product.id}
                        className="flex items-center gap-4 rounded-lg border p-4 transition-colors hover:bg-muted/50"
                      >
                        <img
                          src={product.image || "/placeholder.svg"}
                          alt={product.nom}
                          className="h-16 w-16 rounded-lg object-cover"
                        />
                        <div className="flex-1">
                          <p className="font-medium text-foreground line-clamp-1">
                            {product.nom}
                          </p>
                          <p className="text-sm font-semibold text-primary">
                            {product.prix.toLocaleString()} FCFA
                          </p>
                        </div>
                        <Button size="sm">Acheter</Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Security Tab */}
            <TabsContent value="securite">
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Changer le mot de passe</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="currentPassword">
                        Mot de passe actuel
                      </Label>
                      <Input
                        id="currentPassword"
                        type="password"
                        placeholder="Votre mot de passe actuel"
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="newPassword">Nouveau mot de passe</Label>
                        <Input
                          id="newPassword"
                          type="password"
                          placeholder="Nouveau mot de passe"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="confirmPassword">Confirmer</Label>
                        <Input
                          id="confirmPassword"
                          type="password"
                          placeholder="Confirmez le mot de passe"
                        />
                      </div>
                    </div>
                    <Button>Mettre a jour le mot de passe</Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Notifications</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Bell className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium">Notifications email</p>
                          <p className="text-sm text-muted-foreground">
                            Recevoir les mises a jour par email
                          </p>
                        </div>
                      </div>
                      <Button variant="outline" size="sm">
                        Actif
                      </Button>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Phone className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium">Notifications SMS</p>
                          <p className="text-sm text-muted-foreground">
                            Recevoir les alertes par SMS
                          </p>
                        </div>
                      </div>
                      <Button variant="outline" size="sm">
                        Actif
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </main>

      <Footer />
    </div>
  );
}
