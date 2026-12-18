import Link from 'next/link';
import { getCatalog } from '@/lib/db';
import { Story } from '../sections';
import styles from '../info.module.css';

export const metadata = { title: 'О компании и бренде Filó' };

export default function About() {
  const { products, settings } = getCatalog();
  return (
    <Story title="О Filó Professional"
      intro="Бразильская косметика для волос. В одном каталоге собраны средства для работы мастера в салоне и ухода дома."
      product={products[0]}>
      <h2>О дистрибьюторе</h2>
      {settings.company && <p>{settings.company}</p>}
      <p>{settings.about || 'Здесь вы можете выбрать линейку, сравнить объёмы и подготовить заявку. Наличие, итоговую стоимость и способ получения согласуйте с менеджером.'}</p>
      <div className={styles.actions}>
        <Link className="btn" href="/catalog">Перейти в каталог</Link>
        <Link className="btn outline" href="/partners">Для салонов</Link>
      </div>
    </Story>
  );
}
