'use client'

import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useDataSaver } from '@/components/providers/data-saver-provider'

/** Images de couverture qui défilent toutes les 5 secondes (pause au survol). */
export function BannerCarousel({ images, alt }: { images: string[]; alt: string }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const { saving } = useDataSaver()
  if (saving) images = images.slice(0, 1)   // économie de données : une seule bannière, pas de défilement

  useEffect(() => {
    if (images.length < 2 || paused) return
    const timer = setInterval(() => setIndex((i) => (i + 1) % images.length), 5000)
    return () => clearInterval(timer)
  }, [images.length, paused])

  if (images.length === 0) {
    return <div className="aspect-[8/3] w-full bg-gradient-to-br from-primary/25 via-primary/10 to-background sm:aspect-[16/4]" />
  }

  const go = (d: number) => setIndex((i) => (i + d + images.length) % images.length)

  return (
    <div className="group relative aspect-[8/3] w-full overflow-hidden bg-muted sm:aspect-[16/4]"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {images.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={src} src={src} alt={i === 0 ? alt : ''} loading={i === 0 ? 'eager' : 'lazy'}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${i === index ? 'opacity-100' : 'opacity-0'}`} />
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
      {images.length > 1 && (
        <>
          <button type="button" onClick={() => go(-1)} aria-label="Image précédente"
            className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-background/80 p-2 opacity-0 shadow transition group-hover:opacity-100">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => go(1)} aria-label="Image suivante"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-background/80 p-2 opacity-0 shadow transition group-hover:opacity-100">
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="absolute bottom-3 right-4 flex gap-1.5">
            {images.map((src, i) => (
              <button key={src} type="button" onClick={() => setIndex(i)} aria-label={`Image ${i + 1}`}
                className={`h-2 rounded-full transition-all ${i === index ? 'w-6 bg-white' : 'w-2 bg-white/60'}`} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
