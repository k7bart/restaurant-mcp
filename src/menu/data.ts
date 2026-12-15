import type { Category, Dish } from "@k7bart/restaurant-shared-types";

export type MenuCategory = Category["name"];

export const MENU_CATEGORIES = [
  "breakfast",
  "desserts",
  "beverages",
] as const satisfies readonly MenuCategory[];

export const MENU: Dish[] = [
  {
    id: "croque-madame",
    name: "Croque Madame",
    category: "breakfast",
    description:
      "French sandwich with ham, gruyère, béchamel, and a fried egg on top.",
    price: 29,
    isVegan: false,
    isDishOfTheDay: true,
  },
  {
    id: "crepes-suzette",
    name: "Crêpes Suzette",
    category: "breakfast",
    description:
      "Thin crêpes with caramelized sugar-butter-orange sauce and whipped cream.",
    price: 24,
    isVegan: false,
  },
  {
    id: "banana-pancakes",
    name: "Banana Pancakes",
    category: "breakfast",
    description: "Fluffy vegan banana pancakes with maple syrup.",
    price: 12,
    isVegan: true,
  },
  {
    id: "raspberry-coconut-tart",
    name: "Raspberry-Coconut Tart",
    category: "desserts",
    description: "Buttery tart shell with raspberry and coconut filling.",
    price: 29,
    isVegan: false,
  },
  {
    id: "espresso",
    name: "Espresso",
    category: "beverages",
    description: "A short, concentrated shot of coffee.",
    price: 2,
    isVegan: true,
  },
  {
    id: "cappuccino",
    name: "Cappuccino",
    category: "beverages",
    description: "Espresso with steamed milk and a layer of foam.",
    price: 3,
    isVegan: false,
  },
  {
    id: "lavender-latte",
    name: "Lavender Latte",
    category: "beverages",
    description: "Latte with milk gently infused with lavender.",
    price: 4,
    isVegan: false,
  },
];
