import { notFound } from 'next/navigation';
import { getCatalog } from '@/lib/db';
import { ProductView } from '@/components/shop/product';
import { site } from '@/lib/site';

type Props = {params:Promise<{slug:string}>};
export async function generateMetadata({params}:Props) {
  const {slug} = await params;
  const product=getCatalog().products.find(p=>p.slug===slug);
  return product ? {title:product.name,description:product.description,alternates:{canonical:'/product/'+slug},
    openGraph:{title:product.name,description:product.description,images:product.images}} : {title:'Товар не найден'};
}
export default async function Page({params}:Props) {
  const {slug}=await params;
  const catalog=getCatalog();
  const product=catalog.products.find(p=>p.slug===slug);
  if(!product)notFound();
  const schema={'@context':'https://schema.org','@type':'Product',name:product.name,description:product.description,
    brand:{'@type':'Brand',name:'Filó Professional'},image:product.images.map(path=>site+path),
    offers:product.variants.filter(v=>v.retail!==null).map(v=>({'@type':'Offer',price:v.retail,priceCurrency:'RUB',sku:v.sku,
      url:site+'/product/'+product.slug, availability:v.available?'https://schema.org/InStock':'https://schema.org/OutOfStock'}))};
  return <>{!catalog.settings.demo && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/>}
    <ProductView catalog={catalog} product={product}/></>;
}
