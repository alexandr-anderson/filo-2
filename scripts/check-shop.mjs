// node scripts/check-shop.mjs [http://127.0.0.1:3100] [--bundle]
// With --bundle, serve dist/timeweb entirely from Playwright's in-memory routes.
import assert from 'node:assert/strict';
import { log } from 'node:console';
import { mkdir, readFile } from 'node:fs/promises';
import { argv } from 'node:process';
import { URL } from 'node:url';
import { chromium } from 'playwright-core';

const bundled = argv.includes('--bundle');
const base = new URL(argv.slice(2).find(arg => !arg.startsWith('--')) || 'http://127.0.0.1:3100');
const directory = 'tmp/qa';
await mkdir(directory, { recursive: true });

async function screenshot(page, name, width) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(image => {
      image.loading = 'eager';
      return image.decode().catch(() => {});
    }));
  });
  const path = `${directory}/${name}-${width}.png`;
  await page.screenshot({ path, fullPage: true, animations: 'disabled' });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `${path}: horizontal overflow by ${overflow}px`);
}

async function visit(page, route, selector) {
  const response = await page.goto(route);
  assert.ok(response?.ok(), `${route}: HTTP ${response?.status()}`);
  await page.locator(selector).first().waitFor();
}

const infoPages = {
  about: 'О Filó Professional',
  contacts: 'Контакты',
  delivery: 'Доставка и оплата',
  partners: 'Салонам и мастерам',
  privacy: 'Политика конфиденциальности',
  consent: 'Согласие на обработку данных',
  offer: 'Условия продажи',
  returns: 'Возврат и обмен',
};

async function checkInfo(page, width, fixture) {
  const paths = new Set(['/catalog', ...Object.keys(infoPages).map(name => '/' + name)]);
  for (const product of fixture?.products ?? []) paths.add('/product/' + product.slug);
  for (const [name, title] of Object.entries(infoPages)) {
    await page.locator(`footer a[href="/${name}"]`).first().click();
    await page.waitForURL('/' + name);
    await page.getByRole('heading', { level: 1, name: title, exact: true }).waitFor();
    const links = await page.locator('main a').evaluateAll(elements => elements.map(a => a.getAttribute('href')));
    assert.ok(links.length, `Missing links on /${name}`);
    for (const href of links) {
      if (!fixture && href?.startsWith('/product/')) continue;
      assert.ok(paths.has(href), `Unexpected destination '${href}' on /${name}`);
    }
    if (name === 'partners') {
      await page.getByRole('button', { name: 'Скопировать запрос' }).click();
      await page.getByText(/^Текст скопирован/).waitFor();
      assert.equal(await page.evaluate(() => window.filoClipboard), await page.locator('blockquote').textContent());
    }
    await screenshot(page, name, width);
  }
}

async function checkFilters(page) {
  const query = page.locator('#q');
  const cards = page.locator('.product-card');
  await query.fill('CV-500');
  await page.getByText('Арт. CV-500', { exact: true }).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('q'), 'CV-500');
  assert.equal(await cards.count(), 1);
  assert.equal(await cards.locator('select').inputValue(), 'CV-500');
  await page.reload();
  await page.getByText('Арт. CV-500', { exact: true }).waitFor();
  assert.equal(await query.inputValue(), 'CV-500');
  assert.equal(await cards.locator('select').inputValue(), 'CV-500');
  await query.fill('UF-500');
  await page.getByText('Арт. UF-500', { exact: true }).waitFor();
  assert.equal(await cards.locator('button.add-to-cart').isDisabled(), true);
  await page.getByRole('button', { name: 'Фильтры', exact: true }).click();
  await page.getByRole('checkbox', { name: 'В наличии' }).check();
  await page.getByRole('heading', { name: 'Нет совпадений' }).waitFor();
  assert.equal(await cards.count(), 0);
  await page.reload();
  await page.getByRole('heading', { name: 'Нет совпадений' }).waitFor();
  assert.equal(await page.getByRole('checkbox', { name: 'В наличии' }).isChecked(), true);
  await page.getByRole('button', { name: 'Сбросить фильтры' }).click();
  await cards.nth(1).waitFor();
  assert.equal(await query.inputValue(), '');
}

async function checkFreshness(page, fixture) {
  const variants = fixture.products.flatMap(p => p.variants);
  const first = variants.find(v => v.sku === 'CV-500');
  const second = variants.find(v => v.sku === 'UF-1000');
  const initialPrice = first.retail;
  const submit = page.getByRole('button', { name: 'Подготовить заявку' });
  const refresh = () => page.evaluate(() => window.dispatchEvent(new Event('focus')));
  const verifyPrice = () => page.waitForFunction(expected => {
    const amount = document.querySelector('.basket-total strong:last-child')?.textContent;
    return Number(amount?.replace(/\D/g, '')) === expected;
  }, 2 * first.retail + second.retail);
  await verifyPrice();
  first.retail += 111;
  await refresh();
  await verifyPrice();
  first.available = false;
  await refresh();
  await page.locator('.basket-line').getByText('Нет в наличии', { exact: true }).waitFor();
  assert.equal(await submit.isDisabled(), true);
  assert.equal(await page.locator('.basket-total strong').last().innerText(), 'Уточняется');
  first.available = true;
  first.retail = initialPrice;
  await refresh();
  await verifyPrice();
  assert.equal(await submit.isEnabled(), true);
}

async function cartFlow(page, width, view, fixture) {
  const cards = page.locator('.product-card');
  const select = cards.first().locator('select').first();
  await select.selectOption({ index: 1 });
  assert.equal(await select.inputValue(), 'CV-500');
  for (const index of [0, 1]) {
    await cards.nth(index).locator('button.add-to-cart').click();
    await page.waitForFunction(n => Object.keys(JSON.parse(localStorage.getItem('filo.cart.v1') || '{}')).length === n, index + 1);
  }

  await visit(page, '/cart', '.basket-line');
  const lines = page.locator('.basket-line');
  assert.equal(await lines.count(), 2);
  await lines.first().getByRole('button', { name: /Увеличить количество/ }).click();
  const quantity = lines.first().locator('input');
  assert.equal(await quantity.inputValue(), '2');
  const total = page.locator('.basket-total strong').last();
  const expected = await total.innerText();
  assert.match(expected, /₽/);
  await page.reload();
  await lines.nth(1).waitFor();
  assert.equal(await quantity.inputValue(), '2');
  assert.equal(await total.innerText(), expected);
  if (fixture) await checkFreshness(page, fixture);
  await screenshot(page, `cart-${view}`, width);

  const submit = page.getByRole('button', { name: 'Подготовить заявку' });
  await submit.click();
  await page.locator('#error-consent').waitFor();
  await page.locator('input[name="consent"]').check();
  await submit.click();
  await page.getByRole('heading', { name: 'Заявка подготовлена' }).waitFor();
  const text = await page.getByLabel('Текст заказа').inputValue();
  const items = await page.evaluate(() => JSON.parse(localStorage.getItem('filo.cart.v1')));
  for (const sku of Object.keys(items)) assert.ok(text.includes(`(${sku})`), `Missing SKU ${sku}`);
  assert.ok(text.includes('2 шт.') && text.includes(expected), 'Unexpected quantity or order total');
  assert.equal(await page.locator('.basket-panel a[href^="https://t.me/"]').count(), 0, 'Use demo data only');
  await page.getByRole('button', { name: 'Скопировать заказ' }).click();
  await page.getByText('Заказ скопирован.', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => window.filoClipboard), text);
  await screenshot(page, `order-${view}`, width);

  await lines.first().locator('.basket-remove').click();
  await lines.first().locator('.basket-remove').click();
  await page.getByRole('heading', { name: 'Корзина пуста' }).waitFor();
}

async function check(browser, width) {
  const fixture = bundled ? JSON.parse(await readFile('dist/timeweb/private/seed.json', 'utf8')) : null;
  const context = await browser.newContext({
    baseURL: base.href, viewport: { width, height: width < 500 ? 800 : 960 },
    locale: 'ru-RU', reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  // No external navigations, real clipboard writes or form submissions.
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== base.origin || !['GET', 'HEAD'].includes(request.method())) return route.abort();
    if (!fixture) return route.continue();
    const { pathname } = url;
    if (pathname === '/api/catalog') return route.fulfill({ json: fixture });
    const asset = /^\/(?:[A-Za-z0-9_-]+\/)?[A-Za-z0-9_-]+\.(js|css|webp|woff2)$/.test(pathname);
    return route.fulfill({ path: 'dist/timeweb/public_html/' + (asset ? pathname.slice(1) : 'index.html') });
  });
  await context.addInitScript(() => {
    localStorage.setItem('filo.analytics', 'no');
    Object.defineProperty(window.navigator, 'clipboard', {
      value: { async writeText(message) { window.filoClipboard = message; } },
    });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(12000);
  try {
    for (const [route, name] of [['/', 'home'], ['/catalog', 'catalog'], ['/product/cafe-verde', 'product']]) {
      await visit(page, route, route === '/catalog' ? '.product-card' : 'h1');
      await screenshot(page, name, width);
      if (route === '/catalog') await checkFilters(page);
    }
    await checkInfo(page, width, fixture);
    log(`OK ${width}px: eight info pages, navigation, partner copy, SKU and stock filters, reload`);
    for (const view of ['beauty', 'minimal', 'pro']) {
      await visit(page, `/catalog?view=${view}`, '.product-card');
      await screenshot(page, `catalog-${view}`, width);
      await cartFlow(page, width, view, fixture);
      log(`OK ${width}px / ${view}: layout, two SKUs, reload, consent, totals, copy, removal`);
    }
    assert.deepEqual(errors, [], 'Browser errors');
  } catch (error) {
    await page.screenshot({ path: `${directory}/failed-${width}.png`, fullPage: true }).catch(() => {});
    throw new Error(`${width}px at ${page.url()}: ${error.message}; ${errors.join(', ')}`, { cause: error });
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const width of [360, 768, 1440]) await check(browser, width);
} finally {
  await browser.close();
}
