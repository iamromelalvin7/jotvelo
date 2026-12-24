import { router, usePathname } from 'expo-router';
import { useEffect } from 'react';

const SHEETS = /^\/(create|capture|templates|folders|task\/|habit\/|note-history\/)/;

/** Ctrl/Cmd+K: search. Ctrl/Cmd+Shift+N: quick capture. Escape: close the open sheet. */
export function Shortcuts() {
  const path = usePathname();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (path !== '/search') router.push('/search');
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        router.push('/capture');
      } else if (e.key === 'Escape' && SHEETS.test(path) && router.canGoBack()) {
        e.preventDefault();
        router.back();
      }
    };
    // Capture phase: text inputs stop keydown from bubbling, and shortcuts must work while typing.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [path]);
  return null;
}
