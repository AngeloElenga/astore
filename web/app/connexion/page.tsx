"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TwoFactorStep } from "@/components/auth/two-factor-step";
import { SocialLogin } from "@/components/auth/social-login";
import { Eye, EyeOff, Mail, ArrowLeft, Lock, UserCircle, Store, Bike } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { ApiError } from "@/lib/api";
import { homeFor, safeRedirect } from "@/lib/auth";
import { applyFieldErrors } from "@/lib/forms";
import { CodeLogin } from "@/components/auth/code-login";
import type { User } from "@/lib/api-types";
import { TwoFactorRequired } from "@/lib/auth";
import { BrandLogo } from "@/components/brand/brand-logo";

// --- Validation : seulement l'email et le mot de passe (les conditions s'acceptent à l'inscription) ---
const loginSchema = z.object({
  email: z.string().email("Adresse email invalide."),
  password: z.string().min(1, "Le mot de passe est obligatoire."),
});

type LoginValues = z.infer<typeof loginSchema>;

// --- Rôles (affichage uniquement : le compte est ouvert selon son vrai rôle) ---
const roleConfig = {
  client: {
    icon: UserCircle,
    color: "text-blue-600",
    bgColor: "bg-blue-100",
    description: "Achetez et suivez vos commandes",
  },
  vendeur: {
    icon: Store,
    color: "text-green-600",
    bgColor: "bg-green-100",
    description: "Gérez votre boutique et vos ventes",
  },
  livreur: {
    icon: Bike,
    color: "text-orange-600",
    bgColor: "bg-orange-100",
    description: "Effectuez des livraisons et gagnez",
  },
} as const;

type RoleKey = keyof typeof roleConfig;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<RoleKey>("client");
  const [formError, setFormError] = useState<string | null>(null);
  const [mode, setMode] = useState<"password" | "code">("code");
  const [challenge, setChallenge] = useState<string | null>(null)
  const { user, loading, refresh } = useAuth()

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  function finish(user: User) {
    const redirect = user.phoneVerified ? safeRedirect(searchParams.get("redirect")) : null
    router.replace(redirect ?? homeFor(user))
  }

   function goBack() {
      // Si l'utilisateur vient d'une page interne, on revient en arrière.
      // Sinon (accès direct, historique vide), on le renvoie vers son espace.
      if (typeof window !== "undefined" && window.history.length > 1) {
        router.back()
      } else if (user) {
        router.replace(homeFor(user))
      } else {
        router.replace("/connexion")
      }
    }

  async function onSubmit(values: LoginValues) {
    setFormError(null);

    try {
      const user = await login(values.email, values.password);

      // Priorité au paramètre ?redirect= (après vérification du numéro), sinon l'espace du rôle
      const redirect = user.phoneVerified ? safeRedirect(searchParams.get("redirect")) : null;

      finish(user);
    } catch (error) {
      if (error instanceof TwoFactorRequired) {
        setChallenge(error.challenge)
        return
      }
      // Mauvais identifiants : le message s'affiche sous le champ email
      if (applyFieldErrors(error, form.setError)) return;

      // Toute autre erreur (trop d'essais, compte désactivé, serveur arrêté…) : affichée dans le formulaire
      const message =
        error instanceof ApiError
          ? error.message
          : "Connexion impossible : le serveur ne répond pas. Réessayez.";

      setFormError(message);
      toast.error(message);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-background via-background to-primary/5">
      <main className="container mx-auto flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          {/* Bouton retour, aligné avec la carte */}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={goBack}
              className="mb-3 -ml-2 gap-1.5 text-muted-foreground hover:text-foreground"
            >
            <ArrowLeft className="h-4 w-4" />
              Retour
            </Button>

          <Card className="w-full max-w-md">
            <CardHeader className="text-center">
              <BrandLogo variant="horizontal" size={26} className="mx-auto mb-4" />
              <CardTitle className="text-2xl font-bold">Connexion</CardTitle>
              <p className="text-muted-foreground">Connectez-vous à votre compte AStore</p>
            </CardHeader>
            <CardContent>
              {challenge ? (
              <TwoFactorStep challenge={challenge} onDone={finish} onCancel={() => setChallenge(null)} />
            ) : (
              <>
                
                  {/* Onglets de rôle : décoratifs, ils n'influencent pas la connexion */}
                  <Tabs value={role} onValueChange={(v) => setRole(v as RoleKey)} className="mb-6">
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

                    {(["client", "vendeur", "livreur"] as const).map((r) => {
                      const Icon = roleConfig[r].icon;
                      return (
                        <TabsContent key={r} value={r} className="mt-4">
                          <div className={`flex items-center gap-3 rounded-lg p-3 ${roleConfig[r].bgColor}`}>
                            <div
                              className={`flex h-10 w-10 items-center justify-center rounded-lg bg-white ${roleConfig[r].color}`}
                            >
                              <Icon className="h-5 w-5" />
                            </div>
                            <div>
                              <p className={`font-medium capitalize ${roleConfig[r].color}`}>Espace {r}</p>
                              <p className="text-sm text-muted-foreground">{roleConfig[r].description}</p>
                            </div>
                          </div>
                        </TabsContent>
                      );
                    })}
                  </Tabs>

                  <div className="mb-4 grid grid-cols-2 gap-2">
                    <Button type="button" variant={mode === "code" ? "default" : "outline"} className={mode === "code" ? "" : "bg-transparent"} onClick={() => setMode("code")}>
                      Code WhatsApp
                    </Button>
                    <Button type="button" variant={mode === "password" ? "default" : "outline"} className={mode === "password" ? "" : "bg-transparent"} onClick={() => setMode("password")}>
                      Mot de passe
                    </Button>
                  </div>

                  {mode === "code" ? (
                    <CodeLogin onDone={finish} />
                  ) : (
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
                      {/* Erreur du serveur */}
                      {formError && (
                        <p
                          role="alert"
                          className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive"
                        >
                          {formError}
                        </p>
                      )}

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
                        {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
                      </div>

                      {/* Mot de passe */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="password">Mot de passe</Label>
                          <Link href="/mot-de-passe-oublie" className="text-sm text-primary hover:underline">
                            Mot de passe oublié ?
                          </Link>
                        </div>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            placeholder="Votre mot de passe"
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

                      <Button type="submit" className="w-full" disabled={isSubmitting}>
                        {isSubmitting ? "Connexion en cours…" : "Se connecter"}
                      </Button>
                    </form>
                  )}

                  <div className="mt-4"><SocialLogin onDone={finish} /></div>
                  <div className="mt-6 text-center">
                    <p className="text-sm text-muted-foreground">
                      Vous n'avez pas de compte ?{" "}
                      <Link href={`/inscription?role=${role}`} className="font-medium text-primary hover:underline">
                        Inscrivez-vous
                      </Link>
                    </p>
                  </div>

                  {/* Accès administration : redirige vers la connexion si besoin, puis vers /admin */}
                  <div className="mt-4 border-t pt-4 text-center">
                    <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
                      Accès Administration
                    </Link>
                  </div>
              </>
            )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense fallback={null}>
      <LoginForm />
    </React.Suspense>
  );
}
