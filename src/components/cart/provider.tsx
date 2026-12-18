'use client';

import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { track } from '@/lib/analytics';
import { maxQuantity, parseItems, type Items } from '@/lib/cart/quote';

const key = 'filo.cart.v1';
const change = 'filo:cart';
let temporary: string | undefined;

function read() {
  try {
    return temporary ?? localStorage.getItem(key) ?? '{}';
  } catch {
    return temporary ?? '{}';
  }
}

function subscribe(update: () => void) {
  window.addEventListener(change, update);
  window.addEventListener('storage', update);
  return () => {
    window.removeEventListener(change, update);
    window.removeEventListener('storage', update);
  };
}

function updateItem(sku: string, value: number, increment = false) {
  if (!sku.trim() || !Number.isInteger(value) || (increment && value < 1)) return;
  const items = parseItems(read());
  const current = Object.hasOwn(items, sku) ? items[sku] : 0;
  const quantity = Math.min(maxQuantity, increment ? current + value : value);
  const updated = { ...items, [sku]: quantity };
  if (quantity <= 0) delete updated[sku];
  const json = JSON.stringify(updated);
  try {
    localStorage.setItem(key, json);
    temporary = undefined;
  } catch {
    // Browsers with blocked storage can still order in the current tab.
    temporary = json;
  }
  window.dispatchEvent(new Event(change));
  if (quantity > current) track('add');
}

type Cart = {
  ready: boolean;
  items: Items;
  count: number;
  add: (sku: string, quantity?: number) => void;
  setQuantity: (sku: string, quantity: number) => void;
};

const CartContext = createContext<Cart | null>(null);
const serverSnapshot = () => null;
const add = (sku: string, quantity = 1) => updateItem(sku, quantity, true);

export function CartProvider({ children }: { children: ReactNode }) {
  const raw = useSyncExternalStore(subscribe, read, serverSnapshot);
  const cart = useMemo(() => {
    const items = parseItems(raw ?? '{}');
    const count = Object.values(items).reduce((sum, n) => sum + n, 0);
    return { items, count, add, setQuantity: updateItem, ready: raw !== null };
  }, [raw]);
  return <CartContext.Provider value={cart}>{children}</CartContext.Provider>;
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error('CartProvider is required');
  return cart;
}
