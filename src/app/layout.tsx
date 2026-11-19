import type { Metadata } from 'next';
import '../styles/globals.css';

export const metadata: Metadata = {
  title: 'Filó Professional | Оптовые поставки для салонов',
  description: 'Оптовый каталог профессиональной косметики Filó Professional для салонов и мастеров.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
