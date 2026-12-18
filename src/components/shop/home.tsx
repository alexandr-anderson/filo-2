'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, ArrowUpRight, ArrowLeft, Package, Storefront, ChatsCircle } from '@phosphor-icons/react';
import type { Catalog } from '@/lib/model';
import { Photo, ProductCard } from './product';

export default function Home({catalog}:{catalog:Catalog}){
  const [slide,show]=useState(0);
  const {products,categories,settings}=catalog;
  const featured=products.filter(p=>p.images.length).slice(0,3);
  const current=featured[slide]??featured[0];
  return <main>
    <section className="hero">
      {current && <div className="hero-image" key={current.slug}><Photo src={current.images[0]} alt={current.name} eager/></div>}
      <div className="wrap hero-inside">
        <div className="hero-copy">
          <p className="eyebrow">Filó Professional · Бразилия</p>
          <h1>Профессиональный<br/>уход за волосами</h1>
          <p>Косметика для салонных процедур и&nbsp;домашнего ухода. Оптом и&nbsp;в&nbsp;розницу.</p>
          <div className="hero-actions"><Link href="/catalog" className="btn">Открыть каталог <ArrowRight size={21}/></Link>
          <Link className="text-link" href="/partners">Для салонов <ArrowUpRight size={19}/></Link></div>
        </div>
        {current && <div className="hero-switch">
          <Link href={`/product/${current.slug}`} aria-live="polite">{current.name} <ArrowUpRight size={16}/></Link>
          {featured.length>1&&<>
          <button aria-label="Предыдущий товар" onClick={()=>show((slide+featured.length-1)%featured.length)}><ArrowLeft/></button>
          <span>0{slide+1} / 0{featured.length}</span>
          <button aria-label="Следующий товар" onClick={()=>show((slide+1)%featured.length)}><ArrowRight/></button></>}
        </div>}
      </div>
    </section>
    <section className="wrap categories">
      <div className="section-title"><h2>Подберите уход</h2><Link href="/catalog" className="text-link">Весь каталог <ArrowRight/></Link></div>
      <div className="collection">{categories.map(c=>{
        const product=products.find(p=>p.categoryId===c.id);
        if(!product)return null;
        const src=settings.demo && ['volume','homecare','finisher','treatment'].includes(c.id)?'/images/cat-'+c.id+'.webp':product.images[0];
        return <Link key={c.id} href={`/catalog?type=${encodeURIComponent(c.id)}`}>
          <div><Photo src={src} alt={c.name}/></div>
          <h3>{c.name}<ArrowUpRight size={21}/></h3>
        </Link>;
      })}</div>
    </section>
    <div className="benefits"><div className="wrap">
      <div><Storefront/><p><b>Для салона и дома</b>Один каталог для всех покупателей</p></div>
      <div><Package/><p><b>Две цены за объём</b>Сравните розницу и опт сразу</p></div>
      <div><ChatsCircle/><p><b>Заказ в Telegram</b>Согласуйте детали с менеджером</p></div>
    </div></div>
    {products.length>0&&<section className="wrap shelf">
      <div className="section-title"><h2>Знакомство с Filó</h2><Link href="/about" className="text-link">О бренде <ArrowRight/></Link></div>
      <div className="cards">{products.slice(0,3).map(p=><ProductCard product={p} categories={categories} key={p.slug}/>)}</div>
    </section>}
    <section className="how"><div className="wrap">
      <div><p className="eyebrow">Для мастеров и салонов</p><h2>Как заказать</h2><Link href="/catalog?view=pro" className="btn">Быстрый заказ <ArrowRight size={20}/></Link></div>
      <ol>{['Выберите средства, объёмы и количество в каталоге.','Проверьте сумму в корзине и подготовьте заявку.','Отправьте текст в Telegram и согласуйте доставку с менеджером.'].map((step,i)=><li key={step}><span>0{i+1}</span>{step}</li>)}</ol>
    </div></section>
  </main>;
}
