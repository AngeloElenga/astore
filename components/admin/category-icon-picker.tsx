'use client'

import { useState } from 'react'
import { X } from 'lucide-react'
import { CategoryIcon } from '@/components/categories/category-icon'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { CATEGORY_ICON_GROUPS, isEmojiIcon } from '@/lib/category-icons'
import { cn } from '@/lib/utils'

/** Choix de l'icône d'une catégorie : dans la liste, ou n'importe quel emoji. */
export function CategoryIconPicker({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const [emoji, setEmoji] = useState(isEmojiIcon(value) ? value! : '')

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label>Icône</Label>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary"><CategoryIcon icon={value} className="h-5 w-5" /></span>
          {value && (
            <button type="button" className="flex items-center gap-1 text-xs hover:text-foreground" onClick={() => { onChange(null); setEmoji('') }}>
              <X className="h-3 w-3" />Retirer
            </button>
          )}
        </div>
      </div>

      <div className="max-h-56 space-y-3 overflow-y-auto rounded-lg border p-3">
        {CATEGORY_ICON_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">{group.title}</p>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(group.icons).map(([name, Icon]) => (
                <button
                  key={name}
                  type="button"
                  title={name}
                  aria-label={name}
                  aria-pressed={value === name}
                  onClick={() => { onChange(name); setEmoji('') }}
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-md border transition-colors hover:bg-muted',
                    value === name ? 'border-primary bg-primary/10 text-primary' : 'border-transparent text-foreground',
                  )}
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">ou un emoji :</span>
        <Input
          value={emoji}
          maxLength={8}
          placeholder="🍍"
          className="h-9 w-20 text-center text-lg"
          onChange={(e) => {
            const v = e.target.value.trim()
            setEmoji(v)
            onChange(v ? v : null)
          }}
        />
      </div>
    </div>
  )
}
