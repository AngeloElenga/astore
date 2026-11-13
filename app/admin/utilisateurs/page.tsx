"use client";

import React from "react"

import { useState } from "react";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  MoreVertical,
  Eye,
  Ban,
  CheckCircle,
  Trash2,
  Users,
  Store,
  Bike,
  UserCircle,
  Filter,
} from "lucide-react";

const users = [
  {
    id: 1,
    nom: "Marie Dupont",
    email: "marie.dupont@email.com",
    telephone: "+225 07 12 34 56 78",
    role: "client",
    statut: "actif",
    dateInscription: "15/01/2024",
    commandes: 12,
    avatar: "/placeholder.svg?height=40&width=40",
  },
  {
    id: 2,
    nom: "Boutique Elegance",
    email: "elegance@email.com",
    telephone: "+225 05 98 76 54 32",
    role: "vendeur",
    statut: "actif",
    dateInscription: "10/01/2024",
    commandes: 245,
    avatar: "/placeholder.svg?height=40&width=40",
  },
  {
    id: 3,
    nom: "Jean Kouadio",
    email: "jean.k@email.com",
    telephone: "+225 01 23 45 67 89",
    role: "livreur",
    statut: "en_attente",
    dateInscription: "20/01/2024",
    commandes: 0,
    avatar: "/placeholder.svg?height=40&width=40",
  },
  {
    id: 4,
    nom: "Tech Store CI",
    email: "techstore@email.com",
    telephone: "+225 07 11 22 33 44",
    role: "vendeur",
    statut: "suspendu",
    dateInscription: "05/01/2024",
    commandes: 89,
    avatar: "/placeholder.svg?height=40&width=40",
  },
  {
    id: 5,
    nom: "Amara Diallo",
    email: "amara.d@email.com",
    telephone: "+225 05 55 66 77 88",
    role: "livreur",
    statut: "actif",
    dateInscription: "12/01/2024",
    commandes: 156,
    avatar: "/placeholder.svg?height=40&width=40",
  },
  {
    id: 6,
    nom: "Sophie Bernard",
    email: "sophie.b@email.com",
    telephone: "+225 01 99 88 77 66",
    role: "client",
    statut: "actif",
    dateInscription: "18/01/2024",
    commandes: 8,
    avatar: "/placeholder.svg?height=40&width=40",
  },
];

const roleIcons: Record<string, React.ReactNode> = {
  client: <UserCircle className="h-4 w-4" />,
  vendeur: <Store className="h-4 w-4" />,
  livreur: <Bike className="h-4 w-4" />,
};

const roleColors: Record<string, string> = {
  client: "bg-blue-100 text-blue-700",
  vendeur: "bg-green-100 text-green-700",
  livreur: "bg-orange-100 text-orange-700",
};

const statusColors: Record<string, string> = {
  actif: "bg-green-100 text-green-700",
  en_attente: "bg-yellow-100 text-yellow-700",
  suspendu: "bg-red-100 text-red-700",
};

const statusLabels: Record<string, string> = {
  actif: "Actif",
  en_attente: "En attente",
  suspendu: "Suspendu",
};

export default function AdminUsersPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("tous");
  const [statusFilter, setStatusFilter] = useState("tous");
  const [selectedUser, setSelectedUser] = useState<(typeof users)[0] | null>(
    null
  );
  const [dialogOpen, setDialogOpen] = useState(false);

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.nom.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === "tous" || user.role === roleFilter;
    const matchesStatus =
      statusFilter === "tous" || user.statut === statusFilter;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const stats = [
    {
      title: "Total clients",
      value: users.filter((u) => u.role === "client").length,
      icon: Users,
      color: "text-blue-600 bg-blue-100",
    },
    {
      title: "Total vendeurs",
      value: users.filter((u) => u.role === "vendeur").length,
      icon: Store,
      color: "text-green-600 bg-green-100",
    },
    {
      title: "Total livreurs",
      value: users.filter((u) => u.role === "livreur").length,
      icon: Bike,
      color: "text-orange-600 bg-orange-100",
    },
    {
      title: "En attente",
      value: users.filter((u) => u.statut === "en_attente").length,
      icon: CheckCircle,
      color: "text-yellow-600 bg-yellow-100",
    },
  ];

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
              Gestion des utilisateurs
            </h1>
            <p className="mt-1 text-muted-foreground">
              Gerez tous les utilisateurs de la plateforme
            </p>
          </div>

          {/* Stats */}
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat) => (
              <Card key={stat.title}>
                <CardContent className="flex items-center gap-4 p-6">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${stat.color}`}
                  >
                    <stat.icon className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">
                      {stat.value}
                    </p>
                    <p className="text-sm text-muted-foreground">{stat.title}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Filters */}
          <Card className="mb-6">
            <CardContent className="p-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative flex-1 lg:max-w-md">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Rechercher par nom ou email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <Select value={roleFilter} onValueChange={setRoleFilter}>
                    <SelectTrigger className="w-40">
                      <Filter className="mr-2 h-4 w-4" />
                      <SelectValue placeholder="Role" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tous">Tous les roles</SelectItem>
                      <SelectItem value="client">Clients</SelectItem>
                      <SelectItem value="vendeur">Vendeurs</SelectItem>
                      <SelectItem value="livreur">Livreurs</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-40">
                      <SelectValue placeholder="Statut" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tous">Tous les statuts</SelectItem>
                      <SelectItem value="actif">Actif</SelectItem>
                      <SelectItem value="en_attente">En attente</SelectItem>
                      <SelectItem value="suspendu">Suspendu</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Users Table */}
          <Card>
            <CardHeader>
              <CardTitle>Liste des utilisateurs ({filteredUsers.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Utilisateur</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Telephone</TableHead>
                      <TableHead>Inscription</TableHead>
                      <TableHead>Commandes</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-10 w-10">
                              <AvatarImage src={user.avatar || "/placeholder.svg"} alt={user.nom} />
                              <AvatarFallback>
                                {user.nom.charAt(0)}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-medium text-foreground">
                                {user.nom}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={`${roleColors[user.role]} flex w-fit items-center gap-1`}
                          >
                            {roleIcons[user.role]}
                            <span className="capitalize">{user.role}</span>
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {user.telephone}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {user.dateInscription}
                        </TableCell>
                        <TableCell className="font-medium">
                          {user.commandes}
                        </TableCell>
                        <TableCell>
                          <Badge className={statusColors[user.statut]}>
                            {statusLabels[user.statut]}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => {
                                  setSelectedUser(user);
                                  setDialogOpen(true);
                                }}
                              >
                                <Eye className="mr-2 h-4 w-4" />
                                Voir details
                              </DropdownMenuItem>
                              {user.statut === "en_attente" && (
                                <DropdownMenuItem className="text-green-600">
                                  <CheckCircle className="mr-2 h-4 w-4" />
                                  Valider
                                </DropdownMenuItem>
                              )}
                              {user.statut === "actif" && (
                                <DropdownMenuItem className="text-yellow-600">
                                  <Ban className="mr-2 h-4 w-4" />
                                  Suspendre
                                </DropdownMenuItem>
                              )}
                              {user.statut === "suspendu" && (
                                <DropdownMenuItem className="text-green-600">
                                  <CheckCircle className="mr-2 h-4 w-4" />
                                  Reactiver
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem className="text-destructive">
                                <Trash2 className="mr-2 h-4 w-4" />
                                Supprimer
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      {/* User Details Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Details de l'utilisateur</DialogTitle>
            <DialogDescription>
              Informations completes sur l'utilisateur
            </DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <Avatar className="h-16 w-16">
                  <AvatarImage src={selectedUser.avatar || "/placeholder.svg"} alt={selectedUser.nom} />
                  <AvatarFallback className="text-xl">
                    {selectedUser.nom.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="text-lg font-semibold">{selectedUser.nom}</h3>
                  <Badge className={roleColors[selectedUser.role]}>
                    {selectedUser.role}
                  </Badge>
                </div>
              </div>
              <div className="space-y-2 rounded-lg bg-muted p-4">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Email</span>
                  <span className="font-medium">{selectedUser.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Telephone</span>
                  <span className="font-medium">{selectedUser.telephone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Inscription</span>
                  <span className="font-medium">
                    {selectedUser.dateInscription}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Commandes</span>
                  <span className="font-medium">{selectedUser.commandes}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Statut</span>
                  <Badge className={statusColors[selectedUser.statut]}>
                    {statusLabels[selectedUser.statut]}
                  </Badge>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
