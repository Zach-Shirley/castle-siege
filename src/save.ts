// Progress and settings, kept in this browser only.
import type { EngineType, Params } from './sim/engines.ts';
/** men and far came later, so older saves do not have them. */
export interface Record_ { stars: number; shots: number; cost: number; men?: number; far?: number; /** Which build of the castle this was won on; missing means the first. */ rev?: number }
export interface Design { type: EngineType; params: Params; ammo: string }
export interface MyCastle { name: string; code: string; best: number }
export interface Save { v: 1; levels: Record<string, Record_>; mute: boolean; volume: number; reduce: boolean; slowHits: boolean; low: boolean | null; last: Partial<Record<EngineType, Params>>; castles: MyCastle[]; seen: string[] }
/** Puts a win into the book. A castle rebuilt since the old win keeps the old line until the new one earns as many stars; the two are never mixed. */
export function better(o: Record_ | undefined, n: Record_): Record_ {
  const men = Math.max(n.men ?? 0, o?.men ?? 0), far = Math.max(n.far ?? 0, o?.far ?? 0); if (!o) return n;
  if (o.rev !== n.rev) return n.stars >= o.stars ? { ...n, men, far } : { ...o, men, far };
  return { ...n, stars: Math.max(n.stars, o.stars), shots: Math.min(n.shots, o.shots), cost: Math.min(n.cost, o.cost), men, far };
}
const KEY = 'castle-siege.save';
const fresh = (): Save => ({ v: 1, levels: {}, mute: false, volume: 0.7, reduce: matchMedia('(prefers-reduced-motion: reduce)').matches, slowHits: true, low: null, last: {}, castles: [], seen: [] });
export function load(): Save { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Save | null; if (s && s.v === 1) return { ...fresh(), ...s }; } catch { /* unreadable save: start again */ } return fresh(); }
export function store(s: Save): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window */ } }
