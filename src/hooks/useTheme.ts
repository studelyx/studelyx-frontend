import { useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'studelyx-theme';

function getInitialTheme(): Theme {
  const storedTheme = localStorage.getItem(STORAGE_KEY);

  if (storedTheme === 'light' || storedTheme === 'dark') {
    return storedTheme;
  }

  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }

  return 'light';
}

// Tema claro u oscuro, compartido por los layouts público y privado.
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  // Persistencia del tema.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  }

  return { theme, toggleTheme };
}

// El logo oscuro tiene el texto blanco para leerse sobre fondo oscuro.
export function getLogoSrc(theme: Theme): string {
  return theme === 'dark'
    ? '/brand/studelyx-logo-dark.webp'
    : '/brand/studelyx-logo.webp';
}
