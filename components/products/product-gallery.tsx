'use client'

import { useState } from 'react'
import { Badge } from '@/components/ui/badge'

export function ProductGallery({ images, name, stock }: { images: string[]; name: string; stock: number }) {
  const [selected, setSelected] = useState(0)

  return (
    <div className="space-y-4">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
        {images[selected] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={images[selected]} alt={name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">Pas d'image</div>
        )}
        {stock > 0 && stock < 5 && (
          <Badge className="absolute left-4 top-4 bg-warning text-warning-foreground">Stock limité</Badge>
        )}
        {stock <= 0 && (
          <Badge className="absolute left-4 top-4 bg-destructive text-destructive-foreground">Rupture de stock</Badge>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {images.map((image, index) => (
            <button
              key={image}
              onClick={() => setSelected(index)}
              aria-label={`Image ${index + 1}`}
              className={`h-20 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition-colors ${
                selected === index ? 'border-primary' : 'border-transparent'
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}