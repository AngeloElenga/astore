import Link from "next/link"
import { CategoryIcon } from "@/components/categories/category-icon"
import { Card, CardContent } from "@/components/ui/card"
import type { Category } from "@/lib/types"

interface CategoryCardProps {
  category: Category
}

export function CategoryCard({ category }: CategoryCardProps) {
  return (
    <Link href={`/produits?categorie=${category.slug}`} className="block h-full">
      <Card className="group flex h-full flex-col overflow-hidden transition-all hover:shadow-md hover:border-primary/50 active:scale-[0.98]">
        <CardContent className="flex flex-1 flex-col items-center p-6 text-center">
          <div className="mb-4 flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            <CategoryIcon icon={category.icon} className="h-7 w-7" />
          </div>

          {/* Hauteur fixe = toutes les cartes alignées, quel que soit le texte */}
          <h3 className="line-clamp-2 min-h-[2.75rem] font-semibold text-foreground transition-colors group-hover:text-primary">
            {category.name}
          </h3>

          <p className="mt-1 text-sm text-muted-foreground">
            {category.productCount} produits
          </p>
        </CardContent>
      </Card>
    </Link>
  )
}