import { createElement, type ComponentProps } from 'react';
import type { Catalog } from '../src/lib/model';

declare global {
  interface Window { __catalog: Catalog }
}

export function getCatalog() {
  return window.__catalog;
}

export function usePathname() {
  return window.location.pathname;
}

type LinkProps = ComponentProps<'a'> & { prefetch?: boolean; replace?: boolean; scroll?: boolean };

export function Link({ ...props }: LinkProps) {
  delete props.prefetch;
  delete props.replace;
  delete props.scroll;
  return createElement('a', props);
}

type Props = ComponentProps<'img'> & {
  fill?: boolean;
  priority?: boolean;
  preload?: boolean;
  quality?: number;
  unoptimized?: boolean;
};

export function Image({ fill, priority, preload, style, ...props }: Props) {
  delete props.quality;
  delete props.unoptimized;
  const eager = priority || preload;
  return createElement('img', {
    loading: eager ? 'eager' : 'lazy',
    fetchPriority: eager ? 'high' : 'auto',
    decoding: 'async',
    ...props,
    style: fill ? { position: 'absolute', inset: 0, width: '100%', height: '100%', ...style } : style,
  });
}
