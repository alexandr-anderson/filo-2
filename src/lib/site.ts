export const site = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
export const indexable = (demo:boolean) => !demo && process.env.ENABLE_INDEXING==='true' && site.startsWith('https://');
