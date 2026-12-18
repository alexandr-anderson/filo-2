import { describe, expect, it } from 'vitest';
import { makeOrder, orderFields, telegramLink, type Buyer } from '@/lib/cart/order';
import { parseItems, quote } from '@/lib/cart/quote';
import type { Catalog, Settings } from '@/lib/model';

function catalog(mode: Settings['wholesaleMode'] = 'cart'): Catalog {
  return {
    settings: {
      telegram: 'filodemo', phone: '', email: '', region: '', warehouse: '', hours: '',
      delivery: '', payment: '', company: '', about: '', demo: true, threshold: 3,
      wholesaleMode: mode,
    },
    categories: [],
    products: [{
      name: 'Café Verde', slug: 'cafe', sort: 1, visible: true, categoryId: 'coffee', line: '',
      task: '', description: '', ingredients: '', usage: '', images: [],
      variants: [
        { sku: 'A', volume: '500 мл', retail: 1500, wholesale: 1000, available: true },
        { sku: 'B', volume: '1 л', retail: 2500, wholesale: 2000, available: true },
      ],
    }],
  };
}

const buyer: Buyer = {
  name: 'Ирина', phone: '+7 (000) 000-00-00', city: 'Москва', company: 'Салон',
  delivery: 'Самовывоз', comment: 'А & Б + В', consent: true,
};

describe('cart', () => {
  it('restores quantities only, ignoring broken storage and invalid quantities', () => {
    expect(parseItems('{')).toEqual({});
    expect(parseItems('[1]')).toEqual({});
    expect(parseItems('{"A":2,"B":0,"C":1.5,"D":-1,"E":10000,"F":"2","":1}')).toEqual({ A: 2 });
  });

  it.each([
    [2, 3000],
    [3, 3000],
    [4, 4000],
  ])('applies the wholesale boundary for %d units', (amount, expected) => {
    expect(quote({ A: amount }, catalog()).total).toBe(expected);
  });

  it('distinguishes mixed orders from per-SKU tiers and reverts on removal', () => {
    expect(quote({ A: 2, B: 1 }, catalog()).total).toBe(4000);
    expect(quote({ A: 2, B: 1 }, catalog('sku')).total).toBe(5500);
    expect(quote({ A: 3, B: 1 }, catalog('sku')).total).toBe(5500);
    expect(quote({ A: 2 }, catalog()).hasWholesale).toBe(false);
    expect(quote({ A: 3, B: 1 }, catalog('off')).total).toBe(7000);
    const data = catalog();
    data.settings.threshold = null;
    expect(quote({ A: 5 }, data).total).toBe(7500);
  });

  it('recomputes prices and rejects unknown, hidden, and unavailable variants', () => {
    const data = catalog();
    const item = data.products[0];
    const variant = item.variants[0];
    expect(quote({ missing: 1 }, data).total).toBeNull();
    variant.retail = 0;
    expect(quote({ A: 1 }, data).total).toBe(0);
    variant.retail = null;
    expect(quote({ A: 1 }, data).total).toBeNull();
    variant.wholesale = null;
    expect(quote({ A: 3 }, data).total).toBeNull();
    variant.retail = 800;
    expect(quote({ A: 1 }, data).total).toBe(800);
    variant.available = false;
    const stale = quote({ A: 1, B: 2 }, data);
    expect(stale.total).toBeNull();
    expect(stale.hasWholesale).toBe(false);
    expect(() => makeOrder(stale, buyer, '123', false)).toThrow();
    item.visible = false;
    expect(quote({ B: 2 }, data).total).toBeNull();
  });
});

describe('order', () => {
  it('checks consent, phone and wholesale company before preparing an order', () => {
    expect(orderFields(true).safeParse(buyer).success).toBe(true);
    expect(orderFields(true).safeParse({ ...buyer, company: ' ' }).success).toBe(false);
    expect(orderFields(false).safeParse({ ...buyer, company: '' }).success).toBe(true);
    expect(orderFields(false).safeParse({ ...buyer, phone: '+7' }).success).toBe(false);
    expect(orderFields(false).safeParse({ ...buyer, consent: false }).success).toBe(false);
  });

  it('builds a faithful Telegram draft with identifier, quantities, units, prices and buyer details', () => {
    const data = catalog('sku');
    const order = quote({ A: 3, B: 1 }, data);
    const text = makeOrder(order, buyer, 'ABC', false);
    expect(text).toContain('Filó № ABC');
    expect(text).toContain('500 мл (A)\nОпт · 3 шт.');
    expect(text).toContain('1 л (B)\nРозница · 1 шт.');
    expect(text).toContain('5 500 ₽');
    expect(text).toContain(buyer.phone);
    const link = telegramLink({ demo: false, telegram: '@filodemo' }, text);
    expect(link?.manual).toBe(false);
    expect(new URL(link!.href).searchParams.get('text')).toBe(text);
  });

  it('keeps long orders available for copying without truncating them into the link', () => {
    const text = makeOrder(quote({ A: 1 }, catalog()), { ...buyer, comment: 'ж'.repeat(600) }, 'ABC', false);
    expect(text).toContain('ж'.repeat(600));
    expect(telegramLink({ telegram: 'filodemo', demo: false }, text)).toEqual({
      href: 'https://t.me/filodemo', manual: true,
    });
  });

  it('suppresses manager links for demo, absent and invalid recipients', () => {
    expect(telegramLink(catalog().settings, 'demo')).toBeNull();
    expect(telegramLink({ telegram: '', demo: false }, 'text')).toBeNull();
    expect(telegramLink({ telegram: 'x?text=a', demo: false }, 'text')).toBeNull();
  });
});
