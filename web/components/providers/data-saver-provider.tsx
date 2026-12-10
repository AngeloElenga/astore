'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { readSaverChoice, resolveSaver, writeSaverChoice, type SaverChoice } from '@/lib/data-saver'

interface SaverValue { choice: SaverChoice; saving: boolean; setChoice: (c: SaverChoice) => void }

const SaverContext = createContext<SaverValue>({ choice: 'auto', saving: false, setChoice: () => {} })

export function DataSaverProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<SaverChoice>('auto')
  const [saving, setSaving] = useState(false)

  useEffect(() => { setChoiceState(readSaverChoice()) }, [])

  useEffect(() => {
    const apply = () => {
      const on = resolveSaver(choice)
      setSaving(on)
      if (on) document.documentElement.dataset.saver = 'on'
      else delete document.documentElement.dataset.saver
    }
    apply()
    const c = (navigator as Navigator & { connection?: EventTarget }).connection
    c?.addEventListener?.('change', apply)
    return () => c?.removeEventListener?.('change', apply)
  }, [choice])

  const setChoice = useCallback((c: SaverChoice) => {
    writeSaverChoice(c)
    setChoiceState(c)
  }, [])

  return <SaverContext.Provider value={{ choice, saving, setChoice }}>{children}</SaverContext.Provider>
}

export const useDataSaver = () => useContext(SaverContext)
