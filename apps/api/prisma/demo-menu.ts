export const demoMenu = {
  butter: {
    name: "Butter Croissant",
    description: "Berlapis renyah, aroma butter yang hangat.",
    price: 24000,
    category: "bakery",
  },
  chocolat: {
    name: "Pain au Chocolat",
    description: "Cokelat lembut di balik lapisan pastry.",
    price: 28000,
    category: "bakery",
  },
  almond: {
    name: "Almond Croissant",
    description: "Taburan almond, manis yang pas.",
    price: 32000,
    category: "bakery",
  },
  cinnamon: {
    name: "Cinnamon Roll",
    description: "Putaran kayu manis dengan glaze lembut.",
    price: 27000,
    category: "bakery",
  },
  coffee: {
    name: "Kopi Susu Rumah",
    description: "Espresso, susu segar, dan gula aren.",
    price: 25000,
    category: "drinks",
  },
  matcha: {
    name: "Matcha Latte",
    description: "Matcha lembut untuk jeda yang tenang.",
    price: 30000,
    category: "drinks",
  },
} as const;
export type DemoMenuKey = keyof typeof demoMenu;
