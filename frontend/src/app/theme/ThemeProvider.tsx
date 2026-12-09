import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { CssBaseline, ThemeProvider as MuiThemeProvider, createTheme } from '@mui/material';

type ThemeMode = 'light' | 'dark';

interface ThemeModeContextValue {
  mode: ThemeMode;
  toggleMode: () => void;
}

const ThemeModeContext = createContext<ThemeModeContextValue | undefined>(undefined);

const STORAGE_KEY = 'theme-mode';

function getInitialMode(): ThemeMode {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === 'light' || stored === 'dark') return stored;

  // Light is the product default; a user who has explicitly chosen dark keeps it.
  return 'light';
}

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(getInitialMode);

  const toggleMode = () => {
    setMode((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      localStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  };

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: { main: '#2563eb' },
          secondary: { main: '#0f766e' },
          success: { main: mode === 'dark' ? '#22c55e' : '#16a34a' },
          warning: { main: mode === 'dark' ? '#f59e0b' : '#d97706' },
          error: { main: mode === 'dark' ? '#f87171' : '#dc2626' },
          ...(mode === 'light'
            ? {
                text: { primary: '#111827', secondary: '#64748b' },
                divider: '#e5e7eb',
              }
            : {}),
          // A flat near-black (dark) or stark-white (light) neutral reads as
          // dull/unfinished — a subtle blue-slate tint in both modes keeps
          // the canvas feeling intentional and ties it to the brand blue.
          // In light mode the canvas is a touch darker than card surfaces so
          // cards read as elevated, mirroring dark mode's own relationship.
          background:
            mode === 'dark'
              ? { default: '#0f172a', paper: '#182338' }
              : { default: '#f8fafc', paper: '#ffffff' },
        },
        shape: { borderRadius: 10 },
        typography: {
          fontFamily:
            'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          // Restrained scale: no oversized headings, consistent weights.
          h5: { fontSize: '1.25rem', fontWeight: 700, lineHeight: 1.3 },
          h6: { fontSize: '1.0625rem', fontWeight: 650, lineHeight: 1.35 },
          subtitle1: { fontSize: '0.9375rem', fontWeight: 600 },
          body2: { fontSize: '0.875rem', lineHeight: 1.5 },
          button: { fontWeight: 600 },
        },
        components: {
          MuiButton: {
            styleOverrides: {
              root: { textTransform: 'none', fontWeight: 600, borderRadius: 10 },
            },
          },
          MuiCard: {
            defaultProps: { elevation: 0 },
            styleOverrides: {
              root: ({ theme: t }) => ({
                borderRadius: 12,
                border: `1px solid ${t.palette.divider}`,
                boxShadow:
                  t.palette.mode === 'dark'
                    ? '0 1px 2px rgba(0,0,0,0.24), 0 8px 24px rgba(0,0,0,0.28)'
                    : '0 1px 2px rgba(15,23,42,0.04), 0 8px 24px rgba(15,23,42,0.06)',
              }),
            },
          },
          MuiPaper: {
            styleOverrides: {
              rounded: { borderRadius: 12 },
            },
          },
          MuiChip: {
            styleOverrides: {
              root: { borderRadius: 8, fontWeight: 600 },
            },
          },
        },
      }),
    [mode],
  );

  return (
    <ThemeModeContext.Provider value={{ mode, toggleMode }}>
      <MuiThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </MuiThemeProvider>
    </ThemeModeContext.Provider>
  );
}

export function useThemeMode(): ThemeModeContextValue {
  const ctx = useContext(ThemeModeContext);
  if (!ctx) throw new Error('useThemeMode must be used within AppThemeProvider');
  return ctx;
}
