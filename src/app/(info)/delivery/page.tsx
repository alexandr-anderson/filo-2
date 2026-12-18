import Link from 'next/link';
import { getCatalog } from '@/lib/db';
import { Story } from '../sections';
import styles from '../info.module.css';

export const metadata = { title: 'Доставка и оплата' };

export default function Delivery() {
  const { products, settings } = getCatalog();
  return (
    <Story title="Доставка и оплата" product={products[3] ?? products[0]}
      intro="В заявке укажите город и удобный способ получения. Итоговую сумму с учётом доставки согласуйте с менеджером.">
      <h2>Как получить заказ</h2>
      <p>{settings.delivery || 'Способы получения, стоимость и сроки доставки в ваш регион пока уточняются.'}</p>
      {settings.warehouse && <p>Склад: {settings.warehouse}. Возможность самовывоза уточните заранее.</p>}
      <h2>Как оплатить</h2>
      <p>Сайт не принимает оплату. {settings.payment || 'Доступные способы оплаты подтвердит менеджер.'}</p>
      <div className={styles.actions}>
        <Link href="/contacts" className="btn">Контакты</Link>
        <Link href="/returns" className="btn outline">Возврат и обмен</Link>
      </div>
    </Story>
  );
}
