import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const sessionSeconds = 8 * 60 * 60;
export const cookieName = 'filo_admin';

const digest = (value: string) => createHash('sha256').update(value).digest();

// Single process, one administrator. Restarting the process revokes every session.
export class AdminSessions {
  private sessions = new Map<string, number>();
  private failures: number[] = [];

  login(password: string, expected: string | undefined, now = Date.now()) {
    if (!expected?.trim()) return { error: 'Доступ к кабинету ещё не настроен.' };
    this.failures = this.failures.filter(time => now - time < 5 * 60_000);
    if (this.failures.length >= 5) return { error: 'Слишком много попыток. Повторите через пять минут.' };
    if (!timingSafeEqual(digest(password), digest(expected))) {
      this.failures.push(now);
      return { error: 'Пароль не подходит. Проверьте раскладку клавиатуры.' };
    }
    this.failures = [];
    const token = randomBytes(32).toString('hex');
    const oldest = this.sessions.keys().next().value;
    if (oldest && this.sessions.size >= 8) this.sessions.delete(oldest);
    this.sessions.set(token, now + sessionSeconds * 1000);
    return { token };
  }

  valid(token?: string, now = Date.now()) {
    return !!token && (this.sessions.get(token) ?? 0) > now;
  }

  logout(token?: string) {
    if (token) this.sessions.delete(token);
  }
}

const runtime = globalThis as typeof globalThis & { filoSessions?: AdminSessions };
export const sessions = runtime.filoSessions ??= new AdminSessions();
