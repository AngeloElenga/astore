'use client'

import { useState } from 'react'
import { Minus, Plus, ShoppingCart } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCart } from '@/components/providers/cart-provider'
import type { Product } from '@/lib/api-types'
import { StockAlertButton } from './stock-alert-button'

export function AddToCart({ product }: { product: Product }) {
  const { add } = useCart()
  const [quantity, setQuantity] = useState(1)
  const max = Math.min(product.stock, 100)

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <span className="text-sm font-medium text-foreground">Quantité :</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setQuantity((q) => q - 1)} disabled={quantity <= 1} aria-label="Moins">
            <Minus className="h-4 w-4" />
          </Button>
          <span className="w-12 text-center font-medium">{quantity}</span>
          <Button variant="outline" size="icon" onClick={() => setQuantity((q) => q + 1)} disabled={quantity >= max} aria-label="Plus">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Button size="lg" className="w-full gap-2" disabled={product.stock <= 0} onClick={() => add(product, quantity)}>
        <ShoppingCart className="h-5 w-5" />
        {product.stock <= 0 ? 'Rupture de stock' : 'Ajouter au panier'}
        {product.stock <= 0 && <StockAlertButton productId={product.id} />}
      </Button>
    </div>
  )
}