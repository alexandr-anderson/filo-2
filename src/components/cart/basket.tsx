'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Plus, Trash } from '@phosphor-icons/react';
import { maxQuantity, quote, type Quote } from '@/lib/cart/quote';
import { formatRubles } from '@/lib/format';
import type { Catalog } from '@/lib/model';
import { useCart } from './provider';
import { Checkout } from './checkout';

function Line({ line }: { line: Quote['lines'][number] }) {
  const { setQuantity } = useCart();
  const { name, image, volume, sku, quantity, unit, total, available, wholesale } = line;
  return (
    <li className="basket-line">
      {image && <Image alt="" src={image} width={110} height={132} unoptimized />}
      <div className="basket-info">
        <h3>{name}</h3>
        <p>{volume && `${volume} · `}{sku}</p>
        {unit === null
          ? <p className="basket-error">{available ? 'Цена уточняется' : 'Нет в наличии'}</p>
          : <p>{wholesale ? 'Опт' : 'Розница'} · {formatRubles(unit)} за шт.</p>}
      </div>
      <button type="button" className="basket-remove" aria-label={`Удалить ${sku}`} onClick={() => setQuantity(sku, 0)}>
        <Trash size={20} />
      </button>
      <div className="basket-controls">
        <div className="basket-step">
          <button type="button" aria-label={`Уменьшить количество ${sku}`} disabled={quantity <= 1}
            onClick={() => setQuantity(sku, quantity - 1)}><Minus /></button>
          <input key={quantity} aria-label={`Количество ${sku}`} inputMode="numeric"
            defaultValue={quantity} maxLength={4} onFocus={e => e.currentTarget.select()}
            onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
            onBlur={e => {
              const value = Number(e.currentTarget.value);
              if (Number.isInteger(value) && value >= 1 && value <= maxQuantity) setQuantity(sku, value);
              else e.currentTarget.value = String(quantity);
            }} />
          <button type="button" aria-label={`Увеличить количество ${sku}`} disabled={quantity >= maxQuantity || !available}
            onClick={() => setQuantity(sku, quantity + 1)}><Plus /></button>
        </div>
        {total !== null && <strong>{formatRubles(total)}</strong>}
      </div>
    </li>
  );
}

export function Basket() {
  const { items, count, ready } = useCart();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [failed, setFailed] = useState(false);
  const [changed, setChanged] = useState(false);
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch('/api/catalog', { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('Cannot load catalog');
      const fresh: Catalog = await response.json();
      if (request.current !== controller) return;
      setCatalog(fresh);
      setFailed(false);
      return fresh;
    } catch {
      if (request.current === controller) setFailed(true);
    } finally {
      clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    if (!count) return;
    const check = () => { if (!document.hidden) void refresh(); };
    check();
    window.addEventListener('focus', check);
    const timer = setInterval(check, 30000);
    return () => {
      request.current?.abort();
      request.current = null;
      window.removeEventListener('focus', check);
      clearInterval(timer);
    };
  }, [count, refresh]);

  if (!ready) return <p role="status">Загружаем корзину…</p>;
  if (!count) return (
    <div className="basket-empty">
      <h1>Корзина пуста</h1>
      <p>Выберите средство и объём в каталоге.</p>
      <Link href="/catalog" className="btn">В каталог</Link>
    </div>
  );

  const order = catalog && quote(items, catalog);
  const signature = (data: Catalog) => JSON.stringify([quote(items, data), data.settings]);
  async function checkOrder() {
    const fresh = await refresh();
    if (!catalog || !fresh) return false;
    const same = signature(catalog) === signature(fresh);
    setChanged(!same);
    return same;
  }
  return (
    <>
      <div className="basket-heading">
        <h1>Корзина</h1>
        <Link href="/catalog">Продолжить покупки</Link>
      </div>
      {failed && <div role="alert" className="basket-notice">
        Не удалось проверить цены и наличие. <button onClick={refresh}>Повторить</button>
      </div>}
      {changed && <p role="alert" className="basket-notice">
        Условия заказа изменились. Проверьте сумму и подготовьте заявку ещё раз.
      </p>}
      {catalog && order ? (
        <div className="basket-grid">
          <section aria-label="Состав корзины">
            <ul>{order.lines.map(line => <Line key={line.sku} line={line} />)}</ul>
            <div className="basket-total" aria-live="polite">
              <strong>Итого · {count} шт.</strong>
              <strong>{order.total !== null ? formatRubles(order.total) : 'Уточняется'}</strong>
            </div>
            <p className="basket-hint">{order.rule} Доставка рассчитывается отдельно.</p>
            {order.total === null && <p className="basket-error">Для оформления удалите недоступные позиции.</p>}
          </section>
          <Checkout key={String(catalog.settings.demo)} order={order} settings={catalog.settings}
            checkOrder={checkOrder} failed={failed} />
        </div>
      ) : !failed && <p role="status">Сверяем цены и наличие…</p>}
    </>
  );
}
