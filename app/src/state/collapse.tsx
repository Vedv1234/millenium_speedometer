import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { toggleKey, isCollapsed } from './collapseLogic';

/**
 * Persisted UI state for Stats cards: collapse, search query, and starred favorites
 * (rounds 31, 71). Cards self-register by title and read this context to decide whether
 * to render and how. Collapsed + starred sets survive restarts.
 */
const KEY = 'stats:collapsed';
const STAR_KEY = 'stats:starred';

interface Ctx {
  collapsed: string[];
  toggle: (key: string) => void;
  register: (key: string) => void;
  collapseAll: () => void;
  expandAll: () => void;
  isCollapsed: (key: string) => boolean;
  // round 71: search + favorites
  query: string;
  setQuery: (q: string) => void;
  starred: string[];
  toggleStar: (key: string) => void;
  isStarred: (key: string) => boolean;
  starredOnly: boolean;
  setStarredOnly: (v: boolean) => void;
}

const CollapseContext = createContext<Ctx>({
  collapsed: [], toggle: () => {}, register: () => {}, collapseAll: () => {}, expandAll: () => {}, isCollapsed: () => false,
  query: '', setQuery: () => {}, starred: [], toggleStar: () => {}, isStarred: () => false, starredOnly: false, setStarredOnly: () => {},
});

export function CollapseProvider({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [starred, setStarred] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [starredOnly, setStarredOnly] = useState(false);
  const known = useRef<Set<string>>(new Set());

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => { if (raw) try { setCollapsed(JSON.parse(raw)); } catch {} });
    AsyncStorage.getItem(STAR_KEY).then((raw) => { if (raw) try { setStarred(JSON.parse(raw)); } catch {} });
  }, []);

  const persist = useCallback((next: string[]) => {
    setCollapsed(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);
  const persistStar = useCallback((next: string[]) => {
    setStarred(next);
    AsyncStorage.setItem(STAR_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const value: Ctx = {
    collapsed,
    toggle: (key) => persist(toggleKey(collapsed, key)),
    register: (key) => { known.current.add(key); },
    collapseAll: () => persist(Array.from(known.current)),
    expandAll: () => persist([]),
    isCollapsed: (key) => isCollapsed(collapsed, key),
    query,
    setQuery,
    starred,
    toggleStar: (key) => persistStar(toggleKey(starred, key)),
    isStarred: (key) => isCollapsed(starred, key),
    starredOnly,
    setStarredOnly,
  };
  return <CollapseContext.Provider value={value}>{children}</CollapseContext.Provider>;
}

export function useCollapse(): Ctx {
  return useContext(CollapseContext);
}
