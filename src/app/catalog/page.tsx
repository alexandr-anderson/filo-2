import {getCatalog} from '@/lib/db';
import CatalogView from '@/components/shop/catalog';
export const metadata={title:'Каталог',alternates:{canonical:'/catalog'}};
export default async function CatalogPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const params=new URLSearchParams();
  for(const [key,value] of Object.entries(await searchParams))if(typeof value==='string')params.set(key,value);
  return <CatalogView key={params.toString()} catalog={getCatalog()} query={params.toString()}/>;
}
