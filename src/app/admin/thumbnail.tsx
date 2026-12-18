import Image from 'next/image';

export function Thumbnail({ url }: { url: string }) {
  const src = url.startsWith('/media/') ? url.replace(/\.webp$/, '-sm.webp') : url;
  return <Image alt="" width={68} height={80} unoptimized src={src} />;
}
