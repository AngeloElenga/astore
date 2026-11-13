"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  Zap,
  UserCircle,
  Store,
  Bike,
  ArrowLeft,
  Phone,
  User,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { ApiError } from "@/lib/api";
import { applyFieldErrors } from "@/lib/forms";

// --- Schéma de validation (adapté du fichier métier) ---
const registerSchema = z
  .object({
    name: z.string().min(2, "Indiquez votre nom complet."),
    email: z.string().email("Adresse email invalide."),
    phone: z
      .string()
      .regex(/^\+?[0-9\s-]{7,20}$/, "Numéro de téléphone invalide."),
    password: z.string().min(8, "Au moins 8 caractères."),
    password_confirmation: z.string(),
    role: z.enum(["client", "vendeur", "livreur"]),
    accept_whatsapp: z.boolean(),
    accept_terms: z.boolean().refine((v) => v, {
      message: "Vous devez accepter les conditions d'utilisation.",
    }),
  })
  .refine((v) => v.password === v.password_confirmation, {
    path: ["password_confirmation"],
    message: "Les mots de passe ne correspondent pas.",
  })
  .refine((v) => v.role === "client" || v.accept_whatsapp, {
    path: ["accept_whatsapp"],
    message:
      "Les vendeurs et livreurs reçoivent les commandes par WhatsApp : cette case est obligatoire.",
  });

type RegisterValues = z.infer<typeof registerSchema>;

const ROLES = ["client", "vendeur", "livreur"] as const;
type RoleKey = (typeof ROLES)[number];

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register } = useAuth();
  const [showPassword, setShowPassword] = useState(false);

  // Rôle initial depuis ?role= (ex: /inscription?role=vendeur)
  const roleParam = searchParams.get("role");
  const initialRole: RoleKey =
    roleParam === "vendeur" || roleParam === "livreur" ? roleParam : "client";

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      password: "",
      password_confirmation: "",
      role: initialRole,
      accept_whatsapp: initialRole !== "client",
      accept_terms: false,
    },
  });
  const { errors, isSubmitting } = form.formState;
  const currentRole = form.watch("role");

  async function onSubmit(values: RegisterValues) {
    try {
      await register(values);
      toast.success(
        "Compte créé. Un code vous a été envoyé sur WhatsApp."
      );
      router.replace("/verification");
    } catch (error) {
      if (!applyFieldErrors(error, form.setError)) {
        toast.error(
          error instanceof ApiError
            ? error.message
            : "Inscription impossible. Réessayez."
        );
      }
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-background via-background to-primary/5">
      {/* Header */}
      {/* <header className="container mx-auto flex items-center justify-between p-4">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary">
            <Zap className="h-6 w-6 text-primary-foreground" />
          </div>
          <span className="text-xl font-bold text-foreground">AStore</span>
        </Link>
        <Link href="/">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Retour
          </Button>
        </Link>
      </header> */}

      {/* Main Content */}
      <main className="container mx-auto flex flex-1 items-center justify-center px-4 py-8">
        <Card className="w-full max-w-2xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold">Inscription</CardTitle>
            <p className="text-muted-foreground">
              Créez votre compte AStore
            </p>
          </CardHeader>
          <CardContent>
            {/* Tabs de rôle : le choix met à jour form.role */}
            <Tabs
              value={currentRole}
              onValueChange={(v) => form.setValue("role", v as RoleKey, { shouldValidate: true })}
              className="mb-6"
            >
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="client" className="flex items-center gap-1">
                  <UserCircle className="h-4 w-4" />
                  <span className="hidden sm:inline">Client</span>
                </TabsTrigger>
                <TabsTrigger value="vendeur" className="flex items-center gap-1">
                  <Store className="h-4 w-4" />
                  <span className="hidden sm:inline">Vendeur</span>
                </TabsTrigger>
                <TabsTrigger value="livreur" className="flex items-center gap-1">
                  <Bike className="h-4 w-4" />
                  <span className="hidden sm:inline">Livreur</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="client">
                <div className="mb-4 rounded-lg bg-blue-50 p-3">
                  <p className="text-sm text-blue-700">
                    Inscrivez-vous pour commander et suivre vos livraisons en
                    temps réel.
                  </p>
                </div>
              </TabsContent>
              <TabsContent value="vendeur">
                <div className="mb-4 rounded-lg bg-green-50 p-3">
                  <p className="text-sm text-green-700">
                    Rejoignez notre réseau de vendeurs et développez votre
                    activité. Votre compte sera validé par notre équipe.
                  </p>
                </div>
              </TabsContent>
              <TabsContent value="livreur">
                <div className="mb-4 rounded-lg bg-orange-50 p-3">
                  <p className="text-sm text-orange-700">
                    Devenez livreur partenaire et gagnez de l'argent à votre
                    rythme. Votre dossier sera examiné par notre équipe.
                  </p>
                </div>
              </TabsContent>
            </Tabs>

            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-4"
              noValidate
            >
              {/* Nom + Téléphone */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">Nom complet</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="name"
                      type="text"
                      autoComplete="name"
                      placeholder="Votre nom"
                      className="pl-10"
                      {...form.register("name")}
                      aria-invalid={!!errors.name}
                    />
                  </div>
                  {errors.name && (
                    <p className="text-sm text-destructive">
                      {errors.name.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Téléphone (WhatsApp)</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="+243 81 234 5678"
                      className="pl-10"
                      {...form.register("phone")}
                      aria-invalid={!!errors.phone}
                    />
                  </div>
                  {errors.phone && (
                    <p className="text-sm text-destructive">
                      {errors.phone.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="votre@email.com"
                    className="pl-10"
                    {...form.register("email")}
                    aria-invalid={!!errors.email}
                  />
                </div>
                {errors.email && (
                  <p className="text-sm text-destructive">
                    {errors.email.message}
                  </p>
                )}
              </div>

              {/* Mots de passe */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="password">Mot de passe</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Au moins 8 caractères"
                      className="pl-10 pr-10"
                      {...form.register("password")}
                      aria-invalid={!!errors.password}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={
                        showPassword
                          ? "Masquer le mot de passe"
                          : "Afficher le mot de passe"
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-sm text-destructive">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password_confirmation">Confirmer</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="password_confirmation"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Confirmez le mot de passe"
                      className="pl-10"
                      {...form.register("password_confirmation")}
                      aria-invalid={!!errors.password_confirmation}
                    />
                  </div>
                  {errors.password_confirmation && (
                    <p className="text-sm text-destructive">
                      {errors.password_confirmation.message}
                    </p>
                  )}
                </div>
              </div>

              {/* WhatsApp (obligatoire pour vendeur/livreur) */}
              <Controller
                control={form.control}
                name="accept_whatsapp"
                render={({ field }) => (
                  <div className="space-y-1">
                    <div className="flex items-start gap-2">
                      <Checkbox
                        id="accept_whatsapp"
                        checked={field.value}
                        onCheckedChange={(v) =>
                          field.onChange(v === true)
                        }
                        className="mt-0.5"
                      />
                      <Label
                        htmlFor="accept_whatsapp"
                        className="text-sm font-normal leading-relaxed cursor-pointer"
                      >
                        J'accepte de recevoir les messages importants
                        (commandes, livraisons) sur WhatsApp.
                      </Label>
                    </div>
                    {errors.accept_whatsapp && (
                      <p className="text-sm text-destructive">
                        {errors.accept_whatsapp.message}
                      </p>
                    )}
                  </div>
                )}
              />

              {/* CGU + confidentialité */}
              <Controller
                control={form.control}
                name="accept_terms"
                render={({ field }) => (
                  <div className="space-y-1">
                    <div className="flex items-start gap-2">
                      <Checkbox
                        id="accept_terms"
                        checked={field.value}
                        onCheckedChange={(v) =>
                          field.onChange(v === true)
                        }
                        className="mt-0.5"
                      />
                      <Label
                        htmlFor="accept_terms"
                        className="text-sm font-normal leading-relaxed cursor-pointer"
                      >
                        J'accepte les{" "}
                        <Link
                          href="/legal/cgu"
                          className="text-primary hover:underline"
                          target="_blank"
                        >
                          conditions générales d'utilisation
                        </Link>{" "}
                        et la{" "}
                        <Link
                          href="/legal/confidentialite"
                          className="text-primary hover:underline"
                          target="_blank"
                        >
                          politique de confidentialité
                        </Link>
                        .
                      </Label>
                    </div>
                    {errors.accept_terms && (
                      <p className="text-sm text-destructive">
                        {errors.accept_terms.message}
                      </p>
                    )}
                  </div>
                )}
              />

              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Inscription en cours…" : "S'inscrire"}
              </Button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-sm text-muted-foreground">
                Vous avez déjà un compte ?{" "}
                <Link
                  href="/connexion"
                  className="font-medium text-primary hover:underline"
                >
                  Connectez-vous
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <React.Suspense fallback={null}>
      <RegisterForm />
    </React.Suspense>
  );
}