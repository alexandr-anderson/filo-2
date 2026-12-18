import {createRoot} from 'react-dom/client';
import '../src/styles/globals.css';
import Frame from '@/components/shop/frame';
import Home from '@/components/shop/home';
import CatalogView from '@/components/shop/catalog';
import {ProductView} from '@/components/shop/product';
import Cart from '@/app/cart/page';
import About from '@/app/(info)/about/page';
import Partners from '@/app/(info)/partners/page';
import Contacts from '@/app/(info)/contacts/page';
import Delivery from '@/app/(info)/delivery/page';
import Privacy from '@/app/(info)/privacy/page';
import Consent from '@/app/(info)/consent/page';
import Returns from '@/app/(info)/returns/page';
import Offer from '@/app/(info)/offer/page';
import NotFound from '@/app/not-found';
import type {Catalog} from '@/lib/model';

const pages = {about:About, partners:Partners, contacts:Contacts, delivery:Delivery, privacy:Privacy, consent:Consent, returns:Returns, offer:Offer};
function screen(data:Catalog) {
  const page=location.pathname.replace(/^\/|\/$/g,'');
  if(!page || /^index\.(?:php|html?)$/.test(page))return <Home catalog={data}/>;
  if(page==='catalog')return <CatalogView catalog={data} query={location.search.slice(1)}/>;
  if(page==='cart')return <Cart/>;
  if(Object.hasOwn(pages,page)){
    const Page=pages[page as keyof typeof pages];
    return <main className="wrap"><Page/></main>;
  }
  const product=data.products.find(p=>'product/'+p.slug===page);
  return product ? <ProductView catalog={data} product={product}/> : <NotFound/>;
}

const root=createRoot(document.getElementById('root')!);
async function loadCatalog(embedded:HTMLElement | null):Promise<Catalog>{
  if(embedded?.textContent)return JSON.parse(embedded.textContent);
  const response=await fetch('/api/catalog',{cache:'no-store'});
  if(!response.ok)throw Error();
  return response.json();
}
async function start(){
  try{
    const embedded=document.getElementById('filo-catalog');
    const data=await loadCatalog(embedded);
    window.__catalog=data;
    root.render(<Frame settings={data.settings} counter={Number(embedded?.dataset.counter||0)}>{screen(data)}</Frame>);
    requestAnimationFrame(()=>{
      const title=document.querySelector('h1')?.innerText;
      if(title&&!embedded)document.title=title+' | Filó Professional';
      if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
    });
  }catch{
    root.render(<main className="wrap blank"><h1>Не удалось загрузить каталог</h1><button className="btn" onClick={start}>Повторить</button></main>);
  }
}
void start();
