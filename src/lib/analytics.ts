type Metric = (id: number, event: string, value?: unknown) => void;
let active: number | undefined;
declare global { interface Window { ym?: Metric } }
export function connectMetrics(id: number) {
  function check() {
    let allowed = false;
    try {allowed = localStorage.getItem('filo.analytics') === 'yes';} catch { /* No consent */ }
    if (!allowed && active) {
      window.ym?.(active,'destruct');
      active = undefined;
    }
    if (active || !allowed || !Number.isSafeInteger(id) || id<1) return;
    if (!window.ym) {
      const queue: unknown[][] = [];
      window.ym = Object.assign((...args: unknown[])=>{queue.push(args);},{a:queue,l:Date.now()});
      const script = document.createElement('script');
      script.src = 'https://mc.yandex.ru/metrika/tag.js';
      script.async = true;
      document.head.appendChild(script);
    }
    active = id;
    window.ym(id,'init',{clickmap:false,trackLinks:false,webvisor:false,trackHash:false});
  }
  check();
  window.addEventListener('filo-consent',check);
  window.addEventListener('storage',check);
  return ()=>{window.removeEventListener('filo-consent',check);window.removeEventListener('storage',check);};
}
export function track(event: 'add'|'copy'|'telegram') {
  if (active) window.ym?.(active,'reachGoal',event);
}
