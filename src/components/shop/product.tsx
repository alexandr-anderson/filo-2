'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import { ArrowRight, Check, Minus, Plus, ShoppingBag } from '@phosphor-icons/react';
import { useCart } from '@/components/cart/provider';
import type { Product, Category, Catalog } from '@/lib/model';
import { formatRubles } from '@/lib/format';
import { priceRule } from '@/lib/cart/quote';

const label = (n: number | null) => n === null ? 'По запросу' : formatRubles(n);

export function Photo({src,alt,eager=false}:{src?:string;alt:string;eager?:boolean}) {
  const [failed,setFailed] = useState('');
  return src && failed!==src ?
    <Image unoptimized fill src={src} alt={alt} loading={eager?'eager':'lazy'} onError={()=>setFailed(src)}/> :
    <span className="placeholder">Filó<small>Фото уточняется</small></span>;
}

export function ProductCard({product:p,categories,detail=false}:{product:Product;categories:Category[];detail?:boolean}) {
  const {add,items}=useCart();
  const [index,choose]=useState(0);
  const [amount,quantity]=useState(1);
  const [image,show]=useState(0);
  const item=p.variants[index]??p.variants[0];
  const url = `/product/${p.slug}` as const;
  if (!item) return null;
  const count=items[item.sku]||0;
  return <article className={'product-card'+(detail?' detail':'')}>
    <div className="gallery">
      {detail ? <div className="product-photo"><Photo src={p.images[image]} alt={p.name} eager/></div> :
        <Link href={url} className="product-photo" aria-label={'Открыть '+p.name}><Photo src={p.images[0]} alt={p.name}/></Link>}
      {detail && p.images.length>1 && <div className="thumbs">{p.images.map((src,i)=>
        <button key={src} aria-label={'Фото '+(i+1)} aria-pressed={i===image} onClick={()=>show(i)}><Photo src={src} alt=""/></button>)}</div>}
    </div>
    <div className="product-main">
      <div className="item-head">
        <p className="item-kind">{categories.find(c=>c.id===p.categoryId)?.name} · {p.task}</p>
        {detail?<h1>{p.name}</h1>:<h3><Link href={url}>{p.name}</Link></h3>}
        {detail && <p>{p.description}</p>}
      </div>
      <div className="item-controls">
        <label><span>Объём</span><select value={item.sku} onChange={e=>{choose(e.target.selectedIndex);quantity(1);}}>
          {p.variants.map(v=><option key={v.sku} value={v.sku}>{v.volume}</option>)}
        </select></label>
        <div><small>Арт. {item.sku}</small><div className={item.available?'stock':'out'}>{item.available?'В наличии':'Нет в наличии'}</div></div>
      </div>
      <dl className="amounts"><div><dt>Розница / шт.</dt><dd>{label(item.retail)}</dd></div><div><dt>Опт / шт.</dt><dd>{label(item.wholesale)}</dd></div></dl>
      <div className="buy">
        <div className="stepper">
          <button type="button" disabled={!item.available||amount<=1} onClick={()=>quantity(amount-1)} aria-label="Уменьшить количество"><Minus size={15}/></button>
          <output>{amount}</output>
          <button type="button" disabled={!item.available||amount>=999} onClick={()=>quantity(amount+1)} aria-label="Увеличить количество"><Plus size={15}/></button>
        </div>
        <button type="button" className="btn add-to-cart" disabled={!item.available} onClick={()=>{add(item.sku,amount);quantity(1);}}>
          {count?<Check size={19}/>:<ShoppingBag size={19}/>} {count?'Ещё в корзину':'В корзину'}
        </button>
      </div>
      <div className="added" aria-live="polite">{count>0 && <Link href="/cart">В корзине {count} шт. <ArrowRight/></Link>}</div>
      {detail && <div className="facts">{[['Линейка',p.line],['Состав',p.ingredients],['Способ применения',p.usage]].map(([k,v])=>
        <details key={k}><summary>{k}</summary><p>{v||'Информация у дистрибьютора уточняется.'}</p></details>)}</div>}
    </div>
  </article>;
}

export function ProductView({catalog,product}:{catalog:Catalog;product:Product}) {
  const related=catalog.products.filter(p=>p.slug!==product.slug).sort((a,b)=>Number(b.categoryId===product.categoryId)-Number(a.categoryId===product.categoryId)).slice(0,3);
  return <main className="wrap">
    <nav className="crumb"><Link href="/">Главная</Link> / <Link href="/catalog">Каталог</Link> / {product.name}</nav>
    <ProductCard key={product.slug} product={product} categories={catalog.categories} detail />
    <p className="pricing-note">{priceRule(catalog.settings)}</p>
    {related.length>0 && <section className="shelf"><h2>Похожие средства</h2><div className="cards">{related.map(p=>
      <ProductCard key={p.slug} product={p} categories={catalog.categories}/>)}</div></section>}
  </main>;
}
