import type { Metadata } from 'next';
import { Basket } from '@/components/cart/basket';
import './cart.css';

export const metadata: Metadata = {
  title: 'Корзина',
  robots: { index: false, follow: false },
};

export default function CartPage() {
  return <main className="wrap basket"><Basket /></main>;
}
