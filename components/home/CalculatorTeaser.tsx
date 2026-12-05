import Link from 'next/link'
import { calculatorPath, type Lang, type Messages } from '../../lib/i18n'
import { Icon } from '../site/ui'

/** Startseiten-Teaser für den Gegenwind-Rechner (Wind-Mythen). */
export default function CalculatorTeaser({ t, lang }: { t: Messages; lang: Lang }) {
  const c = t.calculator
  return (
    <section className="pb-12 sm:pb-[clamp(56px,7vw,96px)]">
      <div className="wrap">
        <div className="grid items-center gap-6 rounded-[22px] border border-line bg-surface p-6 sm:rounded-[28px] sm:p-[clamp(28px,5vw,56px)] md:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col gap-3.5">
            <span className="eyebrow !text-brand-strong dark:!text-brand">{c.teaserEyebrow}</span>
            <h2 className="h2">{c.teaserTitle}</h2>
            <p className="lead max-w-[52ch]">{c.teaserText}</p>
            <Link href={calculatorPath(lang)} className="btn btn-primary mt-2 self-start">
              {c.teaserCta}
              <Icon name="arrow" />
            </Link>
          </div>
          <div aria-hidden="true" className="flex flex-col gap-3 rounded-2xl bg-navy p-5 text-[#f1f5f9]">
            <span className="font-mono text-6xl font-semibold leading-none tracking-[-0.04em]">
              +10 <span className="text-2xl text-[#a9bcd8]">{c.min}</span>
            </span>
            <span className="text-lg font-extrabold">{c.tagline}</span>
            <span className="h-3 w-full rounded-full bg-[#e5453c]" />
            <span className="h-3 w-[44%] rounded-full bg-[#2fbf6e]" />
          </div>
        </div>
      </div>
    </section>
  )
}
