// Exercise the packaged Timeweb interface without credentials or network access.
// This checks the form data sent by the browser. PHP and login need a separate check.
import assert from 'node:assert/strict';
import { log } from 'node:console';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const root = 'dist/timeweb/';
const origin = 'https://filo2.test';
const photo = await sharp({ create: { width: 10, height: 10, channels: 3, background: 'white' } }).webp().toBuffer();

function dashboard(catalog) {
  const snapshot = JSON.stringify({ catalog, revision: '0' }).replaceAll('<', '\\u003c');
  return `<!doctype html><html lang="ru"><meta charset="utf-8">
    <link rel="stylesheet" href="/admin-tokens.css"><link rel="stylesheet" href="/filo-admin.css">
    <main>
      <input type="hidden" id="csrf" value="local">
      <nav><button data-tab="products">Товары</button><button data-tab="categories">Категории</button>
        <button data-tab="settings">Настройки</button></nav>
      <p id="status"></p><section id="workspace"></section>
      <script type="application/json" id="catalog">${snapshot}</script>
      <script src="/filo-admin.js"></script>
    </main></html>`;
}

async function check(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  const catalog = JSON.parse(await readFile(root + 'private/seed.json', 'utf8'));
  let revision = 0;
  let uploaded = 0;
  await page.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin) return route.abort();
    if (req.method() === 'POST' && url.pathname === '/admin/') {
      const body = new Response(req.postDataBuffer(), { headers: { 'Content-Type': req.headers()['content-type'] } });
      const fields = await body.formData();
      const action = fields.get('action');
      const data = JSON.parse(fields.get('data'));
      assert.equal(fields.get('revision'), String(revision));
      assert.equal(fields.get('csrf'), 'local');
      if (action === 'saveProduct') {
        const idx = catalog.products.findIndex(p => p.slug === data.slug);
        assert.ok(idx >= 0);
        const file = fields.get('photos[]');
        if (file) {
          assert.equal(file.type, 'image/webp');
          assert.equal(file.size, photo.length);
          uploaded++;
        }
        catalog.products[idx] = data;
      } else if (action === 'settings') catalog.settings = data;
      else if (action === 'createCategory') catalog.categories.push(data);
      else assert.fail('Unexpected action ' + action);
      return route.fulfill({ json: { catalog, revision: String(++revision) } });
    }
    if (url.pathname === '/admin/') return route.fulfill({ contentType: 'text/html', body: dashboard(catalog) });
    if (url.pathname.endsWith('.webp')) return route.fulfill({ contentType: 'image/webp', body: photo });
    if (!/\.(css|js|woff2)$/.test(url.pathname)) return route.abort();
    return route.fulfill({ path: root + 'public_html' + url.pathname });
  });

  await page.goto(origin + '/admin/');
  const button = name => page.getByRole('button', { name, exact: true });
  const label = name => page.getByLabel(name, { exact: true });
  const save = async action => {
    const response = page.waitForResponse(r => r.request().method() === 'POST');
    await action();
    await response;
    await page.getByText('Изменения сохранены', { exact: true }).waitFor();
  };
  await label('Поиск').fill('CV-500');
  assert.equal(await page.locator('tbody tr').count(), 2);
  const cell = label('Розница, ₽ CV-500');
  await cell.fill('4750');
  await save(() => cell.press('Tab'));
  assert.equal(catalog.products[0].variants[1].retail, 4750);
  await save(() => label('В наличии CV-500').uncheck());
  assert.equal(catalog.products[0].variants[1].available, false);
  await save(() => label('На сайте CV-1000').uncheck());
  assert.equal(catalog.products[0].visible, false);
  await button('Café Verde').click();
  await page.locator('input[type=file]').setInputFiles({ name: 'test.webp', mimeType: 'image/webp', buffer: photo });
  await save(() => button('Сохранить товар').click());
  assert.equal(uploaded, 1);

  await button('Категории').click();
  await page.getByPlaceholder('homecare').last().fill('newcat');
  await label('Название').last().fill('Для проверки');
  await save(() => button('Добавить').click());
  assert.equal(catalog.categories.at(-1).id, 'newcat');
  await button('Настройки').click();
  assert.ok(await label('Порог, шт.').isDisabled());
  await page.locator('select').selectOption('cart');
  await label('Порог, шт.').fill('5');
  await save(() => button('Сохранить настройки').click());
  assert.equal(catalog.settings.threshold, 5);
  assert.equal(catalog.settings.wholesaleMode, 'cart');
  assert.ok(catalog.settings.demo);
  assert.deepEqual(errors, []);
  log('OK', width, 'admin UI with simulated API: SKU, price, stock, visibility, photo, category, wholesale');
  await page.close();
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const width of [360, 768, 1440]) await check(browser, width);
} finally {
  await browser.close();
}
