export type Category = { id: string; name: string; sort: number };
export type Variant = {
  sku: string;
  volume: string;
  retail: number | null;
  wholesale: number | null;
  available: boolean;
};
export type Product = {
  slug: string;
  name: string;
  categoryId: string;
  line: string;
  task: string;
  description: string;
  ingredients: string;
  usage: string;
  visible: boolean;
  sort: number;
  images: string[];
  variants: Variant[];
};
export type Settings = {
  telegram: string;
  phone: string;
  email: string;
  region: string;
  warehouse: string;
  hours: string;
  delivery: string;
  payment: string;
  company: string;
  about: string;
  wholesaleMode: 'off' | 'cart' | 'sku';
  threshold: number | null;
  demo: boolean;
};
export type Catalog = {
  products: Product[];
  categories: Category[];
  settings: Settings;
};
