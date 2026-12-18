import Link from 'next/link';
export default function NotFound(){
  return <main className="wrap blank"><p className="eyebrow">404</p><h1>Страница не найдена</h1><p>Проверьте адрес или найдите товар в каталоге.</p><Link className="btn" href="/catalog">Перейти в каталог</Link></main>;
}
