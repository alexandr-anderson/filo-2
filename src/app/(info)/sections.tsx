import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Product, Settings } from '@/lib/model';
import styles from './info.module.css';

export function chat(settings: Settings) {
  const name = settings.telegram.replace(/^@/, '');
  return !settings.demo && /^[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(name) ? `https://t.me/${name}` : null;
}

type StoryProps = {
  title: string;
  intro: string;
  product?: Product;
  children: ReactNode;
};

export function Story({ title, intro, product, children }: StoryProps) {
  const image = product?.images[0];
  return (
    <article className={styles.story}>
      <div className={styles.copy}>
        <p className="eyebrow">Filó Professional</p>
        <h1>{title}</h1>
        <p className={styles.intro}>{intro}</p>
        {children}
      </div>
      {image && product && (
        <Link className={styles.photo} href={`/product/${product.slug}`}>
          <Image unoptimized fill src={image} alt="" />
          <span>{product.name}</span>
        </Link>
      )}
    </article>
  );
}

const pages = [
  ['/privacy', 'Политика конфиденциальности'],
  ['/consent', 'Согласие на обработку данных'],
  ['/offer', 'Условия продажи'],
  ['/returns', 'Возврат и обмен'],
  ['/contacts', 'Контакты'],
] as const;

export function Draft({ page, children }: { page: typeof pages[number][0]; children: ReactNode }) {
  return (
    <article className={styles.draft}>
      <div className={styles.copy}>
        <p className="eyebrow">Документы Filó</p>
        <h1>{pages.find(([url]) => url === page)?.[1]}</h1>
        <p className={styles.alert}>Проект документа. До запуска текст нужно проверить с юристом и утвердить у продавца.</p>
        {children}
      </div>
      <nav className={styles.links} aria-label="Связанные страницы">
        {pages.filter(([url]) => url !== page).map(([url, name]) => (
          <Link href={url} key={url}>{name}</Link>
        ))}
      </nav>
    </article>
  );
}
