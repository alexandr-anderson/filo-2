import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { AdminSessions, sessionSeconds } from '@/lib/admin/auth';
import { applyChange, quickChange } from '@/lib/admin/changes';
import { demoProducts } from '@/lib/db/demo';
import { encodePhoto, imageName } from '@/lib/admin/images';

describe('admin access', () => {
  it('disables login without a configured password and throttles failures', () => {
    const sessions = new AdminSessions();
    expect(sessions.login('', undefined, 0).token).toBeUndefined();
    for (let i = 0; i < 5; i++) expect(sessions.login('typo', 'valid', 0).token).toBeUndefined();
    expect(sessions.login('valid', 'valid', 100).error).toMatch(/попыток/);
    expect(sessions.login('valid', 'valid', 300001).token).toBeTruthy();
  });

  it('revokes sessions on logout, expiry and process restart', () => {
    const sessions = new AdminSessions();
    const { token } = sessions.login('valid', 'valid', 0);
    expect(sessions.valid(token, 1)).toBe(true);
    expect(sessions.valid(token, sessionSeconds * 1000)).toBe(false);
    expect(new AdminSessions().valid(token, 1)).toBe(false);
    sessions.logout(token);
    expect(sessions.valid(token, 1)).toBe(false);
    expect(sessions.valid(undefined, 1)).toBe(false);
  });
});

describe('admin editor', () => {
  it('updates one price without replacing other fields', () => {
    const item = demoProducts[0];
    const change = { field: 'retail', sku: item.variants[0].sku, value: null };
    expect(quickChange.safeParse({ ...change, value: 10.01 }).success).toBe(false);
    expect(quickChange.safeParse({ ...change, field: 'slug' }).success).toBe(false);
    const changed = applyChange(item, quickChange.parse(change));
    expect(changed.variants[0]).toEqual({ ...item.variants[0], retail: null });
    expect(changed.variants[1]).toEqual(item.variants[1]);
  });

  it('converts uploads into two WebP sizes, limits filenames and rejects vectors', async () => {
    const input = await sharp({ create: { width: 1800, height: 900, channels: 3, background: 'white' } }).png().toBuffer();
    const { full, small } = await encodePhoto(input);
    expect(await sharp(full).metadata()).toMatchObject({ format: 'webp', width: 1440, height: 720 });
    expect(await sharp(small).metadata()).toMatchObject({ format: 'webp', width: 480, height: 240 });
    const good = '960a5892-b3d7-46be-91f7-ad1ac4b2a1ad-sm.webp';
    expect(imageName.test(good)).toBe(true);
    expect(imageName.test('../' + good)).toBe(false);
    await expect(encodePhoto(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'))).rejects.toThrow();
  });
});
