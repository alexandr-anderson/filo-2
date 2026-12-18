'use server';

import { cookies, headers } from 'next/headers';
import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { sessions, cookieName, sessionSeconds } from '@/lib/admin/auth';
import { type Change, applyChange, quickChange } from '@/lib/admin/changes';
import { maxBytes, storePhoto } from '@/lib/admin/images';
import { getCatalog, saveProduct, saveCategory, deleteCategory, saveSettings } from '@/lib/db';

async function authenticated() {
  return sessions.valid((await cookies()).get(cookieName)?.value);
}

export async function login(_previous: string, form: FormData) {
  const password = z.string().max(512).safeParse(form.get('password'));
  const result = sessions.login(password.success ? password.data : '', process.env.ADMIN_PASSWORD);
  if (!result.token) return result.error ?? 'Не удалось войти.';
  const secure = process.env.NEXT_PUBLIC_SITE_URL?.startsWith('https://')
    || (await headers()).get('x-forwarded-proto') === 'https';
  (await cookies()).set(cookieName, result.token, {
    sameSite: 'strict', httpOnly: true, secure, path: '/admin', maxAge: sessionSeconds,
  });
  redirect('/admin');
}

export async function logout() {
  const jar = await cookies();
  sessions.logout(jar.get(cookieName)?.value);
  jar.set(cookieName, '', { path: '/admin', maxAge: 0 });
  redirect('/admin');
}

export async function upload(form: FormData) {
  if (!await authenticated()) return { error: 'Сеанс завершён. Войдите снова.' };
  const file = form.get('photo');
  if (!(file instanceof File) || !file.size || file.size > maxBytes) {
    return { error: 'Выберите фото размером до 6 МБ.' };
  }
  try {
    return { url: await storePhoto(Buffer.from(await file.arrayBuffer())) };
  } catch {
    return { error: 'Не удалось сохранить фото. Проверьте формат и размер до 24 Мп.' };
  }
}

export async function save(change: Change) {
  if (!await authenticated()) return { error: 'Сеанс завершён. Обновите страницу для входа.' };
  try {
    // All full records also pass the shared validation inside the database layer.
    switch (change.kind) {
      case 'quick': {
        const result = quickChange.safeParse(change.patch);
        if (!result.success) return { error: 'Проверьте значение. Цена должна быть целым числом от 0 до 100 000 000.' };
        const item = getCatalog(true).products.find(p => p.variants.some(v => v.sku === result.data.sku));
        if (!item) return { error: 'Артикул изменился. Обновите страницу.' };
        saveProduct(applyChange(item, result.data), item.slug);
        break;
      }
      case 'product':
        saveProduct(change.product, z.string().min(1).max(120).optional().parse(change.original));
        break;
      case 'category':
        saveCategory({ ...change.category, id: change.category.id || randomUUID() });
        break;
      case 'delete': deleteCategory(z.string().min(1).max(64).parse(change.id)); break;
      case 'settings': saveSettings(change.settings); break;
      default: return { error: 'Неизвестная операция.' };
    }
    const catalog = getCatalog(true);
    revalidatePath('/', 'layout');
    return { catalog };
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    return { error: /^[А-ЯЁ]/.test(message) ? message : 'Изменения не сохранены. Проверьте поля и повторите.' };
  }
}
