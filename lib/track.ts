// Event tracking hook. No-op until GoatCounter (cookieless) is loaded on the page –
// then events show up in GoatCounter as event paths. No cookies, no other provider.

type GoatCounter = { count: (o: { path: string; title?: string; event?: boolean }) => void }

export type TrackEvent = 'calculator-used' | 'calculator-shared' | 'calculator-cta'

const sent = new Set<string>()

/** Send an event. `once` = only the first time per page view (e.g. "calculator used"). */
export function track(event: TrackEvent, opts: { once?: boolean; label?: string } = {}) {
  if (typeof window === 'undefined') return
  if (opts.once) {
    if (sent.has(event)) return
    sent.add(event)
  }
  try {
    const gc = (window as unknown as { goatcounter?: GoatCounter }).goatcounter
    gc?.count({ path: event, title: opts.label ?? event, event: true })
  } catch {
    /* tracking must never break the page */
  }
}
