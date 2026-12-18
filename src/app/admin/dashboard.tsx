'use client';

import { useActionState, useState, useTransition } from 'react';
import Link from 'next/link';
import { Thumbnail } from './thumbnail';
import type { Catalog, Product } from '@/lib/model';
import type { Change } from '@/lib/admin/changes';
import { login, logout, save } from './actions';
import { Categories, SettingsForm } from './preferences';
import { ProductEditor } from './product-editor';

export type Submit = (change: Change) => void;

export function Login({ enabled }: { enabled: boolean }) {
  const [error, submit, pending] = useActionState(login, '');
  return <section className="adm-login adm-panel">
    <Link href="/">Filó Professional</Link>
    <h1>Вход в кабинет</h1>
    {enabled ? <form action={submit}>
      <label>Пароль<input name="password" type="password" required maxLength={512} autoComplete="current-password" /></label>
      {error && <p role="alert">{error}</p>}
      <button className="btn" disabled={pending}>{pending ? 'Проверяем…' : 'Войти'}</button>
    </form> : <p>Вход отключён. Для настройки пароля обратитесь к администратору сервера.</p>}
    <Link href="/catalog">Открыть каталог</Link>
  </section>;
}

const tabs = ['Товары', 'Категории', 'Настройки'] as const;
type Tab = typeof tabs[number];

export function Dashboard({ initial }: { initial: Catalog }) {
  const [catalog, setCatalog] = useState(initial);
  const [tab, setTab] = useState<Tab>('Товары');
  const [editor, edit] = useState<Product | 'new' | null>(null);
  const [notice, setNotice] = useState({ error: false, text: '' });
  const [pending, start] = useTransition();
  function submit(change: Change) {
    start(async () => {
      try {
        const response = await save(change);
        if (!response.catalog) {
          setNotice({ error: true, text: response.error });
          return;
        }
        setCatalog(response.catalog);
        if (change.kind === 'product') edit(null);
        setNotice({ error: false, text: 'Изменения сохранены' });
      } catch {
        setNotice({ error: true, text: 'Не удалось сохранить. Проверьте соединение и повторите.' });
      }
    });
  }
  function show(item: Product | 'new' | null) {
    setNotice({ error: false, text: '' });
    edit(item);
    window.scrollTo(0, 0);
  }
  return <>
    <div className="adm-row">
      <Link href="/">Filó Professional</Link>
      <Link href="/catalog" target="_blank">Витрина</Link>
      <form action={logout}><button>Выйти</button></form>
    </div>
    <h1>{editor ? editor === 'new' ? 'Новый товар' : editor.name : 'Управление каталогом'}</h1>
    {!editor && <nav aria-label="Разделы кабинета">
      {tabs.map(name => <button key={name} aria-pressed={tab === name} onClick={() => {
        setTab(name);
        setNotice({ error: false, text: '' });
      }}>{name}</button>)}
    </nav>}
    <div className="adm-status" role={notice.error ? 'alert' : 'status'}>
      {pending ? 'Сохраняем…' : notice.text}
    </div>
    {editor
      ? <ProductEditor item={editor === 'new' ? null : editor} categories={catalog.categories}
          submit={submit} pending={pending} close={() => show(null)} />
      : tab === 'Товары' ? <Inventory catalog={catalog} edit={show} submit={submit} pending={pending} />
      : tab === 'Категории' ? <Categories catalog={catalog} submit={submit} pending={pending} />
      : <SettingsForm settings={catalog.settings} submit={submit} pending={pending} />}
  </>;
}

function Inventory({ catalog, edit, submit, pending }: {
  catalog: Catalog; edit: (item: Product | 'new') => void; submit: Submit; pending: boolean;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [filter, setFilter] = useState('');
  const query = search.trim().toLowerCase();
  const products = catalog.products.filter(p =>
    (!category || p.categoryId === category) && (!filter || (filter === 'visible') === p.visible) &&
    [p.name, p.line, ...p.variants.map(v => v.sku)].some(s => s.toLowerCase().includes(query)));
  return <>
    <div className="adm-row adm-tools">
      <label>Поиск<input type="search" placeholder="Товар, линейка или SKU" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <label>Категория<select value={category} onChange={e => setCategory(e.target.value)}>
        <option value="">Все категории</option>
        {catalog.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select></label>
      <label>На витрине<select value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">Все товары</option><option value="visible">Опубликованы</option><option value="hidden">Скрыты</option>
      </select></label>
      <button className="btn" onClick={() => edit('new')}>Добавить товар</button>
    </div>
    <p>Цены указаны за единицу. Перейдите к следующему полю или нажмите Enter, чтобы сохранить. Оставьте цену пустой, если она уточняется.</p>
    {!products.length && <p className="adm-panel">Нет подходящих товаров.</p>}
    {products.map(p => <article key={p.slug} className="adm-item">
      <div className="adm-info">
        {p.images[0] && <Thumbnail url={p.images[0]} />}
        <div>
          <strong>{p.name}</strong>
          <p>{catalog.categories.find(c => c.id === p.categoryId)?.name}</p>
          <button disabled={pending} onClick={() => edit(p)}>Редактировать</button>
        </div>
      </div>
      <div>
        {p.variants.map(v => <div className="adm-pricing" key={v.sku}>
          <div><strong>{v.volume}</strong><p>{v.sku}</p></div>
          {(['retail', 'wholesale'] as const).map(field =>
            <Amount key={field} label={field === 'retail' ? 'Розница, ₽' : 'Опт, ₽'} value={v[field]}
              update={value => submit({ kind: 'quick', patch: { field, sku: v.sku, value } })} />)}
          <label className="adm-check"><input type="checkbox" checked={v.available}
            onChange={e => submit({ kind: 'quick', patch: { field: 'available', sku: v.sku, value: e.target.checked } })} />
            В наличии</label>
        </div>)}
      </div>
      <div className="adm-meta">
        <Amount label="Порядок" value={p.sort} order
          update={value => submit({ kind: 'quick', patch: { field: 'sort', sku: p.variants[0].sku, value: value ?? 0 } })} />
        <label className="adm-check"><input type="checkbox" checked={p.visible}
          onChange={e => submit({ kind: 'quick', patch: { field: 'visible', sku: p.variants[0].sku, value: e.target.checked } })} />
          На сайте</label>
      </div>
    </article>)}
  </>;
}

function Amount({ label, value, order, update }: {
  label: string; value: number | null; order?: boolean; update: (value: number | null) => void;
}) {
  return <label>{label}<input type="number" step={1} min={order ? -1000000 : 0} max={order ? 1000000 : 100000000}
    required={order} defaultValue={value ?? ''} placeholder="Нет цены"
    onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}
    onBlur={({ currentTarget: field }) => {
      if (!field.checkValidity()) { field.reportValidity(); return; }
      const next = field.value === '' ? null : field.valueAsNumber;
      if (value !== next) update(next);
    }} /></label>;
}
