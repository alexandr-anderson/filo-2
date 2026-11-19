import Link from 'next/link';

const benefits = [
  ['01', 'Оптовый каталог', 'Актуальные позиции, объёмы, цены и наличие для салонов и мастеров.'],
  ['02', 'Региональная поставка', 'Условия доставки и самовывоза, которые подходят вашему региону.'],
  ['03', 'Связь с дистрибьютором', 'Соберите заявку и отправьте её менеджеру в Telegram.'],
] as const;

export default function HomePage() {
  return (
    <>
      <header className="site-header">
        <div className="container site-header__inner">
          <Link className="brand" href="/">Filó Professional</Link>
          <nav className="nav" aria-label="Основная навигация">
            <a href="#benefits">Для партнёров</a>
            <a href="#how-it-works">Как заказать</a>
            <Link className="nav__cta" href="/catalog">Открыть каталог</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container hero__grid">
            <div>
              <p className="eyebrow">Профессиональный уход для бизнеса</p>
              <h1>Оптовые решения Filó для работы в салоне</h1>
              <p className="hero__text">
                Каталог профессиональной косметики для волос с понятными условиями поставки,
                актуальным наличием и прямой связью с региональным дистрибьютором.
              </p>
              <div className="actions">
                <Link className="button" href="/catalog">Перейти в каталог</Link>
                <a className="button button--secondary" href="#how-it-works">Как оформить заявку</a>
              </div>
            </div>
            <div className="hero__panel" aria-label="Информация о поставках">
              <small>Filó Professional / для партнёров</small>
              <strong>Соберите заказ.<br />Уточните условия.<br />Получите поставку.</strong>
              <span>Оптовые цены открыты для просмотра.</span>
            </div>
          </div>
        </section>

        <section className="section section--surface" id="benefits">
          <div className="container">
            <div className="section__heading">
              <h2>Сайт для оптовой работы, а не для случайной покупки</h2>
              <p>Новый регион, свои условия, свой каталог. Все ключевые данные поддерживает администратор.</p>
            </div>
            <div className="cards">
              {benefits.map(([number, title, text]) => (
                <article className="card" key={number}>
                  <span className="card__number">{number}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="how-it-works">
          <div className="container">
            <div className="section__heading">
              <h2>Как оформить оптовую заявку</h2>
              <p>Без онлайн-оплаты и лишних кабинетов. Финальные условия подтверждает менеджер.</p>
            </div>
            <div className="cards">
              <article className="card"><span className="card__number">01</span><h3>Выберите товары</h3><p>Откройте каталог, изучите варианты и добавьте позиции в заявку.</p></article>
              <article className="card"><span className="card__number">02</span><h3>Укажите детали</h3><p>Оставьте контакт, город, салон или ИП и удобный способ доставки.</p></article>
              <article className="card"><span className="card__number">03</span><h3>Напишите менеджеру</h3><p>Сайт подготовит сообщение для Telegram. Цены и сроки подтвердит дистрибьютор.</p></article>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container site-footer__inner">
          <div><Link className="brand" href="/">Filó Professional</Link><p>Официальный региональный дистрибьютор профессиональной косметики для волос.</p></div>
          <div><Link href="/catalog">Каталог</Link><br /><a href="#benefits">Партнёрам</a></div>
        </div>
      </footer>
    </>
  );
}
