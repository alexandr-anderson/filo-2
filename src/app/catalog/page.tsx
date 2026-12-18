import Link from 'next/link';

import { formatRubles } from '@/lib/format';

type Product = {
  name: string;
  type: string;
  volume: string;
  retail: number | null;
  wholesale: number | null;
};

function priceLabel(amount: number | null) {
  return amount === null ? 'Уточняется' : formatRubles(amount);
}

const products: Product[] = [
  { name: 'Café Verde', type: 'Редуктор объёма', volume: '1 л', retail: null, wholesale: null },
  { name: 'Ultra Fast Keratin', type: 'Кератин', volume: '1 л', retail: null, wholesale: null },
  { name: 'Bamboo Thérapie', type: 'Восстановление', volume: '500 г', retail: null, wholesale: null },
];

export default function CatalogPage() {
  return (
    <main>
      <header className="site-header">
        <div className="container site-header__inner">
          <Link className="brand" href="/">Filó Professional</Link>
          <nav className="nav" aria-label="Основная навигация">
            <Link className="nav__cta" href="/">На главную</Link>
          </nav>
        </div>
      </header>
      <section className="section">
        <div className="container">
          <p className="eyebrow">Оптом и в розницу</p>
          <div className="section__heading">
            <h1>Продукты Filó</h1>
            <p>Демонстрационный каталог. Цены за единицу и условия опта уточняются. Приём заявок пока закрыт.</p>
          </div>
          <div className="cards">
            {products.map((product) => (
              <article className="card" key={product.name}>
                <span className="eyebrow">{product.type}</span>
                <h2>{product.name}</h2>
                <p>{product.volume}</p>
                <dl className="prices">
                  <div><dt>Розница</dt><dd>{priceLabel(product.retail)}</dd></div>
                  <div><dt>Опт</dt><dd>{priceLabel(product.wholesale)}</dd></div>
                </dl>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
