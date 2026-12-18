import { randomUUID } from 'node:crypto';
import { unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { login, logout, save, upload } from '@/app/admin/actions';
import { getCatalog } from '@/lib/db';
import { sessions } from '@/lib/admin/auth';

const request = vi.hoisted(() => ({ token: '' }));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: () => ({ value: request.token }),
    set: (_key: string, value: string) => { request.token = value; },
  }),
  headers: async () => new Headers(),
}));
vi.mock('next/navigation', () => ({ redirect: () => { throw new Error('redirect'); } }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

afterEach(() => {
  sessions.logout(request.token);
  request.token = '';
  vi.unstubAllEnvs();
});

it('protects mutations and upload before login and after logout', async () => {
  const change = { kind: 'quick', patch: { field: 'available', sku: 'CV-1000', value: false } } as const;
  expect((await save(change)).error).toMatch(/Сеанс/);
  expect((await upload(new FormData())).error).toMatch(/Сеанс/);
  const dbPath = join(tmpdir(), 'filo-admin-' + randomUUID() + '.db');
  vi.stubEnv('DATABASE_URL', dbPath);
  vi.stubEnv('FILO_SEED_DEMO', 'true');
  vi.stubEnv('ADMIN_PASSWORD', 'example-for-test-only');
  const body = new FormData();
  body.set('password', 'example-for-test-only');
  await expect(login('', body)).rejects.toThrow('redirect');
  const token = request.token;
  expect(sessions.valid(token)).toBe(true);
  try {
    expect((await save(change)).error).toBeUndefined();
    const item = getCatalog().products.flatMap(p => p.variants).find(v => v.sku === change.patch.sku);
    expect(item?.available).toBe(false);
    const invalid = await save({ kind: 'quick', patch: { field: 'retail', sku: change.patch.sku, value: -1 } });
    expect(invalid.error).toBeTruthy();
    await expect(logout()).rejects.toThrow('redirect');
    expect(sessions.valid(token)).toBe(false);
    expect((await save(change)).error).toMatch(/Сеанс/);
  } finally {
    unlinkSync(dbPath);
  }
});
