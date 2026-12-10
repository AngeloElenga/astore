"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Search, X } from "lucide-react"
import { Input } from "@/components/ui/input"

export function CategoriesSearch() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [term, setTerm] = useState(searchParams.get("q") ?? "")

  // Debounce de 300ms pour éviter un appel par frappe
  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString())
      if (term.trim()) {
        params.set("q", term.trim())
      } else {
        params.delete("q")
      }
      router.replace(`/categories?${params.toString()}`, { scroll: false })
    }, 300)

    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term])

  const clear = () => {
    setTerm("")
    const params = new URLSearchParams(searchParams.toString())
    params.delete("q")
    router.replace(`/categories?${params.toString()}`, { scroll: false })
  }

  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        placeholder="Rechercher une catégorie..."
        className="pl-10 pr-10"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
      />
      {term && (
        <button
          onClick={clear}
          aria-label="Effacer la recherche"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}