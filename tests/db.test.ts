import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteCategory, getCatalog, migrateDatabase, saveCategory, saveProduct, saveSettings, seedDatabase,
} from '@/lib/db';
import { demoCategories, demoProducts, defaultSettings } from '@/lib/db/demo';

let file: string;
beforeEach(() => {
  file = join(tmpdir(), `filo-test-${randomUUID()}.db`);
  vi.stubEnv('DATABASE_URL', file);
  vi.stubEnv('FILO_SEED_DEMO', 'true');
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(file, { force: true });
});

describe('SQLite catalogue', () => {
  it('creates demo products together with settings on first open only', () => {
    const initial = getCatalog();
    expect(initial).toEqual({ products: demoProducts, categories: demoCategories, settings: defaultSettings(true) });
    const first = initial.products[0];
    const changed = { ...first, name: 'Пробный товар', images: ['/media/second.webp', '/media/first.webp'] };
    saveProduct(changed, first.slug);
    migrateDatabase();
    expect(seedDatabase()).toBe(false);
    expect(getCatalog().products[0]).toEqual(changed);
  });

  it('allows migrating an empty store and intentionally loading samples', () => {
    migrateDatabase();
    migrateDatabase();
    expect(getCatalog().products).toHaveLength(0);
    expect(seedDatabase()).toBe(true);
    expect(getCatalog().products).toEqual(demoProducts);
  });

  it('starts a new non-demo store with settings and refuses accidental seeding', () => {
    vi.stubEnv('FILO_SEED_DEMO', 'false');
    expect(getCatalog()).toEqual({ products: [], categories: [], settings: defaultSettings(false) });
    vi.stubEnv('FILO_SEED_DEMO', 'true');
    expect(seedDatabase()).toBe(false);
    saveCategory(demoCategories[0]);
    saveProduct(demoProducts[0]);
    expect(getCatalog().products).toEqual([demoProducts[0]]);
  });

  it('updates slugs, prices, visibility and order, preserving zero and unknown values', () => {
    const first = getCatalog().products[0];
    const edited = {
      ...first, slug: 'renamed', visible: false, sort: -1,
      variants: [{ ...first.variants[1], retail: 0, wholesale: null, available: false }, first.variants[0]],
    };
    saveProduct(edited, first.slug);
    expect(getCatalog().products.some(item => item.slug === edited.slug || item.slug === first.slug)).toBe(false);
    expect(getCatalog(true).products[0]).toEqual(edited);
    expect(() => saveProduct(first, first.slug)).toThrow(/больше не существует/);
    saveProduct({ ...edited, visible: true }, edited.slug);
    expect(getCatalog().products[0].variants).toEqual(edited.variants);
  });

  it('rolls back the full edit on conflicts across and within products', () => {
    const before = getCatalog();
    const [first, second] = before.products;
    expect(() => saveProduct(first)).toThrow(/адресом/);
    expect(() => saveProduct(first, second.slug)).toThrow(/адресом/);
    const changed = { ...first, slug: 'new', name: 'Другое название' };
    for (const duplicate of [second.variants[0], first.variants[0]]) {
      const variants = [first.variants[0], { ...duplicate, sku: duplicate.sku.toLowerCase() }];
      expect(() => saveProduct({ ...changed, variants }, first.slug)).toThrow(/Артикул/);
      expect(getCatalog()).toEqual(before);
    }
  });

  it('rejects invalid variants, prices, category references and unsafe photo paths', () => {
    const item = getCatalog().products[0];
    for (const retail of [-1, 0.1, NaN, Infinity, 100000001]) {
      expect(() => saveProduct({ ...item, variants: [{ ...item.variants[0], retail }] }, item.slug)).toThrow();
    }
    for (const path of ['https://example.org/a.webp', '/media/../file.webp', '/images/a.svg', '/media/%2f.webp']) {
      expect(() => saveProduct({ ...item, images: [path] }, item.slug)).toThrow(/фото/);
    }
    expect(() => saveProduct({ ...item, categoryId: 'missing' }, item.slug)).toThrow(/категорию/);
    expect(() => saveProduct({ ...item, variants: [] }, item.slug)).toThrow(/объёмов/);
  });

  it('allows renaming and sorting categories, but protects hidden product references', () => {
    const first = getCatalog().products[0];
    const category = { id: 'new', name: 'Новая', sort: -10 };
    saveCategory(category);
    saveCategory({ ...category, name: 'Переименована' });
    expect(getCatalog().categories[0].name).toBe('Переименована');
    saveProduct({ ...first, visible: false, categoryId: category.id }, first.slug);
    expect(() => deleteCategory(category.id)).toThrow(/переместите/);
    saveProduct(first, first.slug);
    deleteCategory(category.id);
    expect(getCatalog().categories).toEqual(demoCategories);
  });

  it('validates wholesale thresholds and manager contact data', () => {
    const settings = getCatalog().settings;
    expect(() => saveSettings({ ...settings, telegram: 'site/?url=1' })).toThrow(/Telegram/);
    expect(() => saveSettings({ ...settings, wholesaleMode: 'cart' })).toThrow(/порог/);
    expect(() => saveSettings({ ...settings, wholesaleMode: 'sku', threshold: 1.5 })).toThrow(/порог/);
    saveSettings({ ...settings, telegram: '@filo_test', threshold: 5, wholesaleMode: 'cart' });
    expect(getCatalog().settings).toMatchObject({ telegram: 'filo_test', threshold: 5, wholesaleMode: 'cart' });
  });

  it('enforces constraints at SQLite level and does not downgrade a newer schema', () => {
    getCatalog();
    const db = new DatabaseSync(file);
    try {
      expect(() => db.exec('UPDATE variants SET retail=-1')).toThrow();
      expect(() => db.exec('UPDATE variants SET wholesale=1.5')).toThrow();
      expect(() => db.exec('UPDATE variants SET sku=\'SAME\'')).toThrow();
      db.exec('PRAGMA user_version=999');
    } finally {
      db.close();
    }
    expect(() => getCatalog()).toThrow(/версия сайта/);
  });
});
