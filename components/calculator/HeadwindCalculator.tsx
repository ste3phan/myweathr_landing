import { useEffect, useMemo, useRef, useState } from 'react'
import { site } from '../../site.config'
import type { Lang, Messages } from '../../lib/i18n'
import {
  calculate,
  CDA,
  DEFAULTS,
  fromDisplay,
  fromQuery,
  LIMITS,
  POSITIONS,
  toDisplay,
  toQuery,
  type Inputs,
  type Position,
  type Units,
} from '../../lib/headwind'
import { track } from '../../lib/track'
import { tx } from '../site/ui'
import { canvasToBlob, drawCard, type CardFormat } from './shareCard'

const UNITS_KEY = 'mw-units'
const UTM = 'utm_source=calculator&utm_medium=web&utm_campaign=wind_myths'

type Kind = 'distance' | 'speed' | 'mass'
const UNIT_LABEL: Record<Kind, Record<Units, string>> = {
  distance: { metric: 'km', imperial: 'mi' },
  speed: { metric: 'km/h', imperial: 'mph' },
  mass: { metric: 'kg', imperial: 'lb' },
}

function fmt(n: number, lang: Lang, digits = 1) {
  return new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(n)
}

/** 62.4 → "62 min", 75 → "1:15 h" */
function fmtDuration(min: number, t: Messages) {
  const m = Math.round(min)
  if (m < 60) return `${m} ${t.calculator.min}`
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h`
}

function Field({
  id,
  label,
  kind,
  metric,
  limits,
  step,
  units,
  lang,
  onChange,
}: {
  id: string
  label: string
  kind: Kind
  metric: number
  limits: { min: number; max: number }
  step: number
  units: Units
  lang: Lang
  onChange: (metric: number) => void
}) {
  const show = (x: number) => toDisplay[kind](x, units)
  const min = Math.floor(show(limits.min))
  const max = Math.ceil(show(limits.max))
  const value = Math.round(show(metric) / step) * step
  const [draft, setDraft] = useState<string | null>(null)
  const commit = (x: number) => onChange(Math.min(limits.max, Math.max(limits.min, fromDisplay[kind](x, units))))
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[15px] font-semibold text-fg">
          {label}
        </label>
        <span className="flex items-baseline gap-1.5">
          <input
            id={`${id}-n`}
            aria-label={`${label} (${UNIT_LABEL[kind][units]})`}
            type="number"
            inputMode="decimal"
            min={min}
            max={max}
            step={step}
            value={draft ?? String(value)}
            onChange={(e) => {
              setDraft(e.target.value)
              const n = Number(e.target.value.replace(',', '.'))
              if (e.target.value !== '' && Number.isFinite(n) && n >= min && n <= max) commit(n)
            }}
            onBlur={() => {
              if (draft !== null) {
                const n = Number(draft.replace(',', '.'))
                if (Number.isFinite(n) && draft !== '') commit(n)
                setDraft(null)
              }
            }}
            className="w-[76px] rounded-lg border border-line bg-surface px-2 py-1.5 text-right font-mono text-base font-semibold text-fg"
          />
          <span className="w-10 text-sm text-muted">{UNIT_LABEL[kind][units]}</span>
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          setDraft(null)
          commit(Number(e.target.value))
        }}
        className="calc-range w-full"
        aria-valuetext={`${fmt(value, lang)} ${UNIT_LABEL[kind][units]}`}
      />
    </div>
  )
}

export default function HeadwindCalculator({ lang, t, path }: { lang: Lang; t: Messages; path: string }) {
  const c = t.calculator
  const [inputs, setInputs] = useState<Inputs>(DEFAULTS)
  const [units, setUnits] = useState<Units>('metric')
  const [format, setFormat] = useState<CardFormat>('feed')
  const [status, setStatus] = useState<string>('')
  const [busy, setBusy] = useState(false)
  const [ctaHref, setCtaHref] = useState(`${site.webAppUrl}/?${UTM}`)
  const ready = useRef(false)
  const inputsRef = useRef<HTMLElement>(null)
  const resultRef = useRef<HTMLDivElement>(null) // the big number
  const [showBar, setShowBar] = useState(false)

  // Mobile result bar: visible while the inputs are on screen but the result card is not
  useEffect(() => {
    const inputs = inputsRef.current
    const result = resultRef.current
    if (!inputs || !result || typeof IntersectionObserver === 'undefined') return
    const seen = { inputs: false, result: false }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === inputs) seen.inputs = e.isIntersecting
        if (e.target === result) seen.result = e.isIntersecting
      }
      setShowBar(seen.inputs && !seen.result)
    })
    io.observe(inputs)
    io.observe(result)
    return () => io.disconnect()
  }, [])

  // Read shared link parameters + remembered units after mount (keeps static HTML = defaults)
  useEffect(() => {
    setInputs(fromQuery(new URLSearchParams(window.location.search)))
    try {
      if (localStorage.getItem(UNITS_KEY) === 'imperial') setUnits('imperial')
    } catch {
      /* ignore */
    }
    const ua = navigator.userAgent
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
    setCtaHref(ios ? `${site.appStoreUrl}?${UTM}` : `${site.webAppUrl}/?${UTM}`)
    ready.current = true
  }, [])

  const update = (patch: Partial<Inputs>) => {
    setInputs((prev) => {
      const next = { ...prev, ...patch }
      try {
        window.history.replaceState(null, '', `${path}?${toQuery(next)}`)
      } catch {
        /* ignore */
      }
      return next
    })
    setStatus('')
    if (ready.current) track('calculator-used', { once: true })
  }

  const switchUnits = (u: Units) => {
    setUnits(u)
    try {
      localStorage.setItem(UNITS_KEY, u)
    } catch {
      /* ignore */
    }
  }

  const r = useMemo(() => calculate(inputs), [inputs])
  const speed = (kmh: number) => `${fmt(toDisplay.speed(kmh, units), lang)} ${UNIT_LABEL.speed[units]}`
  const dist = `${fmt(toDisplay.distance(inputs.distanceKm, units), lang, 0)} ${UNIT_LABEL.distance[units]}`
  const lossText = r.lossMin < 0.05 ? '0' : fmt(r.lossMin, lang, r.lossMin < 10 ? 1 : 0)
  const max = Math.max(r.outMin, r.backMin)
  const calmHalf = r.calmMin / 2
  const shareUrl = () => `${window.location.origin}${path}?${toQuery(inputs)}`

  const share = async () => {
    setBusy(true)
    setStatus(c.sharing)
    try {
      const canvas = await drawCard(
        {
          eyebrow: c.cardEyebrow,
          loss: `+${lossText}`,
          unit: c.min,
          tagline: c.tagline,
          out: { label: c.outLeg, value: `${speed(r.outKmh)} · ${fmtDuration(r.outMin, t)}`, minutes: r.outMin },
          back: { label: c.backLeg, value: `${speed(r.backKmh)} · ${fmtDuration(r.backMin, t)}`, minutes: r.backMin },
          calm: { label: `${c.calmLeg}: ${fmtDuration(calmHalf, t)}`, minutes: calmHalf },
          inputs: `${dist} · ${speed(inputs.calmKmh)} · ${c.wind.split(' ')[0]} ${speed(inputs.windKmh)} · ${c.positions[inputs.position]}`,
          url: `${site.domain}${path.replace(/\/$/, '')}`,
        },
        format,
        site.icon
      )
      const blob = await canvasToBlob(canvas)
      const file = new File([blob], `myweathr-headwind-${lossText}min.png`, { type: 'image/png' })
      const url = shareUrl()
      const text = c.shareText.replace('{loss}', lossText).replace('{dist}', dist)
      track('calculator-shared', { label: format })
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        // No separate `url`: many share targets then send only the link and drop the image.
        await navigator.share({ files: [file], text: `${text} ${url}` })
        setStatus(c.shared)
      } else {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = file.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 2000)
        try {
          await navigator.clipboard.writeText(url)
        } catch {
          /* clipboard not allowed – image is still saved */
        }
        setStatus(c.downloaded)
      }
    } catch (e) {
      setStatus((e as Error)?.name === 'AbortError' ? '' : c.downloaded)
    } finally {
      setBusy(false)
    }
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl())
      setStatus(c.linkCopied)
    } catch {
      setStatus('')
    }
  }

  const Bar = ({ label, kmh, min, color }: { label: string; kmh: number; min: number; color: string }) => (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-[15px]">
        <span className="font-semibold text-fg">{label}</span>
        <span className="font-mono text-fg-2">
          {speed(kmh)} · <strong className="text-fg">{fmtDuration(min, t)}</strong>
        </span>
      </div>
      <div className="relative h-4 rounded-full bg-surface-2">
        <div className="h-4 rounded-full transition-[width] duration-300" style={{ width: `${(min / max) * 100}%`, background: color }} />
        <span
          aria-hidden="true"
          className="absolute -bottom-1 -top-1 w-0.5 rounded opacity-60"
          style={{ left: `${(calmHalf / max) * 100}%`, background: 'var(--fg)' }}
          title={c.calmLeg}
        />
      </div>
    </div>
  )

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-8">
      {/* Inputs */}
      <section ref={inputsRef} aria-labelledby="calc-inputs" className="card flex flex-col gap-6 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="calc-inputs" className="m-0 text-xl font-extrabold">
            {c.inputs}
          </h2>
          <div role="group" aria-label={c.units} className="flex gap-1 rounded-xl bg-surface-2 p-1">
            {(['metric', 'imperial'] as const).map((u) => (
              <button key={u} type="button" className="seg !min-h-[36px] !px-3 !text-sm" aria-pressed={units === u} onClick={() => switchUnits(u)}>
                {c[u]}
              </button>
            ))}
          </div>
        </div>
        <Field id="d" label={c.distance} kind="distance" metric={inputs.distanceKm} limits={LIMITS.distanceKm} step={1} units={units} lang={lang} onChange={(x) => update({ distanceKm: x })} />
        <Field id="v" label={c.calmSpeed} kind="speed" metric={inputs.calmKmh} limits={LIMITS.calmKmh} step={0.5} units={units} lang={lang} onChange={(x) => update({ calmKmh: x })} />
        <Field id="w" label={c.wind} kind="speed" metric={inputs.windKmh} limits={LIMITS.windKmh} step={1} units={units} lang={lang} onChange={(x) => update({ windKmh: x })} />
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 p-0 text-[15px] font-semibold text-fg">{c.position}</legend>
          <div className="grid grid-cols-2 gap-2">
            {POSITIONS.map((p: Position) => (
              <label
                key={p}
                className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border px-3 text-center text-sm font-semibold transition-colors ${
                  inputs.position === p ? 'border-brand-strong bg-brand-strong text-white' : 'border-line text-fg-2 hover:border-fg-2'
                }`}
              >
                <input type="radio" name="position" value={p} checked={inputs.position === p} onChange={() => update({ position: p })} className="sr-only" />
                {c.positions[p]}
              </label>
            ))}
          </div>
        </fieldset>
        <details className="rounded-xl border border-line px-4 py-1">
          <summary className="flex min-h-[44px] items-center justify-between text-[15px] font-semibold text-fg-2">
            {c.advanced}
            <svg className="icon chev" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </summary>
          <div className="pb-4 pt-2">
            <Field id="m" label={c.mass} kind="mass" metric={inputs.massKg} limits={LIMITS.massKg} step={1} units={units} lang={lang} onChange={(x) => update({ massKg: x })} />
          </div>
        </details>
      </section>

      {/* Result */}
      <section aria-labelledby="calc-result" aria-live="polite" className="flex flex-col gap-5 rounded-[20px] bg-navy p-5 text-[#f1f5f9] sm:p-7">
        <h2 id="calc-result" className="label !text-[#7fd6e6]">
          {c.resultLabel}
        </h2>
        <div ref={resultRef} className="-mt-2 flex items-baseline gap-3">
          <span className="font-mono text-[clamp(64px,12vw,112px)] font-semibold leading-none tracking-[-0.04em]">+{lossText}</span>
          <span className="text-2xl font-bold text-[#a9bcd8]">{c.min}</span>
        </div>
        <p className="m-0 text-[clamp(22px,2.4vw,30px)] font-extrabold leading-tight [font-stretch:106%]">
          {r.lossMin < 0.05 ? c.noLoss : c.tagline}
        </p>
        <div className="flex flex-col gap-4 rounded-2xl bg-white/5 p-4 [--surface-2:rgba(255,255,255,.1)] [--fg-2:#cbd5e1] [--fg:#f8fafc]">
          <Bar label={c.outLeg} kmh={r.outKmh} min={r.outMin} color="#e5453c" />
          <Bar label={c.backLeg} kmh={r.backKmh} min={r.backMin} color="#2fbf6e" />
          <p className="m-0 flex items-center gap-2 text-[13px] text-[#a9bcd8]">
            <span className="inline-block h-3 w-0.5 rounded bg-[#f8fafc]/60" aria-hidden="true" />
            {c.calmLeg}: {fmtDuration(calmHalf, t)} · {speed(inputs.calmKmh)}
          </p>
        </div>
        <p className="m-0 text-[15px] leading-relaxed text-[#cbd5e1]">{c.explain}</p>

        <div className="flex flex-col gap-3 border-t border-white/10 pt-4">
          <span className="label !text-[#a9bcd8]">{c.shareTitle}</span>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label={c.shareTitle} className="flex gap-1 rounded-xl bg-white/10 p-1">
              {(['feed', 'story'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={format === f}
                  onClick={() => setFormat(f)}
                  className={`min-h-[36px] rounded-lg px-3 text-sm font-semibold ${format === f ? 'bg-white text-navy' : 'text-[#cbd5e1]'}`}
                >
                  {f === 'feed' ? c.shareFeed : c.shareStory}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-white !min-h-[44px]" onClick={share} disabled={busy}>
              {c.share}
            </button>
            <button type="button" className="btn !min-h-[44px] border-white/20 text-[#f1f5f9] hover:border-white/50" onClick={copyLink}>
              {c.copyLink}
            </button>
          </div>
          <p className="m-0 min-h-[1.5em] text-sm text-[#7fd6e6]" role="status">
            {status}
          </p>
        </div>
      </section>

      {/* Assumptions + note */}
      <div className="flex flex-col gap-2 text-sm leading-relaxed text-muted lg:col-span-2">
        <p className="m-0">
          {c.assumptions.replace('{watts}', String(Math.round(r.watts))).replace('{cda}', fmt(CDA[inputs.position], lang, 2))}
        </p>
        <p className="m-0">{tx(c.windNote)}</p>
      </div>

      {/* CTA */}
      <div className="flex flex-wrap items-center justify-between gap-5 rounded-[20px] border border-line bg-surface p-5 sm:p-7 lg:col-span-2">
        <div className="flex max-w-[620px] flex-col gap-1.5">
          <p className="m-0 text-xl font-extrabold [font-stretch:106%]">{c.ctaTitle}</p>
          <p className="m-0 text-[17px] leading-normal text-fg-2">{c.ctaText}</p>
        </div>
        <a className="btn btn-primary" href={ctaHref} onClick={() => track('calculator-cta')}>
          {tx(c.ctaButton)} →
        </a>
      </div>

      {/* Mobile: live result at the bottom while the inputs are on screen and the result card is not */}
      <div
        aria-hidden="true"
        className={`fixed inset-x-3 bottom-3 z-30 flex items-center justify-between gap-3 rounded-2xl bg-navy px-4 py-3 text-[#f1f5f9] shadow-[0_8px_30px_rgba(0,0,0,.35)] transition-[opacity,transform] duration-200 lg:hidden ${
          showBar ? 'opacity-100' : 'pointer-events-none translate-y-4 opacity-0'
        }`}
      >
        <span className="text-sm font-semibold text-[#a9bcd8]">{c.resultLabel}</span>
        <span className="font-mono text-2xl font-semibold">
          +{lossText} <span className="text-base text-[#a9bcd8]">{c.min}</span>
        </span>
      </div>
    </div>
  )
}
