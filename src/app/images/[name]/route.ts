import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function GET(_: Request, {params}: {params: Promise<{name:string}>}) {
  const {name} = await params;
  if (!/^[\w-]+\.webp$/.test(name)) return new Response(null, {status:404});
  try {
    const file = await readFile(join(process.cwd(),'storage','images',name));
    return new Response(new Uint8Array(file), {headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=3600'}});
  } catch {return new Response(null,{status:404});}
}
