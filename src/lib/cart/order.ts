import { z } from 'zod';
import { formatRubles } from '@/lib/format';
import type { Settings } from '@/lib/model';
import type { Quote } from './quote';

export const deliveries = ['Согласовать с менеджером', 'Доставка', 'Самовывоз'] as const;

export const orderFields = (wholesale: boolean) => z.object({
  name: z.string().trim().min(2, 'Укажите ваше имя.').max(80).regex(/\p{L}/u, 'Введите имя буквами.'),
  phone: z.string().trim().max(30).refine(
    v => /^\+?[\d\s()-]+$/.test(v) && /^(?:[78]\d{10}|\d{10})$/.test(v.replace(/\D/g, '')),
    'Укажите российский номер с кодом города или оператора.'
  ),
  city: z.string().trim().max(100).regex(/\p{L}/u, 'Укажите населённый пункт.'),
  company: z.string().trim().max(120).min(wholesale ? 1 : 0, 'Укажите название салона или ИП для оптовой заявки.'),
  delivery: z.enum(deliveries),
  comment: z.string().trim().max(600, 'Сократите комментарий до 600 символов.'),
  consent: z.boolean().refine(Boolean, 'Подтвердите согласие на обработку данных.'),
});

export type Buyer = z.infer<ReturnType<typeof orderFields>>;

export function makeOrder(quote: Quote, buyer: Buyer, id: string, demo: boolean) {
  if (quote.total === null) throw new Error('В корзине есть недоступные позиции.');
  return [
    `${demo ? 'Демо · ' : ''}Заявка Filó № ${id}`,
    ...quote.lines.map(({ name, sku, quantity, volume, unit, total, wholesale }, i) => {
      if (unit === null || total === null) throw new Error('Цена не определена.');
      return `${i + 1}. ${name}, ${volume} (${sku})\n${wholesale ? 'Опт' : 'Розница'} · ${quantity} шт. × ${formatRubles(unit)} = ${formatRubles(total)}`;
    }),
    `Итого без доставки: ${formatRubles(quote.total)}`,
    '',
    buyer.name,
    buyer.phone,
    buyer.city,
    ...(buyer.company ? [`Салон или ИП: ${buyer.company}`] : []),
    `Получение: ${buyer.delivery}`,
    ...(buyer.comment ? [`Комментарий: ${buyer.comment}`] : []),
  ].join('\n');
}

export function telegramLink({ telegram, demo }: Pick<Settings, 'telegram' | 'demo'>, text: string) {
  const name = telegram.trim().replace(/^@/, '');
  if (demo || !/^[a-z][a-z0-9_]{4,31}$/i.test(name)) return null;
  const chat = 'https://t.me/' + name;
  const draft = chat + '?text=' + encodeURIComponent(text);
  // Conservative URL budget. Preserve the entire order for manual copying.
  return draft.length > 2000 ? { href: chat, manual: true } : { href: draft, manual: false };
}
