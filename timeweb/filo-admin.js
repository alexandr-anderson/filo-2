(() => {
  'use strict';
  const state = JSON.parse(document.querySelector('#catalog').textContent);
  const view = document.querySelector('#workspace');
  const status = document.querySelector('#status');
  const csrf = document.querySelector('#csrf').value;
  const tabs = document.querySelectorAll('[data-tab]');
  const filters = { term: '', category: '', visibility: '' };
  let busy = false;

  function element(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }
  const div = (className, ...children) => element('div', { className }, ...children);
  const button = (text, onclick, className = '') => element('button', { type: 'button', onclick, className }, text);
  const submit = text => element('button', { type: 'submit', className: 'primary' }, text);
  const heading = title => element('h1', {}, title);
  const caption = text => element('p', { className: 'hint' }, text);
  const input = (value, props) => element('input', { value: value ?? '', ...props });
  const check = checked => element('input', { type: 'checkbox', checked });
  const number = (value, min = -1000000, max = 1000000) =>
    input(value, { type: 'number', min, max, step: 1, required: min < 0 });
  const asPrice = node => node.value === '' ? null : node.valueAsNumber;
  const photo = src => src ? element('img', { src, alt: '', loading: 'lazy' }) : '';
  function select(value, choices) {
    const node = element('select');
    choices.forEach(([key, title]) => node.add(new Option(title, key, false, value === key)));
    return node;
  }
  function label(title, node) {
    return node.type === 'checkbox'
      ? element('label', { className: 'toggle' }, node, title)
      : element('label', {}, title, node);
  }
  function categories() {
    return state.catalog.categories.map(c => [c.id, c.name]);
  }
  function message(text, failed = false) {
    status.textContent = text;
    status.className = failed ? 'error' : '';
  }

  async function save(action, data, files = []) {
    if (busy) return false;
    busy = true;
    view.inert = true;
    tabs.forEach(tab => { tab.disabled = true; });
    message('Сохраняем…');
    try {
      const body = new FormData();
      Object.entries({ action, csrf, revision: state.revision, data: JSON.stringify(data) })
        .forEach(([name, value]) => body.append(name, value));
      for (const file of files) body.append('photos[]', file);
      const response = await fetch('/admin/', { method: 'POST', body });
      if (response.status === 413) throw new Error('Слишком много фото. Добавьте их по одному.');
      if (!response.headers.get('content-type')?.includes('application/json')) {
        throw new Error('Нет доступа. Обновите страницу для повторного входа.');
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      Object.assign(state, result);
      message('Изменения сохранены');
      return true;
    } catch (error) {
      message(error.message || 'Не удалось сохранить данные.', true);
      return false;
    } finally {
      view.inert = false;
      busy = false;
      tabs.forEach(tab => { tab.disabled = false; });
    }
  }

  function showProducts() {
    const search = input(filters.term, { type: 'search', placeholder: 'Товар или артикул' });
    const category = select(filters.category, [['', 'Все категории'], ...categories()]);
    const visibility = select(filters.visibility, [['', 'Все товары'], ['yes', 'Видимые'], ['no', 'Скрытые']]);
    const table = element('table');
    const renderRows = () => {
      Object.assign(filters, { term: search.value, category: category.value, visibility: visibility.value });
      const products = state.catalog.products.filter(p =>
        (!filters.category || p.categoryId === filters.category) &&
        (!filters.visibility || p.visible === (filters.visibility === 'yes')) &&
        [p.name, p.line, ...p.variants.map(v => v.sku)].some(text => text.toLowerCase().includes(search.value.trim().toLowerCase())));
      const labels = ['Товар', 'Объём / SKU', 'Розница, ₽', 'Опт, ₽', 'В наличии', 'На сайте', 'Порядок'];
      table.replaceChildren(element('thead', {}, element('tr', {}, ...labels.map(title => element('th', {}, title)))));
      const body = element('tbody');
      for (const product of products) {
        const { slug, images, name, categoryId } = product;
        const edit = () => editProduct(state.catalog.products.find(p => p.slug === slug));
        const first = element('td', { rowSpan: product.variants.length },
          div('identity', photo(images[0]), div('', button(name, edit, 'link'),
            caption(state.catalog.categories.find(c => c.id === categoryId)?.name || 'Без категории'))));
        const visible = check(product.visible);
        const sort = number(product.sort);
        for (const [index, variant] of product.variants.entries()) {
          const retail = number(variant.retail, 0, 100000000);
          const wholesale = number(variant.wholesale, 0, 100000000);
          const available = check(variant.available);
          const controls = [retail, wholesale, available, ...(!index ? [visible, sort] : [])];
          const row = element('tr');
          if (!index) row.append(first);
          row.append(element('td', {}, variant.volume, caption(variant.sku)));
          controls.forEach((control, i) => {
            control.setAttribute('aria-label', labels[i + 2] + ' ' + variant.sku);
            control.onchange = async () => {
              if (!control.reportValidity()) return;
              const latest = state.catalog.products.find(p => p.slug === slug);
              const item = { ...latest, variants: [...latest.variants] };
              item.variants[index] = {
                ...latest.variants[index], retail: asPrice(retail), wholesale: asPrice(wholesale), available: available.checked,
              };
              if (!index) Object.assign(item, { visible: visible.checked, sort: sort.valueAsNumber });
              if (!await save('saveProduct', item) || control === sort) renderRows();
            };
            row.append(element('td', { rowSpan: i >= 3 ? product.variants.length : 1 }, control));
          });
          body.append(row);
        }
      }
      if (!products.length) body.append(element('tr', {}, element('td', { colSpan: 7 }, 'Товары не найдены')));
      table.append(body);
    };
    search.oninput = category.onchange = visibility.onchange = renderRows;
    view.replaceChildren(div('bar', heading('Товары'), button('Добавить товар', () => editProduct(), 'primary')),
      div('grid', label('Поиск', search), label('Категория', category), label('Публикация', visibility)),
      caption('Цены, наличие, видимость и порядок сохраняются при изменении. Чтобы открыть карточку, нажмите на название.'),
      div('scroll panel', table));
    renderRows();
  }

  function editProduct(current) {
    if (!categories().length) {
      message('Добавьте категорию перед созданием товара.', true);
      return;
    }
    const p = current || { variants: [{ available: true }], images: [], sort: 0 };
    const name = input(p.name, { required: true, maxLength: 120 });
    const slug = input(p.slug, { pattern: '[a-z0-9]+(-[a-z0-9]+)*', required: true, maxLength: 120,
      readOnly: !!current, placeholder: 'cafe-verde' });
    const category = select(p.categoryId, categories());
    const line = input(p.line, { maxLength: 120 });
    const task = input(p.task, { maxLength: 120 });
    const visible = check(p.visible);
    const sort = number(p.sort);
    const form = element('form', { className: 'panel' });
    form.append(div('grid', label('Название', name), label('Адрес товара', slug), label('Категория', category),
      label('Линейка', line), label('Задача', task), label('Порядок', sort), label('На сайте', visible)));
    const fields = {};
    for (const [key, title] of Object.entries({ description: 'Описание', usage: 'Применение', ingredients: 'Состав' })) {
      fields[key] = element('textarea', { value: p[key] || '', maxLength: 8000, rows: 3 });
      form.append(label(title, fields[key]));
    }
    const rows = div('rows');
    function addRow(v) {
      const sku = input(v.sku, { required: true, maxLength: 64 });
      const volume = input(v.volume, { required: true, maxLength: 64 });
      const retail = number(v.retail, 0, 100000000);
      const wholesale = number(v.wholesale, 0, 100000000);
      const available = check(v.available);
      const row = div('grid variant', label('Артикул', sku), label('Объём', volume),
        label('Розница, ₽', retail), label('Опт, ₽', wholesale), label('В наличии', available),
        button('Убрать объём', () => {
          if (rows.childElementCount > 1) row.remove();
          else message('Нужен хотя бы один объём.', true);
        }));
      row.read = () => ({ sku: sku.value, volume: volume.value, retail: asPrice(retail),
        wholesale: asPrice(wholesale), available: available.checked });
      rows.append(row);
    }
    p.variants.forEach(addRow);
    const photos = div('photos');
    const images = [...p.images];
    function renderImages() {
      photos.replaceChildren(...images.map((src, index) => div('photo', photo(src),
        button('В начало', () => { images.unshift(...images.splice(index, 1)); renderImages(); }),
        button('Убрать', () => { images.splice(index, 1); renderImages(); }))));
    }
    renderImages();
    const files = input('', { type: 'file', multiple: true, accept: 'image/jpeg,image/png,image/webp' });
    form.append(element('h2', {}, 'Объёмы'), caption('Неизвестную цену оставьте пустой. Ноль означает бесплатный товар.'),
      rows, button('Добавить объём', () => addRow({ available: true })), element('h2', {}, 'Фотографии'), photos,
      label('Перетащите или выберите JPG, PNG или WebP до 6 МБ на файл', files),
      div('actions', submit('Сохранить товар'), button('Отмена', showProducts)));
    if (current && !current.visible) form.append(button('Удалить скрытый товар', async () => {
      if (window.confirm('Удалить товар «' + p.name + '» без возможности отмены?') &&
          await save('removeProduct', { slug: p.slug })) showProducts();
    }, 'danger'));
    form.onsubmit = async event => {
      event.preventDefault();
      const record = {
        name: name.value, slug: slug.value, categoryId: category.value, line: line.value, task: task.value,
        visible: visible.checked, sort: sort.valueAsNumber, images,
        variants: Array.from(rows.children, row => row.read()),
        ...Object.fromEntries(Object.entries(fields).map(([key, node]) => [key, node.value])),
      };
      if (await save(current ? 'saveProduct' : 'createProduct', record, files.files)) showProducts();
    };
    view.replaceChildren(heading(current ? p.name : 'Новый товар'), form);
    window.scrollTo(0, 0);
  }

  function showCategories() {
    view.replaceChildren(heading('Категории'));
    for (const c of [...state.catalog.categories, { id: '', name: '', sort: 0 }]) {
      const id = input(c.id, { readOnly: !!c.id, required: true, maxLength: 64, pattern: '[a-zA-Z0-9_\\-]+', placeholder: 'homecare' });
      const name = input(c.name, { required: true, maxLength: 120 });
      const sort = number(c.sort);
      const form = element('form', { className: 'panel grid' },
        label('Код', id), label('Название', name), label('Порядок', sort), submit(c.id ? 'Сохранить' : 'Добавить'));
      form.onsubmit = async event => {
        event.preventDefault();
        if (await save(c.id ? 'saveCategory' : 'createCategory',
          { id: id.value, name: name.value, sort: sort.valueAsNumber })) showCategories();
      };
      if (c.id) form.append(button('Удалить', async () => {
        if (window.confirm('Удалить категорию «' + c.name + '»?') && await save('removeCategory', c)) {
          filters.category = '';
          showCategories();
        }
      }, 'danger'));
      view.append(form);
    }
  }

  function showSettings() {
    const s = state.catalog.settings;
    const form = element('form', { className: 'panel' });
    const fields = {};
    const grid = div('grid');
    for (const [key, title] of Object.entries({
      telegram: 'Telegram менеджера', phone: 'Телефон', email: 'Электронная почта', region: 'Регион',
      warehouse: 'Склад', hours: 'Часы работы', delivery: 'Доставка', payment: 'Оплата', company: 'Реквизиты', about: 'О компании',
    })) {
      const large = ['delivery', 'payment', 'company', 'about'].includes(key);
      fields[key] = large ? element('textarea', { value: s[key], rows: 4, maxLength: 8000 })
        : input(s[key], { type: key === 'email' ? 'email' : 'text', maxLength: 500 });
      grid.append(label(title, fields[key]));
    }
    const mode = select(s.wholesaleMode, [['off', 'Только розничный расчёт'], ['cart', 'Все товары вместе'], ['sku', 'Каждый артикул отдельно']]);
    const threshold = number(s.threshold, 1);
    mode.onchange = () => {
      threshold.disabled = mode.value === 'off';
      threshold.required = !threshold.disabled;
    };
    mode.onchange();
    const demo = check(s.demo);
    form.append(grid, element('h2', {}, 'Заказы'),
      div('grid', label('Подсчёт опта', mode), label('Порог, шт.', threshold), label('Демонстрационный режим', demo)),
      caption('В деморежиме покупатели могут скопировать пример заказа. Убедитесь в актуальности каталога и контактов перед отключением режима.'),
      submit('Сохранить настройки'));
    form.onsubmit = async event => {
      event.preventDefault();
      const data = Object.fromEntries(Object.entries(fields).map(([key, node]) => [key, node.value]));
      if (s.demo && !demo.checked && !window.confirm('Отключить демонстрационный режим и разрешить оформление заказов?')) return;
      if (await save('settings', { ...data, wholesaleMode: mode.value, threshold: asPrice(threshold), demo: demo.checked })) showSettings();
    };
    view.replaceChildren(heading('Настройки дистрибьютора'), form);
  }

  tabs.forEach(tab => {
    tab.onclick = () => {
      message('');
      tabs.forEach(t => t.setAttribute('aria-pressed', String(t === tab)));
      ({ products: showProducts, categories: showCategories, settings: showSettings })[tab.dataset.tab]();
    };
  });
  tabs[0].click();
})();
