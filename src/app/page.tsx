import {getCatalog} from '@/lib/db';
import Home from '@/components/shop/home';
export default function Page(){return <Home catalog={getCatalog()}/>;}
