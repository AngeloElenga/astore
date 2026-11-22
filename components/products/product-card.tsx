"use client"

import Image from "next/image"
import Link from "next/link"
import { ShoppingCart, Heart, Store } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import type { Product } from "@/lib/types"

interface ProductCardProps {
  product: Product
  onAddToCart?: (product: Product) => void
}

export function ProductCard({ product, onAddToCart }: ProductCardProps) {
  const price = new Intl.NumberFormat("fr-FR", {
    style: "decimal",
    minimumFractionDigits: 0,
  }).format(product.price) + " FCFA"

  const outOfStock = product.stock === 0
  const lowStock = product.stock > 0 && product.stock < 10

  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-all hover:shadow-md active:scale-[0.99]">
      <div className="relative aspect-square overflow-hidden bg-muted">
        <Image
          src={product.images[0] || "/placeholder.svg"}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover transition-transform group-hover:scale-105"
        />

        {(lowStock || outOfStock) && (
          <Badge
            className={`absolute left-2 top-2 text-xs ${
              outOfStock
                ? "bg-destructive text-destructive-foreground"
                : "bg-warning text-warning-foreground"
            }`}
          >
            {outOfStock ? "Rupture" : "Stock limité"}
          </Badge>
        )}

        <button
          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-background/80 text-foreground transition-opacity hover:bg-background sm:opacity-0 sm:group-hover:opacity-100"
          aria-label="Ajouter aux favoris"
        >
          <Heart className="h-4 w-4" />
        </button>
      </div>

      <CardContent className="flex flex-1 flex-col gap-1 p-3">
        {/* Nom : 2 lignes max, toujours la même hauteur */}
        <Link href={`/produits/${product.id}`}>
          <h3 translate="no" className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug transition-colors hover:text-primary">
            {product.name}
          </h3>
        </Link>

        {/* Vendeur : une seule ligne */}
        <Link
          href={`/vendeurs/${product.vendor.id}`}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <Store className="h-3 w-3 shrink-0" />
          <span className="truncate">{product.vendor.businessName}</span>
        </Link>

        {/* Prix + bouton collés en bas */}
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <p className="truncate text-base font-bold text-primary">{price}</p>
          {onAddToCart && (
            <Button
              size="sm"
              onClick={() => onAddToCart(product)}
              disabled={outOfStock}
              className="h-8 w-8 shrink-0 p-0 sm:w-auto sm:px-2"
              aria-label="Ajouter au panier"
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden sm:inline">Ajouter</span>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}