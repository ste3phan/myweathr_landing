// Renders the 1200×630 Open Graph images for the headwind calculator (EN + DE).
// Usage (macOS): swift scripts/make-og-headwind.swift "$PWD"
import AppKit

let root = CommandLine.arguments[1]
let W: CGFloat = 1200, H: CGFloat = 630, pad: CGFloat = 64

func color(_ hex: UInt32, _ a: CGFloat = 1) -> NSColor {
  NSColor(srgbRed: CGFloat((hex >> 16) & 255) / 255, green: CGFloat((hex >> 8) & 255) / 255, blue: CGFloat(hex & 255) / 255, alpha: a)
}
let bg = color(0x10192f), fg = color(0xffffff), muted = color(0xa9bcd8), accent = color(0x7fd6e6)
let head = color(0xe5453c), tail = color(0x2fbf6e), track = color(0x1d2a47)

struct Copy { let lang, eyebrow, unit, tagline, out, back, calm, url: String }
let copies = [
  Copy(lang: "en", eyebrow: "HEADWIND CALCULATOR", unit: "min", tagline: "The wind doesn’t even out.",
       out: "OUT · HEADWIND   19.2 km/h · 1:02 h", back: "BACK · TAILWIND   43.4 km/h · 28 min",
       calm: "40 km · 30 km/h · wind 20 km/h", url: "myweathr.io/en/headwind-calculator"),
  Copy(lang: "de", eyebrow: "GEGENWIND-RECHNER", unit: "Min.", tagline: "Der Wind gleicht sich nicht aus.",
       out: "HINWEG · GEGENWIND   19,2 km/h · 1:02 h", back: "RÜCKWEG · RÜCKENWIND   43,4 km/h · 28 Min.",
       calm: "40 km · 30 km/h · Wind 20 km/h", url: "myweathr.io/de/gegenwind-rechner"),
]

func text(_ s: String, _ font: NSFont, _ c: NSColor, at p: CGPoint, kern: CGFloat = 0) -> CGFloat {
  let attr: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: c, .kern: kern]
  let str = NSAttributedString(string: s, attributes: attr)
  str.draw(at: p)
  return str.size().width
}
func pill(_ r: CGRect, _ c: NSColor) { c.setFill(); NSBezierPath(roundedRect: r, xRadius: r.height / 2, yRadius: r.height / 2).fill() }

let icon = NSImage(contentsOfFile: "\(root)/public/images/app/icon.png")
let mono = NSFont.monospacedSystemFont(ofSize: 24, weight: .semibold)

for c in copies {
  let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(W), pixelsHigh: Int(H), bitsPerSample: 8, samplesPerPixel: 4,
                             hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
  let ctx = NSGraphicsContext.current!.cgContext
  ctx.translateBy(x: 0, y: H); ctx.scaleBy(x: 1, y: -1) // top-left origin
  NSGraphicsContext.current = NSGraphicsContext(cgContext: ctx, flipped: true)

  bg.setFill(); NSRect(x: 0, y: 0, width: W, height: H).fill()

  // header
  _ = text(c.eyebrow, mono, accent, at: CGPoint(x: pad, y: 44), kern: 4)
  let dw = text("myweathr.io", mono, muted, at: CGPoint(x: W - pad - 170, y: 44))
  if let icon = icon {
    let r = NSRect(x: W - pad - 170 - 56, y: 38, width: 42, height: 42)
    NSGraphicsContext.saveGraphicsState()
    NSBezierPath(roundedRect: r, xRadius: 10, yRadius: 10).addClip()
    icon.draw(in: r)
    NSGraphicsContext.restoreGraphicsState()
  }
  _ = dw

  // big number + tagline
  let nw = text("+10", NSFont.systemFont(ofSize: 160, weight: .heavy), fg, at: CGPoint(x: pad - 6, y: 92))
  _ = text(c.unit, NSFont.systemFont(ofSize: 56, weight: .bold), muted, at: CGPoint(x: pad + nw + 16, y: 172))
  _ = text(c.tagline, NSFont.systemFont(ofSize: 44, weight: .heavy), fg, at: CGPoint(x: pad, y: 290))

  // bars (lengths: 62.4 vs 27.6 min, still-air marker at 40 min)
  let barW = W - pad * 2, maxMin: CGFloat = 62.4
  let rows: [(String, CGFloat, NSColor)] = [(c.out, 62.4, head), (c.back, 27.6, tail)]
  for (i, row) in rows.enumerated() {
    let y = 386 + CGFloat(i) * 84
    _ = text(row.0, NSFont.monospacedSystemFont(ofSize: 20, weight: .semibold), muted, at: CGPoint(x: pad, y: y))
    pill(NSRect(x: pad, y: y + 32, width: barW, height: 22), track)
    pill(NSRect(x: pad, y: y + 32, width: barW * row.1 / maxMin, height: 22), row.2)
    color(0xffffff, 0.75).setFill()
    NSRect(x: pad + barW * 40 / maxMin - 2, y: y + 24, width: 4, height: 38).fill()
  }

  // footer
  _ = text(c.calm, NSFont.systemFont(ofSize: 22, weight: .medium), muted, at: CGPoint(x: pad, y: H - 58))
  let uw = NSAttributedString(string: c.url, attributes: [.font: NSFont.monospacedSystemFont(ofSize: 22, weight: .semibold)]).size().width
  _ = text(c.url, NSFont.monospacedSystemFont(ofSize: 22, weight: .semibold), accent, at: CGPoint(x: W - pad - uw, y: H - 58))

  NSGraphicsContext.restoreGraphicsState()
  let png = rep.representation(using: .png, properties: [:])!
  let out = "\(root)/public/images/og/headwind-calculator-\(c.lang).png"
  try! png.write(to: URL(fileURLWithPath: out))
  print("wrote", out)
}
