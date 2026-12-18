import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { sessions, cookieName } from '@/lib/admin/auth';
import { getCatalog } from '@/lib/db';
import { Dashboard, Login } from './dashboard';
import './admin.css';

export const metadata: Metadata = {
  title: 'Управление каталогом',
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const token = (await cookies()).get(cookieName)?.value;
  return <main className="admin wrap">
    {sessions.valid(token)
      ? <Dashboard initial={getCatalog(true)} />
      : <Login enabled={!!process.env.ADMIN_PASSWORD?.trim()} />}
  </main>;
}
