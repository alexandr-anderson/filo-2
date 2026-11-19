import Link from 'next/link';

const products = [
  { name: 'Café Verde', type: 'Редуктор объёма', volume: '1 л', price: 'Уточняется' },
  { name: 'Ultra Fast Keratin', type: 'Кератин', volume: '1 л', price: 'Уточняется' },
  { name: 'Bamboo Thérapie', type: 'Восстановление', volume: '500 г', price: 'Уточняется' },
] as const;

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
          <p className="eyebrow">Каталог / оптовые позиции</p>
          <div className="section__heading">
            <h1>Продукты Filó</h1>
            <p>Ассортимент и наличие нового регионального дистрибьютора. Цены и условия подтверждаются в заявке.</p>
          </div>
          <div className="cards">
            {products.map((product) => (
              <article className="card" key={product.name}>
                <span className="eyebrow">{product.type}</span>
                <h2>{product.name}</h2>
                <p>{product.volume}</p>
                <p>{product.price}</p>
                <button className="button" type="button">Добавить в заявку</button>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
