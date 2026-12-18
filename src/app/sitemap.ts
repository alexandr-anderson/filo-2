import {getCatalog} from '@/lib/db';
import {indexable,site} from '@/lib/site';
export const dynamic='force-dynamic';
export default function sitemap(){
  const {settings,products}=getCatalog();
  if(!indexable(settings.demo))return [];
  return ['/','/catalog','/partners','/about','/delivery','/contacts',...products.map(p=>'/product/'+p.slug)].map(path=>({url:site+path}));
}
