'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { List, X, MagnifyingGlass, ShoppingBag, TelegramLogo, ArrowUpRight } from '@phosphor-icons/react';
import { CartProvider, useCart } from '@/components/cart/provider';
import Notice from '@/components/Notice';
import { connectMetrics } from '@/lib/analytics';
import type { Settings } from '@/lib/model';

const links = [['/catalog','Каталог'],['/about','О бренде'],['/partners','Партнёрам'],['/delivery','Доставка и оплата'],['/contacts','Контакты']] as const;
function Logo() {
  return <Link className="wordmark" href="/" aria-label="Filó Professional, главная">Filó<small>Professional</small></Link>;
}

function Header({settings}:{settings:Settings}) {
  const {count} = useCart();
  const pathname = usePathname();
  const [menu, open] = useState(false);
  return <>
    {settings.demo && <div className="preview-bar">Демонстрационная версия <span>·</span> Цены и наличие для примера</div>}
    <header className="mast" onKeyDown={e=>{if(e.key==='Escape')open(false);}}>
      <div className="wrap mast-row">
        <button className="icon-btn menu-toggle" aria-controls="primary-nav" aria-expanded={menu} aria-label="Меню" onClick={()=>open(!menu)}>{menu?<X/>:<List/>}</button>
        <Logo/>
        <nav id="primary-nav" aria-label="По сайту" className={menu?'open':''}>
          {links.map(([href,label])=><Link key={href} href={href} onClick={()=>open(false)} aria-current={pathname===href?'page':undefined}>{label}</Link>)}
        </nav>
        <div className="mast-tools">
          <Link className="icon-btn" href="/catalog?search=1" aria-label="Поиск"><MagnifyingGlass/></Link>
          {!settings.demo && settings.telegram && <a className="icon-btn" href={'https://t.me/'+settings.telegram.replace(/^@/,'')} aria-label="Telegram"><TelegramLogo/></a>}
          <Link className="icon-btn bag" href="/cart" aria-label={'Корзина, товаров '+count}><ShoppingBag/>{count>0 && <span>{count}</span>}</Link>
        </div>
      </div>
    </header>
  </>;
}

export default function Frame({settings,children,counter=0}:{settings:Settings;children:ReactNode;counter?:number}) {
  const path = usePathname();
  const admin = path.startsWith('/admin');
  const metrics = !admin && !settings.demo && counter>0;
  useEffect(()=>{ if(metrics)return connectMetrics(counter); },[metrics,counter]);
  if(admin)return children;
  return <CartProvider>
    <a className="skip" href="#content">Перейти к содержанию</a>
    <Header key={path} settings={settings}/>
    <div id="content">{children}</div>
    <Notice analytics={metrics}/>
    <footer className="footer">
      <div className="wrap">
        <div className="foot-columns">
          <div><Logo/><p>Косметика для волос из Бразилии<br/>для салона и дома</p></div>
          <div><b>Покупателям</b>{links.map(([url,label])=><Link key={url} href={url}>{label}</Link>)}</div>
          <div><b>Информация</b><Link href="/privacy">Конфиденциальность</Link><Link href="/consent">Согласие на обработку данных</Link><Link href="/offer">Оферта</Link><Link href="/returns">Возврат</Link></div>
          <div><b>Связаться с нами</b>
            {settings.phone && <a href={'tel:'+settings.phone.replace(/[^\d+]/g,'')}>{settings.phone}</a>}
            {settings.email && <a href={'mailto:'+settings.email}>{settings.email}</a>}
            <Link href="/contacts">Контакты дистрибьютора <ArrowUpRight/></Link>
            {settings.demo && <Link href="/catalog?view=pro">Быстрый заказ <ArrowUpRight/></Link>}
          </div>
        </div>
        <div className="foot-end"><span>© Filó Professional {settings.company}</span><span>Цены не являются публичной офертой</span></div>
      </div>
    </footer>
  </CartProvider>;
}
