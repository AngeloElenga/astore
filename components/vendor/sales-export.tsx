'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { fileUrl } from '@/lib/api'

const iso = (date: Date) => date.toISOString().slice(0, 10)

export function SalesExport() {
  const today = new Date()
  const [from, setFrom] = useState(iso(new Date(today.getFullYear(), today.getMonth(), 1)))   // début du mois
  const [to, setTo] = useState(iso(today))

  const valid = from && to && from <= to

  return (
    <Card>
      <CardHeader><CardTitle>Rapport de ventes</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="report-from">Du</Label>
            <Input id="report-from" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="report-to">Au</Label>
            <Input id="report-to" type="date" value={to} min={from} max={iso(today)} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <Button className="w-full gap-2" disabled={!valid} asChild={!!valid}>
          {valid
            ? <a href={fileUrl(`/vendor/reports/sales?from=${from}&to=${to}`)} download><Download className="h-4 w-4" />Télécharger (Excel)</a>
            : <span><Download className="h-4 w-4" />Télécharger (Excel)</span>}
        </Button>
        <p className="text-xs text-muted-foreground">Vous recevez aussi un résumé chaque lundi par email, si votre adresse est vérifiée.</p>
      </CardContent>
    </Card>
  )
}