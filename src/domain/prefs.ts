import { update } from '@/storage/store';

/** Flip light/dark from whatever is showing now (prototype toggleTheme, l.340). */
export function toggleTheme(current: 'light' | 'dark') {
  update((w) => {
    w.theme = current === 'dark' ? 'light' : 'dark';
  });
}
