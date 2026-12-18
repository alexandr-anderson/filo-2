import type { Metadata } from 'next';
import '../styles/globals.css';

export const metadata: Metadata = {
  title: 'Filó Professional | Косметика для волос оптом и в розницу',
  description: 'Косметика Filó Professional для салонов, мастеров и частных покупателей. Розничные и оптовые цены.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
