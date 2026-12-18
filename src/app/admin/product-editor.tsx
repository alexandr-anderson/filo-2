import { useState } from 'react';
import { ArrowDown, ArrowUp, Trash } from '@phosphor-icons/react';
import type { Category, Product, Variant } from '@/lib/model';
import type { Submit } from './dashboard';
import { Thumbnail } from './thumbnail';
import { upload } from './actions';

const blank: Variant = { sku: '', volume: '', available: false, retail: null, wholesale: null };
const descriptions = { description: 'Описание', ingredients: 'Состав', usage: 'Способ применения' };
const text = (form: FormData, key: string) => String(form.get(key) ?? '').trim();
const amount = (form: FormData, key: string) => text(form, key) === '' ? null : Number(form.get(key));

export function ProductEditor({ item, categories, pending, submit, close }: {
  item: Product | null; categories: Category[]; pending: boolean; submit: Submit; close: () => void;
}) {
  const [images, setImages] = useState(item?.images ?? []);
  const [variants, setVariants] = useState((item?.variants ?? [blank]).map((v, id) => ({ ...v, id })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  function move(i: number, step: number) {
    const next = [...images];
    next.splice(i + step, 0, ...next.splice(i, 1));
    setImages(next);
  }
  async function addPhotos(files: File[]) {
    if (busy) return;
    if (files.length + images.length > 20) { setError('Можно добавить не более 20 фото.'); return; }
    setBusy(true);
    setError('');
    try {
      for (const file of files) {
        if (file.size > 6 * 1024 * 1024) { setError('Фото больше 6 МБ. Уменьшите файл и повторите.'); break; }
        const form = new FormData();
        form.set('photo', file);
        const result = await upload(form);
        if (!result.url) { setError(result.error ?? 'Не удалось сохранить фото.'); break; }
        const url = result.url;
        setImages(current => [...current, url]);
      }
    } catch {
      setError('Не удалось загрузить фото. Проверьте соединение и повторите.');
    } finally {
      setBusy(false);
    }
  }
  return <form className="adm-panel" onSubmit={event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submit({ kind: 'product', original: item?.slug, product: {
      name: text(form, 'name'), slug: text(form, 'slug'), categoryId: text(form, 'categoryId'),
      line: text(form, 'line'), task: text(form, 'task'), sort: Number(form.get('sort')),
      description: text(form, 'description'), ingredients: text(form, 'ingredients'), usage: text(form, 'usage'),
      visible: form.has('visible'), images,
      variants: variants.map(({ id }) => ({
        sku: text(form, 'sku' + id), volume: text(form, 'volume' + id),
        retail: amount(form, 'retail' + id), wholesale: amount(form, 'wholesale' + id),
        available: form.has('available' + id),
      })),
    } });
  }}>
    <div className="adm-fields">
      <label>Название<input name="name" required maxLength={120} defaultValue={item?.name} /></label>
      <label>Адрес страницы, латиница и дефисы<input name="slug" required maxLength={120}
        pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={item?.slug} readOnly={!!item} placeholder="cafe-verde" /></label>
      <label>Категория<select name="categoryId" defaultValue={item?.categoryId ?? ''} required>
        <option value="" disabled>Выберите категорию</option>
        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select></label>
      <label>Порядок<input name="sort" type="number" required min={-1000000} max={1000000} defaultValue={item?.sort ?? 0} /></label>
      <label>Линейка<input name="line" maxLength={120} defaultValue={item?.line} /></label>
      <label>Задача<input name="task" maxLength={120} defaultValue={item?.task} /></label>
    </div>
    {(Object.keys(descriptions) as (keyof typeof descriptions)[]).map(key =>
      <label key={key}>{descriptions[key]}<textarea name={key} maxLength={8000} defaultValue={item?.[key]} rows={3} /></label>)}
    <h2>Объёмы и цены</h2>
    <p>У каждого объёма свой артикул. Если цена уточняется, оставьте поле пустым.</p>
    {variants.map(v => <div key={v.id} className="adm-variant">
      <label>Артикул<input name={'sku' + v.id} maxLength={64} required defaultValue={v.sku} /></label>
      <label>Объём<input name={'volume' + v.id} maxLength={64} required defaultValue={v.volume} placeholder="500 мл" /></label>
      <label>Розница, ₽<input name={'retail' + v.id} type="number" min={0} max={100000000} defaultValue={v.retail ?? ''} /></label>
      <label>Опт, ₽<input name={'wholesale' + v.id} type="number" min={0} max={100000000} defaultValue={v.wholesale ?? ''} /></label>
      <label className="adm-check"><input name={'available' + v.id} type="checkbox" defaultChecked={v.available} /> В наличии</label>
      <button type="button" aria-label="Убрать объём" disabled={variants.length === 1}
        onClick={() => setVariants(variants.filter(row => row.id !== v.id))}><Trash size={20} /></button>
    </div>)}
    <button type="button" className="btn outline" disabled={variants.length >= 50}
      onClick={() => setVariants([...variants, { ...blank, id: variants[variants.length - 1].id + 1 }])}>Добавить объём</button>
    <h2>Фотографии</h2>
    <p>Первая фотография будет обложкой. До 20 фото формата JPEG, PNG или WebP, до 6 МБ и 24 Мп каждое.</p>
    <div className="adm-row">
      {images.map((url, i) => <div className="adm-photo" key={url}>
        <Thumbnail url={url} />
        <div>
          <button type="button" aria-label="Поднять фото" disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={18}/></button>
          <button type="button" aria-label="Опустить фото" disabled={i === images.length - 1} onClick={() => move(i, 1)}><ArrowDown size={18}/></button>
          <button type="button" aria-label="Убрать фото" onClick={() => setImages(images.filter((_, n) => n !== i))}><Trash size={18}/></button>
        </div>
      </div>)}
    </div>
    <label className="adm-drop" onDragOver={event => event.preventDefault()} onDrop={event => {
      event.preventDefault();
      void addPhotos([...event.dataTransfer.files]);
    }}>
      {busy ? 'Загружаем…' : 'Перетащите фото сюда или выберите файлы'}
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={event => {
        void addPhotos(Array.from(event.target.files ?? []));
        event.target.value = '';
      }} />
    </label>
    {error && <p role="alert">{error}</p>}
    <label className="adm-check"><input type="checkbox" name="visible" defaultChecked={item?.visible} /> Показывать на сайте</label>
    <div className="adm-row">
      <button className="btn" disabled={pending || busy}>Сохранить товар</button>
      <button type="button" disabled={pending || busy} onClick={close}>Выйти без сохранения</button>
    </div>
  </form>;
}
