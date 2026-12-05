// Run: npm test   (node --test with built-in TypeScript stripping)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calculate, DEFAULTS, fromQuery, toQuery, power, CDA } from '../lib/headwind.ts'

const near = (actual: number, expected: number, tol = 0.1, label = '') =>
  assert.ok(Math.abs(actual - expected) <= tol, `${label}: expected ${expected} ±${tol}, got ${actual.toFixed(3)}`)

// Reference values from the briefing: hoods (CdA 0.38), 85 kg, Crr 0.005, 40 km, 30 km/h → P0 ≈ 167 W
const REF = [
  { wind: 10, out: 24.2, back: 36.4, tOut: 49.5, tBack: 32.9, loss: 2.5 },
  { wind: 15, out: 21.6, back: 39.9, tOut: 55.5, tBack: 30.1, loss: 5.6 },
  { wind: 20, out: 19.2, back: 43.4, tOut: 62.4, tBack: 27.6, loss: 10.1 },
  { wind: 25, out: 17.0, back: 47.1, tOut: 70.5, tBack: 25.5, loss: 16.0 },
]

test('power in still air ≈ 167 W (reference setup)', () => {
  near(power(30 / 3.6, 0, CDA.hoods, 85), 167, 0.5, 'P0')
})

for (const r of REF) {
  test(`reference ${r.wind} km/h wind`, () => {
    const res = calculate({ ...DEFAULTS, windKmh: r.wind })
    near(res.outKmh, r.out, 0.1, 'v out')
    near(res.backKmh, r.back, 0.1, 'v back')
    near(res.outMin, r.tOut, 0.1, 't out')
    near(res.backMin, r.tBack, 0.1, 't back')
    near(res.lossMin, r.loss, 0.1, 'loss')
  })
}

test('no wind → no time lost', () => {
  const res = calculate({ ...DEFAULTS, windKmh: 0 })
  near(res.lossMin, 0, 1e-9, 'loss')
  near(res.outKmh, 30, 1e-9, 'v out')
})

test('wind never evens out: loss > 0 for every position and wind', () => {
  for (const position of ['aero', 'drops', 'hoods', 'gravel'] as const) {
    for (const windKmh of [5, 20, 50]) {
      assert.ok(calculate({ ...DEFAULTS, position, windKmh }).lossMin > 0, `${position} ${windKmh}`)
    }
  }
})

test('extreme corner: strong tailwind faster than the rider still solves', () => {
  const res = calculate({ distanceKm: 40, calmKmh: 15, windKmh: 50, position: 'gravel', massKg: 150 })
  assert.ok(Number.isFinite(res.backKmh) && res.backKmh > 15)
  assert.ok(Number.isFinite(res.outKmh) && res.outKmh > 0)
})

test('URL parameters round-trip and clamp', () => {
  const i = fromQuery(new URLSearchParams(toQuery({ distanceKm: 60, calmKmh: 32, windKmh: 25, position: 'aero', massKg: 72 })))
  assert.deepEqual(i, { distanceKm: 60, calmKmh: 32, windKmh: 25, position: 'aero', massKg: 72 })
  const bad = fromQuery(new URLSearchParams('d=9999&v=abc&w=-5&p=sofa'))
  assert.deepEqual(bad, { ...DEFAULTS, distanceKm: 300, windKmh: 0 })
})

test('calculator slugs in locales match the sitemap generator', async () => {
  const { readFileSync } = await import('node:fs')
  const en = (await import('../locales/en.ts')).default
  const de = (await import('../locales/de.ts')).default
  const script = readFileSync(new URL('../scripts/generate-static-files.mjs', import.meta.url), 'utf8')
  assert.ok(script.includes(`en: '${en.calculator.slug}'`), 'en slug')
  assert.ok(script.includes(`de: '${de.calculator.slug}'`), 'de slug')
})
