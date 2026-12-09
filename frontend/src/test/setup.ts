import '@testing-library/jest-dom/vitest';
import '../i18n';

// jsdom has no matchMedia; the app layout asks for it, so report a desktop viewport.
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: /min-width:\s*(\d+)/.test(query) ? true : false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}
