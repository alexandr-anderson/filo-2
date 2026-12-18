'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { MagnifyingGlass, SlidersHorizontal, SquaresFour, Rows, Columns } from '@phosphor-icons/react';
import type { Catalog } from '@/lib/model';
import { ProductCard } from './product';
import { priceRule } from '@/lib/cart/quote';

const modes=[['beauty','Витрина',SquaresFour,'Premium Beauty'],['minimal','Крупно',Columns,'Minimal Luxury'],['pro','Списком',Rows,'Professional B2B']] as const;
const clean = (s:string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

export default function CatalogView({catalog,query}:{catalog:Catalog;query:string}){
  const [raw,setRaw]=useState(query);
  const params=new URLSearchParams(raw);
  const get=(k:string)=>params.get(k)||'';
  const view=modes.find(([id])=>id===get('view'))?.[0]||'beauty';
  const [more,setMore]=useState(Boolean(get('line')||get('task')||get('max')||get('stock')));
  function update(key:string,value:string){
    if(value)params.set(key,value); else params.delete(key);
    const next=params.toString();
    window.history.replaceState(null,'','/catalog'+(next?'?'+next:''));
    setRaw(next);
  }
  useEffect(()=>{
    if(new URLSearchParams(query).has('search'))document.getElementById('q')?.focus();
  },[query]);
  const {products,categories,settings}=catalog;
  const sort=get('sort');
  const results=products.flatMap(p=>{
    if(get('type') && p.categoryId!==get('type') || get('line') && p.line!==get('line') || get('task') && p.task!==get('task'))return [];
    const matches=clean([p.name,p.line,p.task,p.description].join(' ')).includes(clean(get('q')));
    const variants=p.variants.filter(v=>(matches||clean(v.sku).includes(clean(get('q'))))&&
      (!get('max')||(v.retail!==null&&v.retail<=Number(get('max'))))&&(!get('stock')||v.available));
    if(!variants.length)return [];
    if(sort==='asc'||sort==='desc')variants.sort((a,b)=>a.retail===null?1:b.retail===null?-1:(a.retail-b.retail)*(sort==='asc'?1:-1));
    return [{...p,variants}];
  });
  if(sort==='name')results.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
  if(sort==='asc'||sort==='desc')results.sort((a,b)=>{
    const x=a.variants[0].retail,y=b.variants[0].retail;
    return x===null?1:y===null?-1:(x-y)*(sort==='asc'?1:-1);
  });
  const reset=()=>{setRaw('view='+view);window.history.replaceState(null,'','/catalog?view='+view);};
  return <main className={'wrap catalogue '+view}>
    <nav className="crumb"><Link href="/">Главная</Link> / Каталог</nav>
    <div className="section-title"><h1>Каталог Filó</h1><div className="views" aria-label="Вид каталога">
      {modes.map(([id,text,Icon,name])=><button key={id} title={name} onClick={()=>update('view',id)} aria-pressed={view===id}><Icon size={20}/>{text}</button>)}
    </div></div>
    <p className="pricing-note">{priceRule(settings)}</p>
    <div className="filters">
      <label className="find"><MagnifyingGlass size={20}/><input id="q" type="search" placeholder="Название или артикул" aria-label="Искать по названию или артикулу" value={get('q')} onChange={e=>update('q',e.target.value)}/></label>
      <select aria-label="Тип средства" value={get('type')} onChange={e=>update('type',e.target.value)}><option value="">Все категории</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <select aria-label="Сортировка" value={sort} onChange={e=>update('sort',e.target.value)}><option value="">По умолчанию</option><option value="asc">Сначала дешевле</option><option value="desc">Сначала дороже</option><option value="name">По названию</option></select>
      <button className="btn outline" aria-expanded={more} onClick={()=>setMore(!more)}><SlidersHorizontal size={19}/> Фильтры</button>
    </div>
    {more&&<div className="filters extra">
      {(['line','task'] as const).map(f=><select key={f} value={get(f)} aria-label={f==='line'?'Линейка':'Задача'} onChange={e=>update(f,e.target.value)}>
        <option value="">{f==='line'?'Все линейки':'Все задачи'}</option>
        {[...new Set(products.map(p=>p[f]))].filter(Boolean).map(val=><option key={val}>{val}</option>)}
      </select>)}
      <input type="number" aria-label="Розничная цена до" min="0" placeholder="Розница до, ₽" value={get('max')} onChange={e=>update('max',e.target.value)}/>
      <label><input type="checkbox" checked={!!get('stock')} onChange={e=>update('stock',e.target.checked?'1':'')}/> В наличии</label>
    </div>}
    <div className="matches"><span aria-live="polite">Найдено товаров · {results.length}</span><button onClick={reset}>Сбросить фильтры</button></div>
    <div className="cards">{results.map(p=><ProductCard key={p.slug+p.variants[0].sku} categories={categories} product={p}/>)}</div>
    {!results.length && <section className="blank"><h2>Нет совпадений</h2><p>Попробуйте другое название или измените фильтры.</p><button className="btn" onClick={reset}>Показать все товары</button></section>}
    <div className="tip"><h3>Нужна помощь с выбором?</h3>
      {settings.demo||!settings.telegram?<Link href="/contacts">Контакты дистрибьютора</Link>:<a href={'https://t.me/'+settings.telegram.replace(/^@/,'')}>Спросить в Telegram</a>}</div>
  </main>;
}
