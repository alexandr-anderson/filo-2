import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Copy, TelegramLogo } from '@phosphor-icons/react';
import { track } from '@/lib/analytics';
import { deliveries, makeOrder, orderFields, telegramLink, type Buyer } from '@/lib/cart/order';
import type { Quote } from '@/lib/cart/quote';
import type { Settings } from '@/lib/model';

type Props = {
  order: Quote;
  settings: Settings;
  checkOrder: () => Promise<boolean>;
  failed: boolean;
};

function Prepared({ message, settings, back }: { message: string; settings: Settings; back: () => void }) {
  const link = telegramLink(settings, message);
  const [notice, setNotice] = useState('');
  const text = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setNotice('Заказ скопирован.');
      track('copy');
    } catch {
      text.current?.focus();
      text.current?.select();
      setNotice('Скопируйте выделенный текст вручную.');
    }
  }

  return (
    <div className="basket-panel">
      <h2 tabIndex={-1} ref={heading}>Заявка подготовлена</h2>
      <p className="basket-hint">{settings.demo
        ? 'Это пример. Заказ можно скопировать, отправка в Telegram отключена.'
        : !link ? 'Чат менеджера пока не подключён. Сохраните текст заказа.'
        : link.manual ? 'Длинный заказ. Скопируйте текст и вставьте в чат. При необходимости отправьте его частями.'
        : 'Откройте Telegram, проверьте текст и нажмите «Отправить» в чате менеджера.'}</p>
      <textarea ref={text} value={message} readOnly rows={10} aria-label="Текст заказа" />
      {link && <a className="btn" href={link.href} rel="noreferrer" target="_blank" onClick={() => track('telegram')}>
        <TelegramLogo size={20} /> Открыть Telegram
      </a>}
      <button className={link ? 'btn outline' : 'btn'} onClick={copy}><Copy size={18} /> Скопировать заказ</button>
      {notice && <p role="status">{notice}</p>}
      <button className="basket-back" onClick={back}>Изменить данные</button>
    </div>
  );
}

export function Checkout({ order, settings, checkOrder, failed }: Props) {
  const [draft, setDraft] = useState<{ message: string; snapshot: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof Buyer, string>>>({});
  const { demo } = settings;
  const snapshot = JSON.stringify([order, settings]);
  const showDraft = draft?.snapshot === snapshot && !failed;
  const blocked = order.total === null || failed;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || blocked) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const parsed = orderFields(order.hasWholesale).safeParse({
      ...Object.fromEntries(fields.entries()),
      consent: fields.has('consent'),
    });
    if (!parsed.success) {
      const fieldErrors: Partial<Record<keyof Buyer, string>> = {};
      for (const issue of parsed.error.issues) {
        fieldErrors[issue.path[0] as keyof Buyer] ??= issue.message;
      }
      setErrors(fieldErrors);
      form.querySelector<HTMLElement>(`[name="${Object.keys(fieldErrors)[0]}"]`)?.focus();
      return;
    }
    setErrors({});
    setPending(true);
    try {
      if (!await checkOrder()) return;
      const id = crypto.getRandomValues(new Uint32Array(1))[0].toString(16).toUpperCase().padStart(8, '0');
      setDraft({ message: makeOrder(order, parsed.data, id, demo), snapshot });
    } finally {
      setPending(false);
    }
  }

  const field = (name: keyof Buyer) => ({
    name, 'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `error-${name}` : undefined,
  });
  const problem = (name: keyof Buyer) => errors[name] &&
    <span className="basket-error" role="alert" id={`error-${name}`}>{errors[name]}</span>;

  return (
    <section aria-label="Оформление">
      {showDraft && <Prepared message={draft.message} settings={settings} back={() => setDraft(null)} />}
      <form hidden={showDraft} className="basket-panel" onSubmit={submit} noValidate autoComplete={demo ? 'off' : 'on'}>
        <h2>Данные для заявки</h2>
        {demo && <p className="basket-hint">Мы подставили тестовые данные. Не вводите личные сведения.</p>}
        {draft && !showDraft && <p role="status">Проверьте корзину и заново подготовьте заявку.</p>}
        <fieldset disabled={pending}>
          <label>Имя
            <input {...field('name')} required maxLength={80} defaultValue={demo ? 'Пример заказа' : ''} />
            {problem('name')}
          </label>
          <label>Телефон
            <input {...field('phone')} type="tel" required maxLength={30} placeholder="+7" defaultValue={demo ? '+7 000 000-00-00' : ''} />
            {problem('phone')}
          </label>
          <label>Город
            <input {...field('city')} required maxLength={100} defaultValue={demo ? 'Москва' : ''} />
            {problem('city')}
          </label>
          <label>Салон или ИП{!order.hasWholesale && ' (необязательно)'}
            <input {...field('company')} required={order.hasWholesale} maxLength={120} defaultValue={demo ? 'Тестовый салон' : ''} />
            {problem('company')}
          </label>
          <label className="basket-wide">Как удобнее получить заказ
            <select {...field('delivery')}>{deliveries.map(v => <option key={v}>{v}</option>)}</select>
            {problem('delivery')}
          </label>
          <label className="basket-wide">Комментарий (необязательно)
            <textarea {...field('comment')} rows={2} maxLength={600} />
            {problem('comment')}
          </label>
          <div className="basket-wide">
            <label className="basket-consent">
              <input {...field('consent')} type="checkbox" required />
              <span>Даю <Link href="/consent" target="_blank">согласие на обработку персональных данных</Link> и принимаю <Link href="/privacy" target="_blank">политику конфиденциальности</Link></span>
            </label>
            {problem('consent')}
          </div>
        </fieldset>
        <button type="submit" className="btn" disabled={pending || blocked}>
          {pending ? 'Проверяем корзину…' : 'Подготовить заявку'}
        </button>
        {!demo && <p className="basket-hint">Заказ отправляете вы сами в Telegram. На сайте данные формы не сохраняются.</p>}
      </form>
    </section>
  );
}
