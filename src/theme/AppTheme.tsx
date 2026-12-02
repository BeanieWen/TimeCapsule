import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { ColorSchemeName, useColorScheme } from 'react-native';

export type ThemeColors = {
  background: string; surface: string; surfaceMuted: string; input: string;
  text: string; mutedText: string; border: string; primary: string;
  primaryForeground: string; danger: string; iconBackground: string;
};

const light: ThemeColors = { background:'#F7F6F2', surface:'#FFFFFF', surfaceMuted:'#EEF0F5', input:'#F3F5FA', text:'#262D42', mutedText:'#777D8C', border:'#D9DDE7', primary:'#465FA5', primaryForeground:'#FFFFFF', danger:'#B5414E', iconBackground:'#E9EBF3' };
const dark: ThemeColors = { background:'#171922', surface:'#232735', surfaceMuted:'#2D3242', input:'#2A2F3D', text:'#F4F6FC', mutedText:'#B8BFCE', border:'#454C60', primary:'#AFC0FF', primaryForeground:'#171922', danger:'#FF9DA8', iconBackground:'#353B4D' };

const ThemeContext = createContext<{ colors: ThemeColors; darkMode: boolean; toggleDarkMode: () => void }>({ colors: light, darkMode: false, toggleDarkMode: () => {} });

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [darkMode, setDarkMode] = useState(system === 'dark');
  useEffect(() => { void AsyncStorage.getItem('timecapsule.darkMode').then(value => { if (value !== null) setDarkMode(value === 'true'); }); }, []);
  const value = useMemo(() => ({ colors: darkMode ? dark : light, darkMode, toggleDarkMode: () => setDarkMode(value => { void AsyncStorage.setItem('timecapsule.darkMode', String(!value)); return !value; }) }), [darkMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() { return useContext(ThemeContext); }
