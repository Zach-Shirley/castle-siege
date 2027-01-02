// Progress and settings, kept in this browser only.
import type { EngineType, Params } from './sim/engines.ts';
/** men and far came later, so older saves do not have them. */
export interface Record_ { stars: number; shots: number; cost: number; men?: number; far?: number; /** Which build of the castle this was won on; missing means the first. */ rev?: number }
export interface Design { type: EngineType; params: Params; ammo: string }
export interface MyCastle { name: string; code: string; best: number }
export interface Save { v: 1; levels: Record<string, Record_>; mute: boolean; volume: number; reduce: boolean; slowHits: boolean; low: boolean | null; last: Partial<Record<EngineType, Params>>; castles: MyCastle[]; seen: string[] }
const KEY = 'castle-siege.save';
const fresh = (): Save => ({ v: 1, levels: {}, mute: false, volume: 0.7, reduce: matchMedia('(prefers-reduced-motion: reduce)').matches, slowHits: true, low: null, last: {}, castles: [], seen: [] });
export function load(): Save { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Save | null; if (s && s.v === 1) return { ...fresh(), ...s }; } catch { /* unreadable save: start again */ } return fresh(); }
export function store(s: Save): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window */ } }
