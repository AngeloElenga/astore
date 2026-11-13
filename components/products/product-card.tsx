"use client"

import Image from "next/image"
import Link from "next/link"
import { ShoppingCart, Heart, Store, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import type { Product } from "@/lib/types"

interface ProductCardProps {
  product: Product
  onAddToCart?: (product: Product) => void
}

export function ProductCard({ product, onAddToCart }: ProductCardProps) {
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("fr-FR", {
      style: "decimal",
      minimumFractionDigits: 0,
    }).format(price) + " FCFA"
  }

  return (
    <Card className="group overflow-hidden transition-all hover:shadow-lg">
      <div className="relative aspect-square overflow-hidden bg-muted">
        <Image
          src={product.images[0] || "/placeholder.svg"}
          alt={product.name}
          fill
          className="object-cover transition-transform group-hover:scale-105"
        />
        {product.stock < 10 && product.stock > 0 && (
          <Badge className="absolute top-2 left-2 bg-warning text-warning-foreground">
            Stock limite
          </Badge>
        )}
        {product.stock === 0 && (
          <Badge className="absolute top-2 left-2 bg-destructive text-destructive-foreground">
            Rupture de stock
          </Badge>
        )}
        <button
          className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-background/80 text-foreground opacity-0 transition-opacity hover:bg-background group-hover:opacity-100"
          aria-label="Ajouter aux favoris"
        >
          <Heart className="h-4 w-4" />
        </button>
      </div>
      <CardContent className="p-4">
        <div className="mb-2">
          <Badge variant="secondary" className="text-xs">
            {product.category.name}
          </Badge>
        </div>
        <Link href={`/produits/${product.id}`}>
          <h3 className="font-semibold text-foreground line-clamp-2 hover:text-primary transition-colors">
            {product.name}
          </h3>
        </Link>
        <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
          {product.description}
        </p>
        
        {/* Vendor Info */}
        <Link 
          href={`/vendeurs/${product.vendor.id}`}
          className="mt-3 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <Store className="h-3.5 w-3.5" />
          <span className="truncate">{product.vendor.businessName}</span>
        </Link>
        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
          <MapPin className="h-3 w-3" />
          <span>{product.vendor.businessAddress.city}</span>
        </div>

        {/* Price and Actions */}
        <div className="mt-4 flex items-center justify-between gap-2">
          <div>
            <p className="text-lg font-bold text-primary">
              {formatPrice(product.price)}
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => onAddToCart?.(product)}
            disabled={product.stock === 0}
            className="gap-1"
          >
            <ShoppingCart className="h-4 w-4" />
            <span className="sr-only sm:not-sr-only">Ajouter</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
