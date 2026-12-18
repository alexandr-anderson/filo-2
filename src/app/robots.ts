import {getCatalog} from '@/lib/db';
import {indexable,site} from '@/lib/site';
export const dynamic='force-dynamic';
export default function robots(){
  return indexable(getCatalog().settings.demo) ? {rules:{userAgent:'*',disallow:['/admin','/api/','/cart']},sitemap:site+'/sitemap.xml'} : {rules:{userAgent:'*',disallow:'/'}};
}
