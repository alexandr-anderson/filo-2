import { describe, expect, it } from 'vitest';
import { formatRubles } from '@/lib/format';

describe('formatRubles', () => {
  it('formats whole-ruble amounts for Russian users', () => {
    expect(formatRubles(12500)).toBe('12 500 ₽');
  });
});
