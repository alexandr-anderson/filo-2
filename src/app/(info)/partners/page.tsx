import Link from 'next/link';
import { priceRule } from '@/lib/cart/quote';
import { getCatalog } from '@/lib/db';
import { chat, Story } from '../sections';
import styles from '../info.module.css';
import Request from './request';

export const metadata = { title: 'Партнёрам и салонам' };

export default function Partners() {
  const { products, settings } = getCatalog();

  return (
    <Story title="Салонам и мастерам"
      intro="Выберите средства для процедур в салоне и домашнего ухода клиентов. Для каждого объёма в каталоге указаны цены за единицу в розницу и оптом."
      product={products[2] ?? products[0]}>
      <h2>Условия опта</h2>
      <p>{priceRule(settings)}</p>
      <div className={styles.actions}>
        <Link href="/catalog" className="btn">Собрать заказ</Link>
        <Link href="/delivery" className="btn outline">Доставка и оплата</Link>
      </div>
      <Request url={chat(settings)} />
    </Story>
  );
}
