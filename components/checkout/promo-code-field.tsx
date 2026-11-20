'use client'

import { useState } from 'react'
import { TicketPercent, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useFeature } from '@/components/providers/features-provider'

interface Props {
  applied: string | null          // code actuellement appliqué
  error: string | null            // message renvoyé par le devis
  onApply: (code: string | null) => void
}

export function PromoCodeField({ applied, error, onApply }: Props) {
  const enabled = useFeature('promo_codes')
  const [value, setValue] = useState(applied ?? '')

  if (!enabled) return null

  if (applied && !error) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">
        <span className="flex items-center gap-2"><TicketPercent className="h-4 w-4" />Code <strong className="font-mono">{applied}</strong> appliqué</span>
        <button type="button" onClick={() => { setValue(''); onApply(null) }} aria-label="Retirer le code"><X className="h-4 w-4" /></button>
      </div>
    )
  }

  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <Input placeholder="Code promo" className="font-mono uppercase" maxLength={20} value={value} onChange={(e) => setValue(e.target.value.toUpperCase())} />
        <Button type="button" variant="outline" className="bg-transparent" disabled={value.trim().length < 4} onClick={() => onApply(value.trim())}>Appliquer</Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  )
}