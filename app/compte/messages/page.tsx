"use client"

import { Suspense } from "react"
import { Header } from "@/components/layout/header"
import { ChatCenter } from "@/components/chat/chat-center"
import { useAuth } from "@/components/providers/auth-provider"

export default function ClientMessagesPage() {
  const { user } = useAuth()

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <h1 className="mb-4 text-2xl font-bold text-foreground">Mes messages</h1>
          <Suspense>
            <ChatCenter
              allowDirect={Boolean(user?.staffOf)}
              emptyHint="Aucune discussion. Sur une fiche produit ou une boutique, touchez « Écrire à la boutique »."
            />
          </Suspense>
        </div>
      </main>
    </div>
  )
}
