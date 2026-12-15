'use client'

import { useEffect } from 'react'
import Image from 'next/image'
import { reportClientError } from '@/lib/report-error'

/** Dernier filet : même la mise en page a planté (aucun style du site n'est garanti ici). */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { reportClientError(error, 'global') }, [error])

  return (
    <html lang="fr">
      <body style={{ fontFamily: 'system-ui, sans-serif', display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', margin: 0, background: '#fafafa', color: '#111' }}>
        <div style={{ textAlign: 'center', padding: 24, maxWidth: 420 }}>
          <Image src="/logo-horizontal.svg" alt="AStore" width={170} height={74} unoptimized style={{ margin: '0 auto 24px' }} />
          <h1 style={{ fontSize: 22, marginBottom: 8 }}>AStore est momentanément indisponible</h1>
          <p style={{ color: '#555', marginBottom: 20 }}>Notre équipe a été prévenue. Réessayez dans un instant.</p>
          {error.digest && <p style={{ color: '#888', fontSize: 12 }}>Référence : {error.digest}</p>}
          <button onClick={reset} style={{ background: '#dc2626', color: '#fff', border: 0, borderRadius: 8, padding: '10px 18px', fontSize: 15, cursor: 'pointer' }}>
            Réessayer
          </button>
        </div>
      </body>
    </html>
  )
}
