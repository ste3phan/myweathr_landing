import type { GetStaticPaths, GetStaticProps } from 'next'
import { site } from '../../site.config'
import { AVAILABLE_LANGS, calculatorPath, getMessages, type Alternates, type Lang } from '../../lib/i18n'
import { getChrome, type Chrome } from '../../lib/content'
import Layout from '../../components/site/Layout'
import Seo from '../../components/site/Seo'
import { Breadcrumb } from '../../components/site/PageBits'
import { Icon, tx } from '../../components/site/ui'
import HeadwindCalculator from '../../components/calculator/HeadwindCalculator'
import HowItWorks from '../../components/calculator/HowItWorks'

// Free tools. Today: the headwind calculator at /en/headwind-calculator/ and /de/gegenwind-rechner/.
// The slug per language lives in locales/<lang>.ts → calculator.slug.

type Props = { lang: Lang; chrome: Chrome }

export default function ToolPage({ lang, chrome }: Props) {
  const t = getMessages(lang)
  const c = t.calculator
  const path = calculatorPath(lang)
  const alternates = Object.fromEntries(AVAILABLE_LANGS.map((l) => [l, calculatorPath(l)])) as Alternates
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: c.title,
      url: site.url + path,
      applicationCategory: 'SportsApplication',
      operatingSystem: 'Any (web browser)',
      offers: { '@type': 'Offer', price: '0', priceCurrency: lang === 'de' ? 'EUR' : 'USD' },
      description: tx(c.metaDescription),
      publisher: { '@type': 'Organization', name: site.name, url: site.url },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: c.faq.map((f) => ({ '@type': 'Question', name: tx(f.q), acceptedAnswer: { '@type': 'Answer', text: tx(f.a) } })),
    },
  ]
  return (
    <Layout lang={lang} t={t} chrome={chrome} alternates={alternates} current="features">
      <Seo
        lang={lang}
        title={tx(c.metaTitle)}
        description={tx(c.metaDescription)}
        path={path}
        alternates={alternates}
        image={`/images/og/headwind-calculator-${lang}.png`}
        imageAlt={c.title}
        jsonLd={jsonLd}
      />
      <section className="pb-12 pt-6 sm:pb-[clamp(48px,6vw,88px)] sm:pt-[clamp(32px,5vw,56px)]">
        <div className="wrap flex flex-col gap-6 sm:gap-8">
          <Breadcrumb
            label={t.useCase.breadcrumb}
            items={[
              { href: `/${lang}/`, label: t.nav.home },
              { href: `/${lang}/#features`, label: t.nav.features },
              { label: c.title },
            ]}
          />
          <div className="flex max-w-[760px] flex-col gap-4">
            <span className="eyebrow !text-brand-strong dark:!text-brand">{c.eyebrow}</span>
            <h1 className="h1-page">{c.title}</h1>
            <p className="lead">{c.intro}</p>
            <a href="#calc-how" className="link self-start text-[15px] font-semibold">
              {c.howTitle} ↓
            </a>
          </div>
          <HeadwindCalculator lang={lang} t={t} path={path} />
          <HowItWorks t={t} />
        </div>
      </section>

      <section className="border-t border-line bg-bg-alt py-12 sm:py-[clamp(56px,7vw,96px)]">
        <div className="wrap flex flex-wrap items-start gap-x-10 gap-y-5">
          <div className="flex flex-[1_1_300px] flex-col gap-3.5">
            <span className="eyebrow">FAQ</span>
            <h2 className="h2">{c.faqTitle}</h2>
          </div>
          <div className="min-w-0 flex-[2_1_560px] border-t border-line">
            {c.faq.map((f, i) => (
              <details key={i} className="border-b border-line" open={i === 0}>
                <summary className="flex min-h-[44px] items-center justify-between gap-4 py-[18px] text-[17px] font-bold leading-[1.35] text-fg sm:text-[19px]">
                  <h3 className="m-0 text-[inherit] font-[inherit]">{tx(f.q)}</h3>
                  <Icon name="chevron" size={22} className="chev" />
                </summary>
                <p className="m-0 mb-[18px] max-w-[64ch] text-base leading-relaxed text-fg-2 sm:text-[17px]">{tx(f.a)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </Layout>
  )
}

export const getStaticPaths: GetStaticPaths = async () => ({
  paths: AVAILABLE_LANGS.map((lang) => ({ params: { lang, tool: getMessages(lang).calculator.slug } })),
  fallback: false,
})

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
  const lang = params!.lang as Lang
  return { props: { lang, chrome: getChrome(lang) } }
}
