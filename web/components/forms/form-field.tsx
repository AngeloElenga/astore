import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'

export function FormField(props: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={props.id}>{props.label}</Label>
      {props.children}
      {props.hint && !props.error && <p className="text-sm text-muted-foreground">{props.hint}</p>}
      {props.error && <p className="text-sm text-destructive">{props.error}</p>}
    </div>
  )
}