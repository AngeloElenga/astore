"use client"

import { useRouter, useSearchParams } from "next/navigation"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Button } from "@/components/ui/button"
import { RotateCcw } from "lucide-react"

export function CategoriesFilters() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const sort = searchParams.get("sort") ?? "name-asc"
  const min = Number(searchParams.get("min") ?? "0")
  const max = Number(searchParams.get("max") ?? "100000")

  const updateParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString())
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === "") params.delete(key)
      else params.set(key, value)
    })
    router.replace(`/categories?${params.toString()}`, { scroll: false })
  }

  const handleSort = (value: string) => {
    updateParams({ sort: value })
  }

  const handleRange = (values: number[]) => {
    updateParams({
      min: values[0].toString(),
      max: values[1].toString(),
    })
  }

  const reset = () => {
    router.replace("/categories", { scroll: false })
  }

  const hasFilters =
    sort !== "name-asc" || min !== 0 || max !== 100000

  return (
    <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
      {/* Tri */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground whitespace-nowrap">
          Trier par :
        </span>
        <Select value={sort} onValueChange={handleSort}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="name-asc">Nom (A → Z)</SelectItem>
            <SelectItem value="name-desc">Nom (Z → A)</SelectItem>
            <SelectItem value="count-desc">Plus de produits</SelectItem>
            <SelectItem value="count-asc">Moins de produits</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Plage de produits */}
      <div className="flex items-center gap-3 flex-1 min-w-[240px] max-w-md">
        <span className="text-sm text-muted-foreground whitespace-nowrap">
          Produits :
        </span>
        <Slider
          value={[min, max]}
          onValueChange={handleRange}
          min={0}
          max={100000}
          step={100}
          className="flex-1"
        />
        <span className="text-sm text-muted-foreground whitespace-nowrap tabular-nums">
          {min} – {max}
        </span>
      </div>

      {/* Reset */}
      {hasFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={reset}
          className="gap-2 text-muted-foreground"
        >
          <RotateCcw className="h-4 w-4" />
          Réinitialiser
        </Button>
      )}
    </div>
  )
}