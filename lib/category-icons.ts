import {
  Apple, Baby, BedDouble, Beef, Beer, Bike, BookOpen, Briefcase, Building2, CakeSlice, Camera, Candy, Car, Carrot, Coffee,
  CupSoda, Dumbbell, Egg, Fish, Flower2, Footprints, Fuel, Gamepad2, Gem, Gift, Glasses, GraduationCap, Hammer, Headphones,
  HeartPulse, Home, Lamp, Laptop, Leaf, Milk, Music, Package, Paintbrush, PawPrint, Pill, Plug, Printer, Refrigerator,
  Scissors, Shirt, ShoppingBag, ShoppingBasket, Smartphone, Sofa, Sparkles, SprayCan, Store, Sun, Truck, Tv, UtensilsCrossed,
  Watch, WashingMachine, Wheat, Wine, Wrench, type LucideIcon,
} from 'lucide-react'

/** Icônes proposées pour les catégories, rangées par thème (le nom est enregistré dans la base). */
export const CATEGORY_ICON_GROUPS: { title: string; icons: Record<string, LucideIcon> }[] = [
  { title: 'Alimentation', icons: { ShoppingBasket, Apple, Carrot, Beef, Fish, Egg, Milk, Wheat, CakeSlice, Candy, UtensilsCrossed } },
  { title: 'Boissons', icons: { Coffee, CupSoda, Beer, Wine } },
  { title: 'Électronique', icons: { Smartphone, Laptop, Tv, Headphones, Camera, Gamepad2, Plug, Printer } },
  { title: 'Mode et beauté', icons: { Shirt, Footprints, Watch, Gem, Glasses, ShoppingBag, Sparkles, SprayCan, Scissors } },
  { title: 'Maison', icons: { Home, Sofa, Lamp, BedDouble, WashingMachine, Refrigerator, Flower2, Leaf, Sun } },
  { title: 'Santé et enfants', icons: { Pill, HeartPulse, Baby, PawPrint } },
  { title: 'Bricolage et auto', icons: { Wrench, Hammer, Paintbrush, Car, Bike, Fuel } },
  { title: 'Autres', icons: { BookOpen, GraduationCap, Dumbbell, Music, Gift, Briefcase, Building2, Store, Truck, Package } },
]

export const CATEGORY_ICONS: Record<string, LucideIcon> = Object.assign({}, ...CATEGORY_ICON_GROUPS.map((g) => g.icons))

/** Une valeur qui n'est pas un nom d'icône connu et qui est courte : c'est un emoji (🍍, 👗…). */
export function isEmojiIcon(value: string | null | undefined): boolean {
  return Boolean(value) && !CATEGORY_ICONS[value!] && [...value!].length <= 4
}
