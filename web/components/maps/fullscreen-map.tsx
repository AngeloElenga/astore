"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { Maximize2, X } from "lucide-react"
import { useMap } from "@vis.gl/react-google-maps"

/** Préserve le centre et le zoom après le redimensionnement du conteneur Google Maps. */
export function FullscreenMapResizeSync({ nonce }: { nonce: number }) {
  const map = useMap()
  const previousNonce = useRef(0)
  useEffect(() => {
    if (!map || nonce === 0 || previousNonce.current === nonce) return
    previousNonce.current = nonce
    const center = map.getCenter()
    google.maps.event.trigger(map, "resize")
    if (center) map.setCenter(center)
  }, [map, nonce])
  return null
}

interface FullscreenMapProps {
  children: ReactNode
  className?: string
  height: number | string
  label?: string
  headerContent?: ReactNode
  footerContent?: ReactNode
  onResize?: () => void
}

/** Carte intégrée et plein écran dans le même arbre pour conserver l'instance Google Maps. */
export function FullscreenMap({
  children,
  className = "",
  height,
  label = "Carte en plein écran",
  headerContent,
  footerContent,
  onResize,
}: FullscreenMapProps) {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const historyEntryRef = useRef<string | null>(null)

  function open() {
    restoreFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const token = `astore-map-${Date.now()}-${Math.random().toString(36).slice(2)}`
    historyEntryRef.current = token
    window.history.pushState({ ...window.history.state, __astoreFullscreenMap: token }, "")
    setIsFullscreen(true)
  }

  function close() {
    const token = historyEntryRef.current
    historyEntryRef.current = null
    setIsFullscreen(false)
    if (token && window.history.state?.__astoreFullscreenMap === token) window.history.back()
  }

  useEffect(() => {
    if (!isFullscreen) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const restoreFocus = () => requestAnimationFrame(() => restoreFocusRef.current?.focus())
    const handlePopState = () => {
      historyEntryRef.current = null
      setIsFullscreen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        close()
        return
      }
      if (event.key !== "Tab") return

      const focusable = rootRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
      )
      if (!focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener("popstate", handlePopState)
    window.addEventListener("keydown", handleKeyDown)
    requestAnimationFrame(() => toggleRef.current?.focus())

    return () => {
      window.removeEventListener("popstate", handlePopState)
      window.removeEventListener("keydown", handleKeyDown)
      document.body.style.overflow = previousOverflow
      restoreFocus()
    }
    // `close` only reads the stable refs and browser history.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFullscreen])

  useEffect(() => {
    if (!isFullscreen || !onResize) return
    let secondFrame = 0
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(onResize)
    })
    return () => {
      cancelAnimationFrame(firstFrame)
      if (secondFrame) cancelAnimationFrame(secondFrame)
    }
  }, [isFullscreen, onResize])

  return (
    <div
      ref={rootRef}
      role={isFullscreen ? "dialog" : undefined}
      aria-modal={isFullscreen ? true : undefined}
      aria-label={isFullscreen ? label : undefined}
      data-fullscreen={isFullscreen}
      className={isFullscreen
        ? "group fixed inset-0 z-[1000] flex flex-col overflow-hidden bg-background"
        : `group relative w-full overflow-hidden ${className}`}
      style={isFullscreen
        ? {
            height: "100dvh",
            paddingTop: "env(safe-area-inset-top)",
            paddingRight: "env(safe-area-inset-right)",
            paddingBottom: "env(safe-area-inset-bottom)",
            paddingLeft: "env(safe-area-inset-left)",
          }
        : { height }}
    >
      <div className={isFullscreen
        ? "relative z-30 flex shrink-0 items-start justify-between gap-3 border-b bg-background/95 px-3 py-2 backdrop-blur"
        : "absolute right-3 top-3 z-30"}>
        <div className={isFullscreen ? "min-w-0 flex-1" : "hidden"}>
          {isFullscreen && (
            <>
            <h2 className="truncate text-sm font-semibold">{label}</h2>
            {headerContent}
            </>
          )}
        </div>
        <button
          ref={toggleRef}
          type="button"
          onClick={isFullscreen ? close : open}
          aria-label={isFullscreen ? "Fermer la carte en plein écran" : "Plein écran"}
          aria-haspopup={isFullscreen ? undefined : "dialog"}
          aria-expanded={isFullscreen}
          title={isFullscreen ? "Fermer la carte en plein écran" : "Plein écran"}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border bg-background/95 text-foreground shadow hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {isFullscreen ? <X className="h-5 w-5" aria-hidden="true" /> : <Maximize2 className="h-5 w-5" aria-hidden="true" />}
          <span className="sr-only">{isFullscreen ? "Fermer la carte en plein écran" : "Plein écran"}</span>
        </button>
      </div>

      <div className={isFullscreen ? "relative min-h-0 w-full flex-1" : "relative w-full h-full"}>
        {children}
      </div>

      {isFullscreen && footerContent && (
        <div className="relative z-30 shrink-0 border-t bg-background/95 px-3 py-2 backdrop-blur">
          {footerContent}
        </div>
      )}
    </div>
  )
}
