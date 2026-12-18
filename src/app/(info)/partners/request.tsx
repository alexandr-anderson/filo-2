'use client';

import { useState } from 'react';
import styles from '../info.module.css';

const request = 'Здравствуйте! Хочу закупать Filó Professional для работы с клиентами. Подскажите, пожалуйста, условия первой оптовой поставки, доступные объёмы и варианты доставки.';

export default function Request({ url }: { url: string | null }) {
  const [status, setStatus] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(request);
      setStatus('Текст скопирован. Вставьте его в переписку с менеджером.');
    } catch {
      setStatus('Выделите текст выше и скопируйте вручную.');
    }
  }

  return (
    <section className={styles.request}>
      <h2>Запрос на сотрудничество</h2>
      <blockquote>{request}</blockquote>
      <p>{url
        ? 'Дополните сообщение в Telegram. Укажите ваш город и интересующие линейки перед отправкой.'
        : 'Чат дистрибьютора пока не подключён. Можно скопировать текст для обсуждения.'}</p>
      <div className={styles.actions}>
        {url && <a className="btn" href={`${url}?text=${encodeURIComponent(request)}`} target="_blank" rel="noopener noreferrer">Открыть Telegram</a>}
        <button type="button" className={url ? 'btn outline' : 'btn'} onClick={copy}>Скопировать запрос</button>
      </div>
      <p role="status">{status}</p>
    </section>
  );
}
