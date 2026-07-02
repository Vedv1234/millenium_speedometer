import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { toggleKey, isCollapsed } from './collapseLogic';

/**
 * Search + persisted collapse state for the Settings screen's sections (round 72).
 * Mirrors the Stats card context so the long Settings list is navigable.
 */
const KEY = 'settings:collapsed';

interface Ctx {
  query: string;
  setQuery: (q: string) => void;
  collapsed: string[];
  toggle: (key: string) => void;
  register: (key: string) => void;
  collapseAll: () => void;
  expandAll: () => void;
  isCollapsed: (key: string) => boolean;
}

const SettingsUiContext = createContext<Ctx>({
  query: '', setQuery: () => {}, collapsed: [], toggle: () => {}, register: () => {}, collapseAll: () => {}, expandAll: () => {}, isCollapsed: () => false,
});

export function SettingsUiProvider({ children }: { children: React.ReactNode }) {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const known = useRef<Set<string>>(new Set());

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => { if (raw) try { setCollapsed(JSON.parse(raw)); } catch {} });
  }, []);

  const persist = useCallback((next: string[]) => {
    setCollapsed(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const value: Ctx = {
    query,
    setQuery,
    collapsed,
    toggle: (key) => persist(toggleKey(collapsed, key)),
    register: (key) => { known.current.add(key); },
    collapseAll: () => persist(Array.from(known.current)),
    expandAll: () => persist([]),
    isCollapsed: (key) => isCollapsed(collapsed, key),
  };
  return <SettingsUiContext.Provider value={value}>{children}</SettingsUiContext.Provider>;
}

export function useSettingsUi(): Ctx {
  return useContext(SettingsUiContext);
}
