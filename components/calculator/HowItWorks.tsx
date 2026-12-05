import type { Messages } from '../../lib/i18n'

/** Explains the model: straight out-and-back, wind along the road, same power both ways. */
export default function HowItWorks({ t }: { t: Messages }) {
  const c = t.calculator
  return (
    <section aria-labelledby="calc-how" className="flex flex-col gap-5 rounded-[20px] border border-line bg-bg-alt p-5 sm:p-7">
      <h2 id="calc-how" className="m-0 text-xl font-extrabold [font-stretch:106%]">
        {c.howTitle}
      </h2>
      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,2fr)]">
        {/* Sketch: start → turn → start, wind blowing against the out leg */}
        <svg viewBox="0 0 320 150" role="img" aria-label={c.howTitle} className="w-full max-w-[360px]">
          <defs>
            <marker id="arrH" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="var(--head)" />
            </marker>
            <marker id="arrT" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="var(--tail)" />
            </marker>
            <marker id="arrW" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="var(--muted)" />
            </marker>
          </defs>
          {/* wind arrows, blowing from right to left */}
          {[20, 36].map((y) => (
            <line key={y} x1="290" y1={y} x2="200" y2={y} stroke="var(--muted)" strokeWidth="2.5" strokeLinecap="round" markerEnd="url(#arrW)" />
          ))}
          <text x="292" y="58" textAnchor="end" fontSize="13" fontWeight="600" fill="var(--muted)" fontFamily="var(--font-mono)">
            {c.howWind}
          </text>
          {/* out leg (headwind) */}
          <line x1="30" y1="82" x2="282" y2="82" stroke="var(--head)" strokeWidth="6" strokeLinecap="round" markerEnd="url(#arrH)" />
          <text x="30" y="72" fontSize="13" fontWeight="700" fill="var(--head)" fontFamily="var(--font-mono)">
            {c.howOut.toUpperCase()}
          </text>
          {/* back leg (tailwind) */}
          <line x1="282" y1="118" x2="30" y2="118" stroke="var(--tail)" strokeWidth="6" strokeLinecap="round" markerEnd="url(#arrT)" />
          <text x="282" y="142" textAnchor="end" fontSize="13" fontWeight="700" fill="var(--tail)" fontFamily="var(--font-mono)">
            {c.howBack.toUpperCase()}
          </text>
          <circle cx="22" cy="100" r="9" fill="var(--brand-strong)" />
          <text x="22" y="104.5" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">
            S
          </text>
        </svg>
        <ol className="m-0 grid list-none gap-4 p-0 md:grid-cols-3">
          {c.howSteps.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="pt-0.5 font-mono text-sm font-semibold text-brand-strong dark:text-brand">{String(i + 1).padStart(2, '0')}</span>
              <div className="flex flex-col gap-1">
                <h3 className="m-0 text-base font-extrabold">{s.title}</h3>
                <p className="m-0 text-[15px] leading-normal text-fg-2">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <p className="m-0 border-t border-line pt-4 text-[15px] leading-relaxed text-fg-2">{c.howNote}</p>
    </section>
  )
}
