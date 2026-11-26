"use client"

import { liveInterval } from "@/lib/data-saver"
import { use, useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { CheckCircle2, Clock, Loader2, Smartphone, Users, XCircle } from "lucide-react"
import { toast } from "sonner"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useCart } from "@/components/providers/cart-provider"
import { api, ApiError } from "@/lib/api"
import type { Checkout, MobileOperator } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"
import { useOperators } from "@/hooks/use-operators"

export default function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const operators = useOperators()
  const { id } = use(params)
  const { clear } = useCart()

  const [checkout, setCheckout] = useState<Checkout | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [operator, setOperator] = useState<MobileOperator>("mpesa")
  const [phone, setPhone] = useState("")
  const [retrying, setRetrying] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(async () => {
    try {
      setCheckout(await api.get<Checkout>(`/checkouts/${id}`))
    } catch (error) {
      if (error instanceof ApiError && (error.status === 404 || error.status === 403)) setNotFound(true)
    }
  }, [id])

  const done = checkout?.status === "paid" || checkout?.status === "cash_due"
  const groupCode = checkout?.orders?.find((o) => o.groupBuyCode)?.groupBuyCode ?? null
  const waiting = checkout?.status === "pending_payment" && checkout.payment?.status === "pending"

  // Vérification toutes les 3 secondes tant que le paiement est en attente
  useEffect(() => {
    load()
    if (checkout && !waiting && checkout.status !== "pending_payment") return

    const timer = setInterval(load, liveInterval(3000))
    return () => clearInterval(timer)
  }, [load, waiting, checkout?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  // Compte à rebours
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  // Le panier n'est vidé qu'une fois la commande réellement validée (pas pour un achat groupé, commandé à part)
  useEffect(() => {
    if (done && !new URLSearchParams(window.location.search).has("groupe")) clear()
  }, [done, clear])

  async function retry() {
    setRetrying(true)
    try {
      setCheckout(await api.post<Checkout>(`/checkouts/${id}/payments`, { operator, phone }))
    } catch (error) {
      toast.error(error instanceof ApiError ? (Object.values(error.errors).flat()[0] ?? error.message) : "Réessayez.")
    } finally {
      setRetrying(false)
    }
  }

    // Développement uniquement : simule la réponse de l'opérateur
  async function simulate(outcome: "succeeded" | "failed") {
    if (!checkout?.payment) return

    try {
      await api.post(`/dev/payments/${checkout.payment.id}/simulate`, { outcome })
      await load()
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Simulation impossible.")
    }
  }

  const secondsLeft = checkout?.expiresAt ? Math.max(0, Math.floor((new Date(checkout.expiresAt).getTime() - now) / 1000)) : 0
  const countdown = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md">
          <CardContent className="space-y-6 p-8 text-center">
            {notFound && (
              <>
                <XCircle className="mx-auto h-14 w-14 text-destructive" />
                <h1 className="text-xl font-bold">Commande introuvable</h1>
                <Link href="/panier"><Button>Retour au panier</Button></Link>
              </>
            )}

            {!notFound && !checkout && <Loader2 className="mx-auto h-10 w-10 animate-spin text-muted-foreground" />}

            {checkout && done && (
              <>
                <CheckCircle2 className="mx-auto h-14 w-14 text-green-600" />
                <h1 className="text-2xl font-bold">
                  {checkout.status === "paid" ? "Paiement reçu, merci !" : "Commande confirmée !"}
                </h1>
                <p className="text-muted-foreground">
                  {groupCode
                    ? "Votre place dans l'achat groupé est réservée. La commande part chez le vendeur dès que le groupe est complet ; sinon, vous êtes remboursé."
                    : checkout.status === "paid"
                    ? "Le vendeur prépare votre commande. Vous serez prévenu à chaque étape."
                    : `Préparez ${formatMoney(checkout.total, checkout.paymentCurrency)} pour le livreur.`}
                </p>
                <div className="space-y-1 text-sm">
                  {checkout.orders?.map((order) => (
                    <p key={order.id}>
                      <Link href={`/suivi/${order.id}`} className="font-medium text-primary hover:underline">
                        {order.orderNumber}
                      </Link>{" "}
                      · {order.vendor?.name}
                    </p>
                  ))}
                </div>
                <div className="flex flex-col gap-2">
                  {groupCode && (
                    <Link href={`/groupe/${groupCode}`}><Button className="w-full"><Users className="mr-2 h-4 w-4" /> Partager le lien du groupe</Button></Link>
                  )}
                  <Link href="/compte/commandes"><Button className="w-full" variant={groupCode ? "outline" : "default"}>Suivre mes commandes</Button></Link>
                  <Link href="/produits"><Button variant="ghost" className="w-full">Continuer mes achats</Button></Link>
                </div>
              </>
            )}

            {checkout && waiting && (
              <>
                <Smartphone className="mx-auto h-14 w-14 animate-pulse text-primary" />
                <h1 className="text-xl font-bold">Validez le paiement sur votre téléphone</h1>
                <p className="text-muted-foreground">
                  Une demande de <strong>{formatMoney(checkout.total, checkout.paymentCurrency)}</strong> a été envoyée.
                  Entrez votre code secret mobile money pour confirmer.
                </p>
                <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" /> Temps restant : {countdown}
                </p>
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                {process.env.NODE_ENV === "development" && (
                  <div className="space-y-2 rounded-md border border-dashed p-3">
                    <p className="text-xs text-muted-foreground">Test (visible seulement en développement)</p>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="flex-1 bg-transparent" onClick={() => simulate("succeeded")}>
                        Simuler un succès
                      </Button>
                      <Button size="sm" variant="outline" className="flex-1 bg-transparent" onClick={() => simulate("failed")}>
                        Simuler un échec
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}

            {checkout && checkout.status === "pending_payment" && checkout.payment?.status !== "pending" && (
              <>
                <XCircle className="mx-auto h-14 w-14 text-destructive" />
                <h1 className="text-xl font-bold">Le paiement n'a pas abouti</h1>
                <p className="text-muted-foreground">
                  Vérifiez votre solde ou essayez un autre numéro. Il vous reste {countdown} avant l'annulation de la commande.
                </p>
                <div className="space-y-3 text-left">
                  <div className="grid grid-cols-2 gap-2">
                    {operators.map((op) => (
                      <button
                        key={op.value}
                        type="button"
                        onClick={() => setOperator(op.value)}
                        className={`rounded-md border p-2 text-xs ${operator === op.value ? "border-primary bg-primary/5 text-primary" : "hover:bg-muted"}`}
                      >
                        {op.label}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="retry-phone">Numéro</Label>
                    <Input id="retry-phone" type="tel" inputMode="tel" placeholder="+243..." value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                  <Button className="w-full" onClick={retry} disabled={retrying || !phone.trim()}>
                    {retrying ? "Envoi…" : "Réessayer le paiement"}
                  </Button>
                </div>
              </>
            )}

            {checkout && checkout.status === "expired" && (
              <>
                <XCircle className="mx-auto h-14 w-14 text-destructive" />
                <h1 className="text-xl font-bold">Délai de paiement dépassé</h1>
                <p className="text-muted-foreground">La commande a été annulée. Votre panier est toujours là.</p>
                <Link href="/panier"><Button className="w-full">Retour au panier</Button></Link>
              </>
            )}
          </CardContent>
        </Card>
      </main>

      <Footer />
    </div>
  )
}