import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { laravelFetch } from "@/lib/server/laravel"

const DOCS: Record<string, { type: string; title: string }> = {
  cgu: { type: "terms", title: "Conditions générales d'utilisation" },
  confidentialite: { type: "privacy", title: "Politique de confidentialité" },
}

type Props = { params: Promise<{ doc: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const doc = DOCS[(await params).doc]
  return { title: doc ? `${doc.title} | AStore` : "AStore" }
}

export default async function LegalPage({ params }: Props) {
  const doc = DOCS[(await params).doc]
  if (!doc) notFound()

  const response = await laravelFetch(`/legal/${doc.type}`).catch(() => null)
  const data = response?.ok ? await response.json() as { version: number; content: string; html?: string; publishedAt: string } : null

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1">
        <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
          <h1 className="text-3xl font-bold">{doc.title}</h1>
          {data ? (
            <>
              <p className="mt-2 text-sm text-muted-foreground">
                Version {data.version}, publiée le {new Date(data.publishedAt).toLocaleDateString("fr-FR")}
              </p>
              {data.html
                // HTML nettoyé par le serveur (seules les balises de mise en forme sont gardées)
                ? <div className="rich-text mt-8 leading-relaxed text-foreground" dangerouslySetInnerHTML={{ __html: data.html }} />
                : <div className="mt-8 whitespace-pre-line leading-relaxed text-foreground">{data.content}</div>}
            </>
          ) : (
            <p className="mt-6 text-muted-foreground">Ce document sera bientôt disponible.</p>
          )}
        </article>
      </main>
      <Footer />
    </div>
  )
}