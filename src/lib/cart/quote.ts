import type { Catalog, Settings } from '@/lib/model';

export type Items = Record<string, number>;
export const maxQuantity = 9999;

export function parseItems(json: string): Items {
  try {
    const raw: unknown = JSON.parse(json);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, number] => {
      const [sku, n] = entry;
      return sku.trim().length > 0 && typeof n === 'number' && Number.isInteger(n) && n > 0 && n <= maxQuantity;
    }));
  } catch {
    return {};
  }
}

export function priceRule({ wholesaleMode, threshold }: Settings) {
  if (!threshold || wholesaleMode === 'off') {
    return 'Действуют розничные цены. Условия опта уточните у менеджера.';
  }
  return wholesaleMode === 'cart'
    ? `Опт от ${threshold} шт. в корзине. Можно сочетать разные товары и объёмы.`
    : `Опт от ${threshold} шт. одного артикула. Каждый объём считаем отдельно.`;
}

export function quote(items: Items, { products, settings }: Catalog) {
  const variants = new Map(
    products.filter(p => p.visible).flatMap(p =>
      p.variants.map(v => [v.sku, { variant: v, product: p }] as const)
    )
  );
  const { wholesaleMode, threshold } = settings;
  const entries = Object.entries(items);
  const availableCount = entries.reduce((sum, [sku, n]) =>
    variants.get(sku)?.variant.available ? sum + n : sum, 0);
  const lines = entries.map(([sku, quantity]) => {
    const item = variants.get(sku);
    const { variant, product } = item ?? {};
    const wholesale = wholesaleMode !== 'off' && threshold !== null && threshold > 0 &&
      (wholesaleMode === 'cart' ? availableCount : quantity) >= threshold;
    const available = !!variant?.available;
    const unit = available && variant ? (wholesale ? variant.wholesale : variant.retail) : null;
    return {
      sku, quantity, wholesale, available, unit,
      name: product?.name ?? 'Товар снят с продажи',
      volume: variant?.volume,
      image: product?.images[0],
      total: unit === null ? null : unit * quantity,
    };
  });
  const total = lines.length && lines.every(l => l.total !== null)
    ? lines.reduce((sum, l) => sum + (l.total ?? 0), 0)
    : null;
  return { lines, total, hasWholesale: lines.some(l => l.wholesale), rule: priceRule(settings) };
}

export type Quote = ReturnType<typeof quote>;
