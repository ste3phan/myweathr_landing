// Draws the shareable result card on a <canvas> (myweathr Instagram look).
// Formats: feed 1080×1350, story 1080×1920, og 1200×630.

export type CardFormat = 'feed' | 'story' | 'og'

export type CardData = {
  eyebrow: string // "HEADWIND CALCULATOR"
  loss: string // "+10"
  unit: string // "min"
  tagline: string // "The wind doesn't even out."
  out: { label: string; value: string; minutes: number }
  back: { label: string; value: string; minutes: number }
  calm: { label: string; minutes: number } // still-air time per leg (marker on the bars)
  inputs: string // "40 km · 30 km/h · wind 20 km/h · Road · hoods"
  url: string // "myweathr.io/en/headwind-calculator"
}

const SIZE: Record<CardFormat, [number, number]> = { feed: [1080, 1350], story: [1080, 1920], og: [1200, 630] }

const C = {
  bg: '#10192f',
  fg: '#ffffff',
  muted: '#a9bcd8',
  accent: '#7fd6e6',
  track: '#1d2a47',
  head: '#e5453c',
  tail: '#2fbf6e',
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Set the largest font ≤ `size` at which `text` fits into `maxW`. */
function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, family: string, maxW: number) {
  let px = size
  ctx.font = `${weight} ${px}px ${family}`
  while (px > 12 && ctx.measureText(text).width > maxW) {
    px -= 2
    ctx.font = `${weight} ${px}px ${family}`
  }
  return px
}

/** Font families resolved from the page (next/font gives hashed names). */
function fonts() {
  const css = getComputedStyle(document.documentElement)
  const sans = css.getPropertyValue('--font-archivo').trim() || 'system-ui, sans-serif'
  const mono = css.getPropertyValue('--font-mono').trim() || 'ui-monospace, monospace'
  return { sans, mono }
}

export async function drawCard(data: CardData, format: CardFormat, iconSrc: string): Promise<HTMLCanvasElement> {
  const [W, H] = SIZE[format]
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const { sans, mono } = fonts()
  try {
    await document.fonts?.ready
  } catch {
    /* ignore */
  }

  ctx.fillStyle = C.bg
  ctx.fillRect(0, 0, W, H)

  const og = format === 'og'
  const pad = og ? 64 : 72
  const s = og ? 0.62 : 1 // type scale for the wide preview image

  // Header: eyebrow left, logo + domain right
  const icon = await loadImage(iconSrc)
  const headY = og ? 60 : format === 'story' ? 150 : 90
  ctx.font = `600 ${Math.round(28 * s + (og ? 6 : 0))}px ${mono}`
  ctx.fillStyle = C.accent
  ctx.textBaseline = 'middle'
  const spaced = ctx as CanvasRenderingContext2D & { letterSpacing?: string }
  spaced.letterSpacing = '4px' // ignored by browsers without canvas letterSpacing
  ctx.fillText(data.eyebrow.toUpperCase(), pad, headY)
  spaced.letterSpacing = '0px'
  const domain = 'myweathr.io'
  ctx.font = `600 ${Math.round(26 * s + (og ? 6 : 0))}px ${mono}`
  const dW = ctx.measureText(domain).width
  ctx.fillStyle = C.muted
  ctx.fillText(domain, W - pad - dW, headY)
  if (icon) {
    const iS = og ? 40 : 48
    ctx.save()
    roundRect(ctx, W - pad - dW - iS - 14, headY - iS / 2, iS, iS, iS * 0.24)
    ctx.clip()
    ctx.drawImage(icon, W - pad - dW - iS - 14, headY - iS / 2, iS, iS)
    ctx.restore()
  }

  // Big number
  const numY = og ? 230 : format === 'story' ? 560 : 400
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = C.fg
  ctx.font = `800 ${og ? 150 : 230}px ${sans}`
  ctx.fillText(data.loss, pad - 6, numY)
  const nW = ctx.measureText(data.loss).width
  ctx.font = `700 ${og ? 54 : 80}px ${sans}`
  ctx.fillStyle = C.muted
  ctx.fillText(data.unit, pad + nW + 18, numY)

  fit(ctx, data.tagline, 800, og ? 44 : 62, sans, W - pad * 2)
  ctx.fillStyle = C.fg
  ctx.fillText(data.tagline, pad, numY + (og ? 70 : 100))

  // Bars: length proportional to minutes (headwind bar is visibly longer)
  const barTop = og ? 380 : format === 'story' ? 860 : 640
  const barW = W - pad * 2
  const max = Math.max(data.out.minutes, data.back.minutes)
  const rows = [
    { ...data.out, color: C.head },
    { ...data.back, color: C.tail },
  ]
  const rowH = og ? 92 : 170
  rows.forEach((r, i) => {
    const y = barTop + i * rowH
    ctx.font = `600 ${og ? 22 : 30}px ${mono}`
    ctx.fillStyle = C.muted
    ctx.fillText(r.label.toUpperCase(), pad, y)
    ctx.font = `700 ${og ? 24 : 34}px ${sans}`
    ctx.fillStyle = C.fg
    const vW = ctx.measureText(r.value).width
    ctx.fillText(r.value, W - pad - vW, y)
    const bh = og ? 22 : 40
    const by = y + (og ? 16 : 26)
    roundRect(ctx, pad, by, barW, bh, bh / 2)
    ctx.fillStyle = C.track
    ctx.fill()
    roundRect(ctx, pad, by, Math.max(bh, (barW * r.minutes) / max), bh, bh / 2)
    ctx.fillStyle = r.color
    ctx.fill()
    // still-air marker
    const mx = pad + (barW * data.calm.minutes) / max
    ctx.fillStyle = 'rgba(255,255,255,.75)'
    ctx.fillRect(mx - 2, by - 8, 4, bh + 16)
  })
  if (!og) {
    const ly = barTop + rows.length * rowH + 10
    const mx = pad + (barW * data.calm.minutes) / max
    ctx.fillStyle = 'rgba(255,255,255,.75)'
    ctx.fillRect(mx - 2, ly - 24, 4, 30)
    ctx.font = `500 28px ${sans}`
    ctx.fillStyle = C.muted
    const lw = ctx.measureText(data.calm.label).width
    ctx.fillText(data.calm.label, Math.min(mx + 14, W - pad - lw), ly)
  }

  // Footer: inputs + URL (og: one line, URL right-aligned; feed/story: two lines)
  const footY = H - (og ? 50 : format === 'story' ? 220 : 130)
  ctx.font = `500 ${og ? 22 : 30}px ${sans}`
  ctx.fillStyle = C.muted
  ctx.fillText(data.inputs, pad, footY)
  ctx.font = `600 ${og ? 22 : 30}px ${mono}`
  ctx.fillStyle = C.accent
  if (og) ctx.fillText(data.url, W - pad - ctx.measureText(data.url).width, footY)
  else ctx.fillText(data.url, pad, footY + 56)
  return canvas
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'))
}
