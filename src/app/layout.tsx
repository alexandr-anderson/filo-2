import type { Metadata } from 'next';
import {getCatalog} from '@/lib/db';
import {indexable,site} from '@/lib/site';
import Frame from '@/components/shop/frame';
import '../styles/globals.css';

export const dynamic='force-dynamic';
export function generateMetadata(): Metadata {
  const enabled = indexable(getCatalog().settings.demo);
  return {
    metadataBase: new URL(site),
    title: {default:'Filó Professional | Бразильская косметика для волос',template:'%s | Filó Professional'},
    description:'Косметика Filó для мастеров, салонов и домашнего ухода. Выбор объёма, цены оптом и в розницу.',
    openGraph:{siteName:'Filó Professional',locale:'ru_RU',type:'website'},
    robots:{index:enabled,follow:enabled}
  };
}
export default function RootLayout({children}: Readonly<{children:React.ReactNode}>) {
  return <html lang="ru"><body>
    <Frame settings={getCatalog().settings} counter={Number(process.env.METRIKA_ID)}>{children}</Frame>
  </body></html>;
}
