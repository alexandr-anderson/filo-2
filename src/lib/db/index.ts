import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Catalog, Category, Product, Settings } from '../model';
import { defaultSettings, demoCategories, demoProducts } from './demo';
import { migrate, transaction } from './schema';
import { categorySchema, productSchema, settingsSchema, slug, validate } from './validation';

function writeSettings(db: DatabaseSync, settings: Settings) {
  db.prepare('INSERT INTO settings (id, data) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET data=excluded.data')
    .run(JSON.stringify(validate(settingsSchema, settings)));
}

function readSettings(db: DatabaseSync): Settings {
  const row = db.prepare('SELECT data FROM settings WHERE id=1').get();
  if (typeof row?.data !== 'string') throw new Error('В базе нет настроек магазина.');
  return validate(settingsSchema, JSON.parse(row.data));
}

function writeCategory(db: DatabaseSync, input: Category) {
  const { id, name, sort } = validate(categorySchema, input);
  db.prepare(`INSERT INTO categories (id, name, sort) VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name, sort=excluded.sort`).run(id, name, sort);
}

function writeProduct(db: DatabaseSync, input: Product, original?: string) {
  const product = validate(productSchema, input);
  const existing = original === undefined ? undefined : validate(slug, original);
  const find = db.prepare('SELECT 1 FROM products WHERE slug=?');
  if (existing && !find.get(existing)) throw new Error('Товар больше не существует. Обновите список.');
  if (product.slug !== existing && find.get(product.slug)) {
    throw new Error('У товара с таким адресом уже есть карточка.');
  }
  if (!db.prepare('SELECT 1 FROM categories WHERE id=?').get(product.categoryId)) {
    throw new Error('Выберите существующую категорию.');
  }

  const fields = [
    product.slug, product.name, product.categoryId, product.line, product.task,
    product.description, product.ingredients, product.usage, Number(product.visible), product.sort,
  ];
  if (existing) {
    db.prepare(`UPDATE products SET slug=?, name=?, categoryId=?, line=?, task=?,
      description=?, ingredients=?, usage=?, visible=?, sort=? WHERE slug=?`).run(...fields, existing);
    db.prepare('DELETE FROM variants WHERE product=?').run(product.slug);
    db.prepare('DELETE FROM product_images WHERE product=?').run(product.slug);
  } else {
    db.prepare(`INSERT INTO products
      (slug, name, categoryId, line, task, description, ingredients, usage, visible, sort)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(...fields);
  }
  const insertVariant = db.prepare(`INSERT INTO variants
    (sku, product, volume, retail, wholesale, available, sort) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  // SQLite NOCASE folds ASCII only. Detect equivalent Cyrillic SKUs as well.
  const used = new Set(db.prepare('SELECT sku FROM variants').all().map(row => String(row.sku).toUpperCase()));
  product.variants.forEach((v, index) => {
    const key = v.sku.toUpperCase();
    if (used.has(key)) throw new Error(`Артикул «${v.sku}» уже используется.`);
    used.add(key);
    insertVariant.run(v.sku, product.slug, v.volume, v.retail, v.wholesale, Number(v.available), index);
  });
  const image = db.prepare('INSERT INTO product_images (product, path, sort) VALUES (?, ?, ?)');
  product.images.forEach((path, index) => image.run(product.slug, path, index));
}

function seed(db: DatabaseSync) {
  demoCategories.forEach(category => writeCategory(db, category));
  demoProducts.forEach(product => writeProduct(db, product));
}

const demoEnabled = () => process.env.FILO_SEED_DEMO !== 'false';

function withDatabase<T>(write: boolean, work: (db: DatabaseSync) => T, autoSeed = true): T {
  const path = process.env.DATABASE_URL || './storage/filo.db';
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    migrate(db, () => {
      writeSettings(db, defaultSettings(demoEnabled()));
      if (autoSeed && demoEnabled()) seed(db);
    });
    return transaction(db, write, () => work(db));
  } finally {
    db.close();
  }
}

export function migrateDatabase() {
  withDatabase(false, () => undefined, false);
}

export function seedDatabase(): boolean {
  return withDatabase(true, db => {
    if (!demoEnabled() || !readSettings(db).demo) return false;
    if (db.prepare('SELECT 1 FROM categories LIMIT 1').get()) return false;
    seed(db);
    return true;
  }, false);
}

export function getCatalog(includeHidden = false): Catalog {
  return withDatabase(false, db => {
    const categories = db.prepare('SELECT * FROM categories ORDER BY sort, name, id').all()
      .map(row => validate(categorySchema, row));
    const products = new Map<string, Product>();
    const rows = db.prepare('SELECT * FROM products WHERE visible=1 OR ? ORDER BY sort, name, slug')
      .all(Number(includeHidden));
    for (const row of rows) {
      products.set(String(row.slug), {
        slug: String(row.slug), name: String(row.name), categoryId: String(row.categoryId),
        line: String(row.line), task: String(row.task), description: String(row.description),
        ingredients: String(row.ingredients), usage: String(row.usage), visible: Boolean(row.visible),
        sort: Number(row.sort), images: [], variants: [],
      });
    }
    for (const row of db.prepare('SELECT * FROM variants ORDER BY product, sort').all()) {
      products.get(String(row.product))?.variants.push({
        sku: String(row.sku), volume: String(row.volume), available: Boolean(row.available),
        retail: row.retail === null ? null : Number(row.retail),
        wholesale: row.wholesale === null ? null : Number(row.wholesale),
      });
    }
    for (const row of db.prepare('SELECT * FROM product_images ORDER BY product, sort').all()) {
      products.get(String(row.product))?.images.push(String(row.path));
    }
    return { categories, products: [...products.values()], settings: readSettings(db) };
  });
}

export function saveProduct(product: Product, originalSlug?: string): void {
  withDatabase(true, db => writeProduct(db, product, originalSlug));
}

export function saveCategory(category: Category): void {
  withDatabase(true, db => writeCategory(db, category));
}

export function deleteCategory(id: string): void {
  const code = validate(categorySchema.shape.id, id);
  withDatabase(true, db => {
    if (db.prepare('SELECT 1 FROM products WHERE categoryId=?').get(code)) {
      throw new Error('Сначала переместите товары из этой категории, включая скрытые.');
    }
    if (!db.prepare('DELETE FROM categories WHERE id=?').run(code).changes) {
      throw new Error('Категория не найдена.');
    }
  });
}

export function saveSettings(settings: Settings): void {
  withDatabase(true, db => writeSettings(db, settings));
}
