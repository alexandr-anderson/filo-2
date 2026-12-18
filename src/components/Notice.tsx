'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import styles from './Notice.module.css';

function listen(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener('filo-consent', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('filo-consent', callback);
  };
}

function readChoice() {
  try {
    return localStorage.getItem('filo.analytics');
  } catch {
    return null;
  }
}

export default function Notice({ analytics = false }: { analytics?: boolean }) {
  const saved = useSyncExternalStore(listen, readChoice, () => undefined);
  const privacy = usePathname() === '/privacy';
  const [unavailable, setUnavailable] = useState(false);
  const [closed, setClosed] = useState(false);
  const selected = saved === 'yes' || saved === 'no';

  function save(choice: 'yes' | 'no' | 'seen') {
    try {
      localStorage.setItem('filo.analytics', choice);
      window.dispatchEvent(new Event('filo-consent'));
    } catch {
      setUnavailable(true);
      setClosed(choice !== 'yes');
    }
  }

  if (saved === undefined || closed || (analytics ? selected && !privacy : saved)) return null;

  return (
    <aside className={styles.notice} aria-label="Файлы cookie и настройки">
      <div className={`wrap ${styles.content}`}>
        <p>
          Браузер запоминает товары в корзине и ваш выбор в этом уведомлении.{' '}
          {analytics && 'С вашего разрешения Яндекс Метрика использует cookie для статистики. '}
          {!privacy && <Link href="/privacy">Подробнее</Link>}
          {unavailable && <span role="status"> Не удалось сохранить настройки. Аналитика отключена.</span>}
          {privacy && analytics && selected && <span role="status"> Аналитика {saved === 'yes' ? 'разрешена' : 'отключена'}.</span>}
        </p>
        <div className={styles.actions}>
          {analytics ? <>
            <button type="button" className="btn outline" onClick={() => save('no')}>Без аналитики</button>
            <button type="button" className="btn" onClick={() => save('yes')}>Разрешить аналитику</button>
          </> : <button type="button" className="btn outline" onClick={() => save('seen')}>Понятно</button>}
        </div>
      </div>
    </aside>
  );
}
