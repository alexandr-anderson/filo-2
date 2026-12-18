import { z } from 'zod';
import type { Category, Product, Settings, Variant } from '@/lib/model';

type QuickChange = { sku: string } & (
  | { field: 'available' | 'visible'; value: boolean }
  | { field: 'retail' | 'wholesale'; value: number | null }
  | { field: 'sort'; value: number }
);
export type Change =
  | { kind: 'quick'; patch: QuickChange }
  | { kind: 'product'; product: Product; original?: string }
  | { kind: 'category'; category: Category }
  | { kind: 'delete'; id: string }
  | { kind: 'settings'; settings: Settings };

const sku = z.string().min(1).max(64);
export const quickChange = z.discriminatedUnion('field', [
  z.object({ sku, field: z.enum(['available', 'visible']), value: z.boolean() }),
  z.object({ sku, field: z.enum(['retail', 'wholesale']), value: z.int().min(0).max(100_000_000).nullable() }),
  z.object({ sku, field: z.literal('sort'), value: z.int().min(-1_000_000).max(1_000_000) }),
]);

export function applyChange(product: Product, change: QuickChange) {
  const { field, value } = change;
  if (field === 'sort' || field === 'visible') return { ...product, [field]: value };
  const update = (v: Variant) => v.sku === change.sku ? { ...v, [field]: value } : v;
  return { ...product, variants: product.variants.map(update) };
}
