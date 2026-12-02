import AsyncStorage from '@react-native-async-storage/async-storage';
import { useContext, useEffect, useMemo, useState, createContext, type ReactNode } from 'react';
import { Platform } from 'react-native';

const THEME_KEY = 'timecapsule_dark_mode';

export type AppColors = {
  background: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  mutedText: string;
  border: string;
  iconBackground: string;
  input: string;
  primary: string;
  primaryForeground: string;
  danger: string;
  logoTint: string;
};

const lightColors: AppColors = {
  background: '#F7F6F2', surface: '#FFFFFF', surfaceMuted: '#E9EBF3', text: '#262D42',
  mutedText: '#777D8C', border: '#EEEEEE', iconBackground: '#E9EBF3', input: '#F0F1F5',
  primary: '#465FA5', primaryForeground: '#FFFFFF', danger: '#C94B55', logoTint: '#262D42',
};

const darkColors: AppColors = {
  background: '#202226', surface: '#2D3036', surfaceMuted: '#414650', text: '#FFFFFF',
  mutedText: '#C3C7D0', border: '#474B54', iconBackground: '#414650', input: '#383C44',
  primary: '#FFFFFF', primaryForeground: '#262D42', danger: '#FF8A92', logoTint: '#FFFFFF',
};

type ThemeValue = { darkMode: boolean; colors: AppColors; toggleDarkMode: () => void };
const ThemeContext = createContext<ThemeValue | null>(null);

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [darkMode, setDarkMode] = useState(false);
  const colors = useMemo(() => darkMode ? darkColors : lightColors, [darkMode]);

  useEffect(() => {
    void AsyncStorage.getItem(THEME_KEY).then(value => setDarkMode(value === 'true'));
  }, []);

  useEffect(() => {
    void AsyncStorage.setItem(THEME_KEY, String(darkMode));
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.body.style.backgroundColor = colors.background;
      document.body.style.color = colors.text;
    }
  }, [colors, darkMode]);

  const value = useMemo(() => ({ darkMode, colors, toggleDarkMode: () => setDarkMode(current => !current) }), [colors, darkMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useAppTheme must be used inside AppThemeProvider');
  return value;
}
