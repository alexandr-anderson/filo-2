import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { uploads, imageName } from '@/lib/admin/images';

export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  if (!imageName.test(filename)) return new Response(null, { status: 404 });
  try {
    const data = await readFile(join(uploads, filename));
    return new Response(new Uint8Array(data), { headers: {
      'Content-Type': 'image/webp',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=31536000, immutable',
    } });
  } catch {
    return new Response(null, { status: 404 });
  }
}
