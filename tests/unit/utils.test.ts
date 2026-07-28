import { describe, it, expect } from 'vitest';
import { cn } from '@/lib/utils';

describe('cn()', () => {
  it('returns a single class unchanged', () => {
    expect(cn('p-4')).toBe('p-4');
  });

  it('merges conflicting Tailwind classes, keeping the last', () => {
    expect(cn('p-2', 'p-4')).toBe('p-4');
    expect(cn('text-red-500', 'text-blue-500')).toBe('text-blue-500');
  });

  it('filters out falsy conditional classes', () => {
    expect(cn('base', false && 'extra', null, undefined)).toBe('base');
    expect(cn('base', true && 'active')).toBe('base active');
  });

  it('merges multiple non-conflicting classes', () => {
    const result = cn('flex', 'items-center', 'gap-2');
    expect(result).toBe('flex items-center gap-2');
  });
});
