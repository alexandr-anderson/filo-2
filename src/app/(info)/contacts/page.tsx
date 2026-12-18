import Link from 'next/link';
import { getCatalog } from '@/lib/db';
import { chat, Story } from '../sections';
import styles from '../info.module.css';

export const metadata = { title: 'Контакты дистрибьютора' };

export default function Contacts() {
  const { products, settings } = getCatalog();
  const url = chat(settings);
  const { company, region, warehouse, hours, phone, email, demo } = settings;
  const hasContact = !demo && Boolean(url || phone || email);
  return (
    <Story title="Контакты" product={products[1] ?? products[0]}
      intro={hasContact ? 'Свяжитесь с менеджером, чтобы уточнить наличие, подобрать объём или обсудить доставку.' : 'Контакты регионального дистрибьютора пока не опубликованы. Приём заявок через сайт закрыт.'}>
      <dl className={styles.rows}>
        {company && <div><dt>Дистрибьютор</dt><dd>{company}</dd></div>}
        {region && <div><dt>Регион</dt><dd>{region}</dd></div>}
        {warehouse && <div><dt>Склад</dt><dd>{warehouse}</dd></div>}
        {hours && <div><dt>Часы работы</dt><dd>{hours}</dd></div>}
        {!demo && phone && <div><dt>Телефон</dt><dd><a href={`tel:${phone.replace(/[^+0-9]/g, '')}`}>{phone}</a></dd></div>}
        {!demo && email && <div><dt>Электронная почта</dt><dd><a href={`mailto:${email}`}>{email}</a></dd></div>}
      </dl>
      <div className={styles.actions}>
        {url && <a className="btn" href={url} target="_blank" rel="noopener noreferrer">Написать в Telegram</a>}
        <Link className={url ? 'btn outline' : 'btn'} href="/delivery">Доставка и оплата</Link>
      </div>
    </Story>
  );
}
