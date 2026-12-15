"use client";

import React, { useState, useEffect } from "react";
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
import { Eye, EyeOff, Mail, Lock, UserCircle, Store, Bike, Phone, User } from "lucide-react";
import { clearReferral, storedReferral } from "@/lib/referral"
import { useAuth } from "@/components/providers/auth-provider";
import { ApiError } from "@/lib/api";
import { applyFieldErrors } from "@/lib/forms";
import { SocialLogin } from "@/components/auth/social-login";
import { homeFor } from "@/lib/auth";
import { BrandLogo } from "@/components/brand/brand-logo";

// --- Validation ---
const registerSchema = z
  .object({
    name: z.string().min(2, "Indiquez votre nom complet."),
    email: z.string().email("Adresse email invalide."),
    phone: z.string().regex(/^\+?[0-9\s-]{7,20}$/, "Numéro de téléphone invalide."),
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
    message: "Les vendeurs et livreurs reçoivent les commandes par WhatsApp : cette case est obligatoire.",
  });

type RegisterValues = z.infer<typeof registerSchema>;
type RoleKey = RegisterValues["role"];

const VISIBLE_FIELDS = [
  "name", "email", "phone", "password", "password_confirmation", "accept_whatsapp", "accept_terms",
];

const ROLES: RoleKey[] = ["client", "vendeur", "livreur"];

function isValidRole(value: string | null): value is RoleKey {
  return value !== null && ROLES.includes(value as RoleKey);
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register } = useAuth();

  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Rôle initial depuis ?role= (fallback : client)
  const roleParam = searchParams.get("role");
  const initialRole: RoleKey = isValidRole(roleParam) ? roleParam : "client";

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      password: "",
      password_confirmation: "",
      role: initialRole,
      accept_whatsapp: false,
      accept_terms: false,
    },
  });
  const { errors, isSubmitting } = form.formState;
  const currentRole = form.watch("role");

  // Synchronise le rôle du formulaire avec l'URL (ex : navigation arrière, lien partagé)
  useEffect(() => {
    const urlRole = searchParams.get("role");
    const target: RoleKey = isValidRole(urlRole) ? urlRole : "client";

    if (form.getValues("role") !== target) {
      form.setValue("role", target);
      form.clearErrors("accept_whatsapp");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Met à jour l'URL quand l'utilisateur clique sur un tab
  function changeRole(value: string) {
    if (!isValidRole(value)) return;

    form.setValue("role", value);
    form.clearErrors("accept_whatsapp");

    // Conserve les autres paramètres (redirect, etc.)
    const params = new URLSearchParams(searchParams.toString());
    if (value === "client") {
      // URL propre pour le rôle par défaut : /inscription
      params.delete("role");
    } else {
      params.set("role", value);
    }

    const query = params.toString();
    router.replace(query ? `/inscription?${query}` : "/inscription", { scroll: false });
  }

  async function onSubmit(values: RegisterValues) {
    setFormError(null);

    try {
      await register({ ...values, referral_code: values.role === "client" ? storedReferral() : null });
      clearReferral();
      toast.success("Compte créé. Un code vous a été envoyé sur WhatsApp.");
      router.replace("/verification");
    } catch (error) {
      if (applyFieldErrors(error, form.setError)) {
        const hidden = Object.entries((error as ApiError).errors).find(
          ([field]) => !VISIBLE_FIELDS.includes(field)
        );
        if (hidden) setFormError(hidden[1][0]);
        return;
      }

      const message =
        error instanceof ApiError
          ? error.message
          : "Inscription impossible : le serveur ne répond pas. Réessayez.";

      setFormError(message);
      toast.error(message);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-background via-background to-primary/5">
      <main className="container mx-auto flex flex-1 items-center justify-center px-4 py-8">
        <Card className="w-full max-w-2xl">
          <CardHeader className="text-center">
            <BrandLogo variant="horizontal" size={26} className="mx-auto mb-4" />
            <CardTitle className="text-2xl font-bold">Inscription</CardTitle>
            <p className="text-muted-foreground">Créez votre compte AStore</p>
          </CardHeader>

          <CardContent>
            <Tabs value={currentRole} onValueChange={changeRole} className="mb-6">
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
                    Inscrivez-vous pour commander et suivre vos livraisons en temps réel.
                  </p>
                </div>
              </TabsContent>
              <TabsContent value="vendeur">
                <div className="mb-4 rounded-lg bg-green-50 p-3">
                  <p className="text-sm text-green-700">
                    Rejoignez notre réseau de vendeurs et développez votre activité. Votre compte sera validé par
                    notre équipe.
                  </p>
                </div>
              </TabsContent>
              <TabsContent value="livreur">
                <div className="mb-4 rounded-lg bg-orange-50 p-3">
                  <p className="text-sm text-orange-700">
                    Devenez livreur partenaire et gagnez de l'argent à votre rythme. Votre dossier sera examiné par
                    notre équipe.
                  </p>
                </div>
              </TabsContent>
            </Tabs>

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
              {formError && (
                <p
                  role="alert"
                  className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {formError}
                </p>
              )}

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
                  {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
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
                  {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
                </div>
              </div>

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
                {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
              </div>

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
                      aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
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
                    <p className="text-sm text-destructive">{errors.password_confirmation.message}</p>
                  )}
                </div>
              </div>

              <Controller
                control={form.control}
                name="accept_whatsapp"
                render={({ field }) => (
                  <div className="space-y-1">
                    <div className="flex items-start gap-2">
                      <Checkbox
                        id="accept_whatsapp"
                        checked={field.value}
                        onCheckedChange={(v) => field.onChange(v === true)}
                        className="mt-0.5"
                      />
                      <Label htmlFor="accept_whatsapp" className="cursor-pointer text-sm font-normal leading-relaxed">
                        J'accepte de recevoir les messages importants (commandes, livraisons) sur WhatsApp
                        {currentRole !== "client" && " (obligatoire pour les vendeurs et livreurs)"}.
                      </Label>
                    </div>
                    {errors.accept_whatsapp && (
                      <p className="text-sm text-destructive">{errors.accept_whatsapp.message}</p>
                    )}
                  </div>
                )}
              />

              <Controller
                control={form.control}
                name="accept_terms"
                render={({ field }) => (
                  <div className="space-y-1">
                    <div className="flex items-start gap-2">
                      <Checkbox
                        id="accept_terms"
                        checked={field.value}
                        onCheckedChange={(v) => field.onChange(v === true)}
                        className="mt-0.5"
                      />
                      <Label htmlFor="accept_terms" className="cursor-pointer text-sm font-normal leading-relaxed">
                        J'accepte les{" "}
                        <Link href="/legal/cgu" className="text-primary hover:underline" target="_blank">
                          conditions générales d'utilisation
                        </Link>{" "}
                        et la{" "}
                        <Link href="/legal/confidentialite" className="text-primary hover:underline" target="_blank">
                          politique de confidentialité
                        </Link>
                        .
                      </Label>
                    </div>
                    {errors.accept_terms && <p className="text-sm text-destructive">{errors.accept_terms.message}</p>}
                  </div>
                )}
              />

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Inscription en cours…" : "S'inscrire"}
              </Button>
            </form>

            <div className="mt-4">
              <SocialLogin defaultRole={currentRole} onDone={(u) => router.replace(homeFor(u))} />
            </div>

            <div className="mt-6 text-center">
              <p className="text-sm text-muted-foreground">
                Vous avez déjà un compte ?{" "}
                <Link href="/connexion" className="font-medium text-primary hover:underline">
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

