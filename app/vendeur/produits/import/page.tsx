"use client"

import { PlanGate } from "@/components/subscription/plan-gate"
import { useState } from "react"
import Link from "next/link"
import { AlertTriangle, CheckCircle2, ChevronLeft, Download, FileSpreadsheet, Loader2, Upload, XCircle } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { api, ApiError, fileUrl } from "@/lib/api"

interface Row { line: number; action: "create" | "update" | "error"; name: string | null; errors: string[]; warnings: string[] }
interface Report { rows: Row[]; created: number; updated: number; invalid: number; applied: boolean }

const ACTION = {
  create: { label: "Nouveau", icon: CheckCircle2, className: "text-green-600" },
  update: { label: "Mise à jour", icon: CheckCircle2, className: "text-blue-600" },
  error: { label: "Erreur", icon: XCircle, className: "text-destructive" },
}

/** Ajouter ou modifier beaucoup de produits d'un coup avec Excel. */
export default function ProductImportPage() {
  const [file, setFile] = useState<File | null>(null)
  const [report, setReport] = useState<Report | null>(null)
  const [busy, setBusy] = useState(false)

  async function send(confirm: boolean) {
    if (!file) return
    setBusy(true)
    try {
      const form = new FormData()
      form.append("file", file)
      if (confirm) form.append("confirm", "1")
      const r = await api.post<Report>("/vendor/products/import", form)
      setReport(r)
      if (confirm) {
        toast.success(`${r.created} produit(s) ajouté(s), ${r.updated} mis à jour.`)
        setFile(null)
      }
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : "Import impossible.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <DashboardShell role="vendeur" title="Produits avec Excel" description="Ajoutez ou modifiez beaucoup de produits d’un coup">
      <PlanGate feature="product_import">
      <Link href="/vendeur/produits" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" />Mes produits
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle className="text-base">Comment faire</CardTitle></CardHeader>
          <CardContent className="space-y-4 text-sm">
            <ol className="list-decimal space-y-2 pl-4 text-muted-foreground">
              <li><strong className="text-foreground">Nouveaux produits :</strong> téléchargez le modèle et remplissez une ligne par produit (laissez « ID AStore » vide).</li>
              <li><strong className="text-foreground">Changer prix ou stock :</strong> téléchargez vos produits, modifiez les cases utiles, gardez la colonne « ID AStore ».</li>
              <li>Envoyez le fichier : vous voyez d’abord le résultat, rien n’est enregistré avant votre validation.</li>
              <li>Les nouveaux produits arrivent en <strong className="text-foreground">brouillon</strong> (sauf « Actif : oui ») : ajoutez les photos puis activez-les.</li>
            </ol>
            <div className="flex flex-col gap-2">
              <Button variant="outline" className="gap-2 bg-transparent" asChild>
                <a href={fileUrl("/vendor/products/import/template")} download><Download className="h-4 w-4" />Modèle vide (.xlsx)</a>
              </Button>
              <Button variant="outline" className="gap-2 bg-transparent" asChild>
                <a href={fileUrl("/vendor/products/export")} download><FileSpreadsheet className="h-4 w-4" />Mes produits (.xlsx)</a>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">500 produits au maximum par fichier. Les variantes (tailles, couleurs) et photos se gèrent sur la fiche du produit.</p>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardContent className="space-y-4 p-6">
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed p-8 text-center hover:bg-muted/50">
                <Upload className="h-8 w-8 text-muted-foreground" />
                <span className="text-sm font-medium">{file ? file.name : "Choisir le fichier Excel ou CSV"}</span>
                <span className="text-xs text-muted-foreground">.xlsx, .xls ou .csv — 4 Mo au maximum</span>
                <input type="file" accept=".xlsx,.xls,.csv" className="hidden"
                  onChange={(e) => { setFile(e.target.files?.[0] ?? null); setReport(null); e.target.value = "" }} />
              </label>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" className="bg-transparent" disabled={!file || busy} onClick={() => send(false)}>
                  {busy && !report ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Vérifier le fichier
                </Button>
                <Button disabled={!file || busy || !report || report.applied || report.created + report.updated === 0} onClick={() => send(true)}>
                  {busy && report ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Enregistrer {report && !report.applied ? `${report.created + report.updated} produit(s)` : ""}
                </Button>
              </div>
            </CardContent>
          </Card>

          {report && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{report.applied ? "Import terminé" : "Résultat de la vérification"}</CardTitle>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-green-100 px-2 py-1 text-green-800">{report.created} nouveau(x)</span>
                  <span className="rounded-full bg-blue-100 px-2 py-1 text-blue-800">{report.updated} mise(s) à jour</span>
                  <span className="rounded-full bg-red-100 px-2 py-1 text-red-800">{report.invalid} ligne(s) en erreur{report.invalid ? " (ignorées)" : ""}</span>
                </div>
              </CardHeader>
              <CardContent className="max-h-[480px] space-y-2 overflow-y-auto">
                {report.rows.map((r) => {
                  const a = ACTION[r.action]
                  return (
                    <div key={r.line} className="flex items-start gap-3 rounded-md border p-2 text-sm">
                      <a.icon className={`mt-0.5 h-4 w-4 shrink-0 ${a.className}`} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate"><span className="text-muted-foreground">Ligne {r.line} · {a.label} · </span>{r.name ?? "—"}</p>
                        {r.errors.map((e) => <p key={e} className="text-xs text-destructive">{e}</p>)}
                        {r.warnings.map((w) => <p key={w} className="flex items-center gap-1 text-xs text-amber-600"><AlertTriangle className="h-3 w-3" />{w}</p>)}
                      </div>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </PlanGate>
    </DashboardShell>
  )
}
