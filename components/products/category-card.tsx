import Link from "next/link"
import { Smartphone, Shirt, Home, UtensilsCrossed, Heart, Dumbbell, type LucideIcon } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import type { Category } from "@/lib/types"

const iconMap: Record<string, LucideIcon> = {
  Smartphone,
  Shirt,
  Home,
  UtensilsCrossed,
  Heart,
  Dumbbell,
}

interface CategoryCardProps {
  category: Category
}

export function CategoryCard({ category }: CategoryCardProps) {
  const Icon = category.icon ? iconMap[category.icon] || Smartphone : Smartphone

  return (
    <Link href={`/produits?categorie=${category.slug}`}>
      <Card className="group overflow-hidden transition-all hover:shadow-md hover:border-primary/50">
        <CardContent className="p-6 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            <Icon className="h-7 w-7" />
          </div>
          <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">
            {category.name}
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            {category.productCount} produits
          </p>
        </CardContent>
      </Card>
    </Link>
  )
}
