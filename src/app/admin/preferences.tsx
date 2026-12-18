import { useState } from 'react';
import type { Catalog, Category, Settings } from '@/lib/model';
import type { Submit } from './dashboard';

type FormProps = { submit: Submit; pending: boolean };
const text = (form: FormData, key: string) => String(form.get(key) ?? '').trim();

export function Categories({ catalog, submit, pending }: FormProps & { catalog: Catalog }) {
  function row(category?: Category) {
    const count = catalog.products.filter(p => p.categoryId === category?.id).length;
    return <form className="adm-row adm-panel" key={category?.id ?? 'new-' + catalog.categories.length} onSubmit={event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      submit({ kind: 'category', category: {
        id: category?.id ?? '', name: text(form, 'name'), sort: Number(form.get('sort')),
      } });
    }}>
      <label>{category ? 'Категория' : 'Новая категория'}
        <input name="name" required maxLength={120} defaultValue={category?.name} placeholder="Название" />
      </label>
      <label>Порядок<input name="sort" type="number" required min={-1000000} max={1000000} defaultValue={category?.sort ?? 0} /></label>
      <button className="btn" disabled={pending}>{category ? 'Сохранить' : 'Создать'}</button>
      {category && (count ? <p>Товаров в категории · {count}</p> :
        <button type="button" disabled={pending} onClick={() => {
          if (confirm('Удалить категорию «' + category.name + '»?')) submit({ kind: 'delete', id: category.id });
        }}>Удалить</button>)}
    </form>;
  }

  return <>
    <p>Чем меньше число, тем выше категория. Перед удалением перенесите все товары, включая скрытые, в другую категорию.</p>
    {row()}
    {catalog.categories.map(row)}
  </>;
}

const contacts = {
  region: 'Регион', warehouse: 'Адрес склада', hours: 'Часы работы',
  phone: 'Телефон', email: 'Электронная почта', telegram: 'Telegram менеджера, без ссылки',
} as const;
const lengths: Partial<Record<keyof typeof contacts, number>> = { phone: 80, telegram: 33, email: 254 };
const descriptions = {
  company: 'Реквизиты', about: 'О компании', delivery: 'Доставка и самовывоз', payment: 'Оплата',
} as const;
const hints = {
  off: 'Для расчёта используется розница. Оптовые цены видны в карточках.',
  cart: 'Для порога складываются единицы всех артикулов и объёмов корзины.',
  sku: 'Порог проверяется отдельно для каждого артикула. Разные объёмы не складываются.',
} as const;

export function SettingsForm({ settings, submit, pending }: FormProps & { settings: Settings }) {
  const [mode, setMode] = useState(settings.wholesaleMode);
  return <form className="adm-panel" onSubmit={event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const updated = { ...settings, demo: form.has('demo'), wholesaleMode: mode,
      threshold: mode === 'off' ? null : Number(form.get('threshold')) };
    for (const key of Object.keys({ ...contacts, ...descriptions }) as (keyof typeof contacts | keyof typeof descriptions)[]) {
      updated[key] = text(form, key);
    }
    if (settings.demo && !updated.demo && !confirm('Вы уверены, что все цены и условия проверены? Демонстрационная пометка будет снята.')) return;
    submit({ kind: 'settings', settings: updated });
  }}>
    <h2>Дистрибьютор</h2>
    <div className="adm-fields">
      {(Object.keys(contacts) as (keyof typeof contacts)[]).map(key =>
        <label key={key}>{contacts[key]}<input name={key} type={key === 'email' ? 'email' : 'text'}
          maxLength={lengths[key] ?? 500}
          defaultValue={settings[key]} /></label>)}
      {(Object.keys(descriptions) as (keyof typeof descriptions)[]).map(key =>
        <label key={key}>{descriptions[key]}<textarea name={key} maxLength={8000} defaultValue={settings[key]} rows={5} /></label>)}
    </div>
    <h2>Условия заказа</h2>
    <div className="adm-fields">
      <label>Оптовые цены
        <select name="mode" value={mode} onChange={event => setMode(event.target.value as Settings['wholesaleMode'])}>
          <option value="off">Без автоматического расчёта</option>
          <option value="cart">По суммарному количеству</option>
          <option value="sku">По каждому артикулу</option>
        </select>
      </label>
      <label>Порог опта, шт.<input name="threshold" type="number" min={1} max={1000000} required disabled={mode === 'off'} defaultValue={settings.threshold ?? ''} /></label>
    </div>
    <p>{hints[mode]}</p>
    <label className="adm-check">
      <input type="checkbox" name="demo" defaultChecked={settings.demo} /> Демонстрационный режим
    </label>
    <button className="btn" disabled={pending}>Сохранить настройки</button>
  </form>;
}
