import type { Category, Product, Settings, Variant } from '../model';

export function defaultSettings(demo: boolean): Settings {
  return {
    telegram: '', phone: '', email: '', region: '', warehouse: '', hours: '',
    delivery: '', payment: '', company: '', about: '',
    wholesaleMode: 'off', threshold: null, demo,
  };
}

export const demoCategories: Category[] = [
  { id: 'volume', name: 'Редукторы объёма', sort: 10 },
  { id: 'treatment', name: 'Восстановление', sort: 20 },
  { id: 'homecare', name: 'Домашний уход', sort: 30 },
  { id: 'finisher', name: 'Финиш', sort: 40 },
];

function variant(sku: string, volume: string, retail: number | null, wholesale: number | null, available = true): Variant {
  return { sku, volume, retail, wholesale, available };
}

// Samples only. Pricing, packaging and stock are illustrative, not the distributor's offer.
const samples: Omit<Product, 'images' | 'usage' | 'ingredients' | 'visible' | 'sort'>[] = [
  {
    slug: 'cafe-verde', name: 'Café Verde', categoryId: 'volume', line: 'Café Brasil Lisoriance',
    task: 'Гладкость', description: 'Редуктор объёма с маслом зелёного кофе для ухода за густыми и непослушными волосами.',
    variants: [variant('CV-1000', '1 л', 7900, 6200), variant('CV-500', '500 мл', 4300, 3450)],
  },
  {
    slug: 'ultra-fast', name: 'Ultra Fast Keratin', categoryId: 'volume', line: 'Ultra Fast Keratin',
    task: 'Выпрямление', description: 'Кератиновый состав для салонного выпрямления с маслом бабасу и биотином.',
    variants: [variant('UF-1000', '1 л', 7200, 5650), variant('UF-500', '500 мл', 3900, 3050, false)],
  },
  {
    slug: 'bamboo-therapy', name: 'Bamboo Thérapie', categoryId: 'treatment', line: 'Bamboo Thérapie',
    task: 'Питание', description: 'Липидная маска с экстрактом бамбука для ухода за волосами после осветления.',
    variants: [variant('BT-500', '500 г', 4200, 3150), variant('BT-250', '250 г', 2400, 1850)],
  },
  {
    slug: 'apricot', name: 'Apricot', categoryId: 'volume', line: 'Apricot Nanolisoriance',
    task: 'Гладкость', description: 'Редуктор объёма с компонентами абрикоса для профессионального ухода.',
    variants: [variant('AP-1000', '1 л', 7500, 5900)],
  },
  {
    slug: 'splendor-oil', name: 'Splendor Oil', categoryId: 'finisher', line: 'Finalizadores',
    task: 'Блеск', description: 'Масло для завершения укладки и ухода за длиной волос.',
    variants: [variant('SO-60', '60 мл', 1650, 1250)],
  },
  {
    slug: 'kit-hydrat-therapy', name: 'Kit Hydrat Therapy', categoryId: 'homecare', line: 'Home Care',
    task: 'Увлажнение', description: 'Три средства для домашнего ухода. В наборе шампунь, кондиционер и маска.',
    variants: [variant('KH-250', '3 × 250 мл', 3900, 3200)],
  },
  {
    slug: 'nano-btx-platinum', name: 'Nano BTX Platinum', categoryId: 'treatment', line: 'Tratamento',
    task: 'Восстановление', description: 'Уход за ломкими и повреждёнными волосами после химических процедур.',
    variants: [variant('NP-500', '500 мл', 4850, 3750, false)],
  },
  {
    slug: 'bio-tannin', name: 'Bio Tannin', categoryId: 'volume', line: 'Biotannin',
    task: 'Выпрямление', description: 'Профессиональный состав для танинопластики волос.',
    variants: [variant('TN-1000', '1 л', 7300, 5700), variant('TN-500', '500 мл', null, null)],
  },
];

export const demoProducts: Product[] = samples.map((sample, index) => ({
  ...sample, sort: (index + 1) * 10, visible: true,
  ingredients: '', usage: '', images: [`/images/${sample.slug}.webp`],
}));
