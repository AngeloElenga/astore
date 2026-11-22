"use client"

import { useEffect, useState } from "react"
import { Apple, BellRing, CheckCircle2, Download, Gauge, Laptop, Smartphone, WifiOff } from "lucide-react"
import { Features, PageHero, PublicPage, Section } from "@/components/public/blocks"
import { IosInstallSteps } from "@/components/pwa/install-instructions"
import { Button } from "@/components/ui/button"
import { canPromptInstall, isIos, isStandalone, onInstallAvailabilityChange, promptInstall } from "@/lib/pwa"

const APK_URL = process.env.NEXT_PUBLIC_ANDROID_APK_URL || ""
const PLAY_URL = process.env.NEXT_PUBLIC_PLAY_STORE_URL || ""

export default function AppPage() {
  const [ready, setReady] = useState(false)
  const [installed, setInstalled] = useState(false)
  const [ios, setIos] = useState(false)

  useEffect(() => {
    setIos(isIos())
    setInstalled(isStandalone())
    const update = () => setReady(canPromptInstall())
    update()
    return onInstallAvailabilityChange(update)
  }, [])

  async function install() {
    if (await promptInstall()) setInstalled(true)
  }

  return (
    <PublicPage>
      <PageHero
        eyebrow="Application"
        title="AStore sur votre téléphone"
        intro="Installez AStore en quelques secondes, sans passer par un magasin d'applications : une icône sur votre écran d'accueil, l'application en plein écran, et les alertes de vos commandes. Elle se met à jour toute seule."
        aside={
          <div className="rounded-2xl border bg-card p-6 shadow-sm">
            {installed ? (
              <p className="flex items-center gap-2 font-medium text-success"><CheckCircle2 className="h-5 w-5" />L&apos;application est installée sur cet appareil.</p>
            ) : ios ? (
              <>
                <p className="mb-4 flex items-center gap-2 font-semibold text-foreground"><Apple className="h-5 w-5" />Sur iPhone et iPad (Safari)</p>
                <IosInstallSteps />
              </>
            ) : (
              <div className="space-y-3">
                <Button size="lg" className="w-full gap-2" onClick={install} disabled={!ready}>
                  <Download className="h-5 w-5" />{ready ? "Installer l'application" : "Installation non proposée ici"}
                </Button>
                {!ready && (
                  <p className="text-sm text-muted-foreground">
                    Ouvrez ce site dans <strong>Chrome</strong> (Android) ou <strong>Chrome / Edge</strong> (ordinateur), puis touchez le menu ⋮ → <strong>Installer l&apos;application</strong> ou <strong>Ajouter à l&apos;écran d&apos;accueil</strong>.
                  </p>
                )}
                {(PLAY_URL || APK_URL) && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {PLAY_URL && <Button variant="outline" className="bg-transparent" asChild><a href={PLAY_URL} target="_blank" rel="noopener noreferrer">Google Play</a></Button>}
                    {APK_URL && <Button variant="outline" className="bg-transparent" asChild><a href={APK_URL}>Télécharger l&apos;APK</a></Button>}
                  </div>
                )}
              </div>
            )}
          </div>
        }
      />

      <Section title="Ce que l'application change" muted>
        <Features columns={4} items={[
          { icon: Smartphone, title: "Une vraie icône", text: "AStore s'ouvre depuis votre écran d'accueil, en plein écran, sans barre d'adresse." },
          { icon: BellRing, title: "Les alertes", text: "Chaque étape de vos commandes, avec un son, même quand l'application est en arrière-plan." },
          { icon: Gauge, title: "Plus rapide", text: "Les fichiers de l'application restent sur le téléphone : moins de données consommées." },
          { icon: WifiOff, title: "Coupure réseau", text: "Sans connexion, vous retrouvez les dernières pages vues, et tout reprend au retour du réseau." },
        ]} />
      </Section>

      <Section title="Sur chaque appareil">
        <Features columns={3} items={[
          { icon: Smartphone, title: "Android", text: "Dans Chrome, touchez « Installer » quand AStore vous le propose, ou menu ⋮ → « Installer l'application »." },
          { icon: Apple, title: "iPhone et iPad", text: "Dans Safari : Partager → « Sur l'écran d'accueil » → Ajouter." },
          { icon: Laptop, title: "Ordinateur", text: "Dans Chrome ou Edge, cliquez sur l'icône d'installation à droite de la barre d'adresse." },
        ]} />
      </Section>
    </PublicPage>
  )
}
