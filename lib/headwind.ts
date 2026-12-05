// Headwind calculator – physics model (see Briefing "Headwind Calculator").
// Pure functions, no DOM: used by the page and by the unit tests.
//
// The rider holds the same power out and back as in still air. Out leg is a
// pure headwind, back leg a pure tailwind, flat road.
//
//   P(v, w) = Crr·m·g·v + ½·ρ·CdA·(v + w)·|v + w|·v
//   v = ground speed (m/s), w = headwind (m/s, tailwind negative)

export const RHO = 1.2 // air density kg/m³
export const G = 9.81
export const CRR = 0.005

export const POSITIONS = ['aero', 'drops', 'hoods', 'gravel'] as const
export type Position = (typeof POSITIONS)[number]

export const CDA: Record<Position, number> = {
  aero: 0.25,
  drops: 0.32,
  hoods: 0.38,
  gravel: 0.45,
}

export type Inputs = {
  distanceKm: number // total, out + back
  calmKmh: number // speed in still air
  windKmh: number // wind at rider height
  position: Position
  massKg: number // rider + bike
}

export const DEFAULTS: Inputs = { distanceKm: 40, calmKmh: 30, windKmh: 20, position: 'hoods', massKg: 85 }

/** Allowed ranges (metric) – used for sliders and to clamp URL parameters. */
export const LIMITS = {
  distanceKm: { min: 5, max: 300 },
  calmKmh: { min: 15, max: 45 },
  windKmh: { min: 0, max: 50 },
  massKg: { min: 50, max: 150 },
} as const

export function power(v: number, w: number, cda: number, massKg: number): number {
  const air = v + w
  return CRR * massKg * G * v + 0.5 * RHO * cda * air * Math.abs(air) * v
}

/** Ground speed (m/s) at which the rider needs `targetW` watts against headwind `w` (m/s). Bisection 0.5–30 m/s. */
export function solveSpeed(targetW: number, w: number, cda: number, massKg: number): number {
  let lo = 0.5
  let hi = 30
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (power(mid, w, cda, massKg) < targetW) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

export type Result = {
  watts: number // power held on both legs
  outKmh: number // speed into the headwind
  backKmh: number // speed with the tailwind
  outMin: number
  backMin: number
  calmMin: number // whole ride in still air
  lossMin: number // extra time caused by the wind
}

export function calculate(i: Inputs): Result {
  const cda = CDA[i.position]
  const vCalm = i.calmKmh / 3.6
  const w = i.windKmh / 3.6
  const p0 = power(vCalm, 0, cda, i.massKg)
  const vOut = w === 0 ? vCalm : solveSpeed(p0, w, cda, i.massKg)
  const vBack = w === 0 ? vCalm : solveSpeed(p0, -w, cda, i.massKg)
  const half = (i.distanceKm * 1000) / 2
  const outMin = half / vOut / 60
  const backMin = half / vBack / 60
  const calmMin = (i.distanceKm * 1000) / vCalm / 60
  return {
    watts: p0,
    outKmh: vOut * 3.6,
    backKmh: vBack * 3.6,
    outMin,
    backMin,
    calmMin,
    lossMin: outMin + backMin - calmMin,
  }
}

/* ---------- Units ---------- */

export type Units = 'metric' | 'imperial'
export const KM_PER_MI = 1.609344
export const KG_PER_LB = 0.45359237

export const toDisplay = {
  distance: (km: number, u: Units) => (u === 'metric' ? km : km / KM_PER_MI),
  speed: (kmh: number, u: Units) => (u === 'metric' ? kmh : kmh / KM_PER_MI),
  mass: (kg: number, u: Units) => (u === 'metric' ? kg : kg / KG_PER_LB),
}
export const fromDisplay = {
  distance: (x: number, u: Units) => (u === 'metric' ? x : x * KM_PER_MI),
  speed: (x: number, u: Units) => (u === 'metric' ? x : x * KM_PER_MI),
  mass: (x: number, u: Units) => (u === 'metric' ? x : x * KG_PER_LB),
}

/* ---------- Shareable URL parameters (?d=40&v=30&w=20&p=hoods&m=85) ---------- */

const clamp = (x: number, lim: { min: number; max: number }) => Math.min(lim.max, Math.max(lim.min, x))

export function fromQuery(q: URLSearchParams): Inputs {
  const num = (key: string, fallback: number) => {
    const raw = q.get(key)
    const n = raw === null || raw === '' ? NaN : Number(raw)
    return Number.isFinite(n) ? n : fallback
  }
  const p = q.get('p')
  return {
    distanceKm: clamp(num('d', DEFAULTS.distanceKm), LIMITS.distanceKm),
    calmKmh: clamp(num('v', DEFAULTS.calmKmh), LIMITS.calmKmh),
    windKmh: clamp(num('w', DEFAULTS.windKmh), LIMITS.windKmh),
    position: (POSITIONS as readonly string[]).includes(p ?? '') ? (p as Position) : DEFAULTS.position,
    massKg: clamp(num('m', DEFAULTS.massKg), LIMITS.massKg),
  }
}

export function toQuery(i: Inputs): string {
  const r = (x: number) => String(Math.round(x * 10) / 10)
  const q = new URLSearchParams({ d: r(i.distanceKm), v: r(i.calmKmh), w: r(i.windKmh), p: i.position })
  if (Math.round(i.massKg) !== DEFAULTS.massKg) q.set('m', r(i.massKg))
  return q.toString()
}
