// Rare encounters: Pokémon that turn up by chance on a new session instead of the partner, and show
// the context filling their own way instead of by evolving. Each scene is pure: it takes the fill,
// whether the chat was compacted, the HP card and the sprite SVGs, and returns the front layer
// (plus, for Unown, one small layer per letter, as six letters exceed one image's size limit).
import type { Rare } from '../types'

export const RARES: readonly Rare[] = ['celebi', 'unown', 'jirachi']
export const RARE_ODDS = 20 // 1 in 20 new sessions

export const W = 240
export const RARE_H = 150

// The sprite files each scene draws (assets/<file>.svg).
export const RARE_FILES: Record<Rare, readonly string[]> = {
  celebi: ['celebi', 'shiny-celebi'],
  unown: ['unown-c', 'unown-l', 'unown-a', 'unown-u', 'unown-d', 'unown-e', 'unown-question', 'unown-exclamation'],
  jirachi: ['jirachi', 'shiny-jirachi'],
}

export const rareName = (kind: Rare, mega: boolean) =>
  kind === 'unown' ? 'Unown' : `${mega ? 'Shiny ' : ''}${kind === 'celebi' ? 'Celebi' : 'Jirachi'}`

type Img = { href: string; w: number; h: number }
const img = (svg: string): Img => {
  const m = svg.match(/viewBox="0 0 (\d+) (\d+)"/)
  return { href: svg.match(/href="([^"]+)"/)?.[1] ?? '', w: Number(m?.[1] ?? 1), h: Number(m?.[2] ?? 1) }
}

const card = (inner: string) => `<g transform="translate(4 4) scale(0.7)">${inner}</g>`
const base = (cx: number, cy: number, rx: number) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="14" fill="#c8c8b8" stroke="#888878" stroke-width="2"/>` +
  `<ellipse cx="${cx}" cy="${cy - 2}" rx="${rx - 8}" ry="9" fill="#e8e8d8"/>`
// a sprite hovering over the base, bobbing down and back, its shadow growing as it dips
const hover = (i: Img, cx: number, top: number, dh: number, cy: number, extra = '') => {
  const dw = Math.round((i.w * dh) / i.h)
  return (
    `<ellipse cx="${cx}" cy="${cy}" rx="22" ry="5" fill="#000" opacity="0.18"><animate attributeName="rx" values="18;24;18" dur="2.4s" repeatCount="indefinite"/></ellipse>` +
    `<g><animateTransform attributeName="transform" type="translate" values="0 0;0 6;0 0" dur="2.4s" repeatCount="indefinite"/>` +
    `<image href="${i.href}" x="${cx - dw / 2}" y="${top}" width="${dw}" height="${dh}" style="image-rendering:pixelated"${extra}/></g>`
  )
}
const svgOpen = (h: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}">`

// ── Celebi: time of day. Dawn → noon → dusk → night as the context fills; a compaction rewinds time.
const SKY: readonly [number, string, number][] = [
  [0, '#ff8ec0', 0.34], // dawn
  [33, '#fff4c0', 0.04], // noon
  [66, '#ff6a20', 0.38], // dusk
  [100, '#0a1450', 0.6], // night
]
const lerpHex = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [p(a), p(b)]
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`
}
export function skyTint(f: number) {
  const v = Math.max(0, Math.min(100, f))
  const k = SKY.findIndex(([at]) => at >= v)
  if (k <= 0) return { color: SKY[0]![1], opacity: SKY[0]![2] }
  const [a, ca, oa] = SKY[k - 1]!
  const [b, cb, ob] = SKY[k]!
  const t = (v - a) / (b - a)
  return { color: lerpHex(ca, cb, t), opacity: +(oa + (ob - oa) * t).toFixed(3) }
}

function celebi(f: number, mega: boolean, cardSvg: string, sprites: Record<string, string>) {
  const i = img(sprites[mega ? 'shiny-celebi' : 'celebi'] ?? '')
  // after a compaction time has rewound: back to dawn, with a sepia ripple passing over now and then
  const tint = skyTint(mega ? 0 : f)
  const cx = 178
  const cy = RARE_H - 16
  const leaves = [0, 1, 2]
    .map(k => `<ellipse rx="2.6" ry="1.2" fill="${k % 2 ? '#a8e070' : '#68c048'}"><animateMotion dur="4s" begin="${(k * 4) / 3}s" repeatCount="indefinite" rotate="auto" path="M${cx - 34} 82 a34 14 0 1 0 68 0 a34 14 0 1 0 -68 0"/></ellipse>`)
    .join('')
  const rewind = mega
    ? `<rect width="${W}" height="${RARE_H}" fill="#c8a060" opacity="0"><animate attributeName="opacity" values="0;0.35;0;0" keyTimes="0;0.08;0.3;1" dur="7s" repeatCount="indefinite"/></rect>` +
      `<circle cx="${cx}" cy="80" r="0" fill="none" stroke="#e8c888" stroke-width="2" opacity="0"><animate attributeName="r" values="0;160" keyTimes="0;0.3" dur="7s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.9;0;0" keyTimes="0;0.3;1" dur="7s" repeatCount="indefinite"/></circle>`
    : ''
  return (
    svgOpen(RARE_H) +
    `<rect width="${W}" height="${RARE_H}" fill="${tint.color}" opacity="${tint.opacity}"/>` +
    rewind +
    card(cardSvg) +
    base(cx, cy, 48) +
    hover(i, cx, 46, 62, cy) +
    leaves +
    `</svg>`
  )
}

// ── Unown: an ancient message. C-L-A-U-D-E spelled one letter per sixth of the context; a compaction
// breaks it into ?! . Letters still to come show as faint silhouettes.
const WORD = ['unown-c', 'unown-l', 'unown-a', 'unown-u', 'unown-d', 'unown-e'] as const
export const lettersShown = (f: number) => Math.max(1, Math.min(6, Math.ceil((Math.max(0, f) / 100) * 6)))

export type Letter = { svg: string; left: number; top: number }
function unown(f: number, mega: boolean, cardSvg: string, sprites: Record<string, string>) {
  const word = mega ? (['unown-question', 'unown-exclamation', 'unown-question'] as const) : WORD
  const shown = mega ? word.length : lettersShown(f)
  // letters drawn 34 px tall, whatever size their sprites are
  const imgs = word.map(k => {
    const i = img(sprites[k] ?? '')
    return { ...i, w: Math.round((i.w * 34) / i.h), h: 34 }
  })
  const gap = 4
  const total = imgs.reduce((n, i) => n + i.w, 0) + gap * (imgs.length - 1)
  let x = Math.round(W - 8 - total)
  const letters: Letter[] = imgs.map((i, k) => {
    const lit = k < shown
    // each letter bobs on its own beat; a broken message shakes as well
    const motion = mega
      ? `<animateTransform attributeName="transform" type="translate" values="0 0;-2 3;2 -3;0 0" dur="${0.9 + k * 0.2}s" repeatCount="indefinite"/>`
      : `<animateTransform attributeName="transform" type="translate" values="0 -3;0 3;0 -3" dur="2.2s" begin="${k * 0.3}s" repeatCount="indefinite"/>`
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -5 ${i.w} ${i.h + 10}" width="${i.w}" height="${i.h + 10}">` +
      `<defs><radialGradient id="glow"><stop offset="0" stop-color="#e8e0ff" stop-opacity="0.75"/><stop offset="1" stop-color="#e8e0ff" stop-opacity="0"/></radialGradient></defs>` +
      `<g opacity="${lit ? 1 : 0.15}">${motion}<ellipse cx="${i.w / 2}" cy="${i.h / 2}" rx="${i.w / 2 + 4}" ry="${i.h / 2 + 2}" fill="url(#glow)"/><image href="${i.href}" width="${i.w}" height="${i.h}" style="image-rendering:pixelated"/></g></svg>`
    const at: Letter = { svg, left: x, top: 72 }
    x += i.w + gap
    return at
  })
  const front =
    svgOpen(RARE_H) +
    card(cardSvg) +
    // a faint glyph-stone glow under the message
    `<ellipse cx="${W - 8 - total / 2}" cy="${RARE_H - 22}" rx="${total / 2 + 10}" ry="8" fill="#8070c0" opacity="0.25"><animate attributeName="opacity" values="0.15;0.35;0.15" dur="3s" repeatCount="indefinite"/></ellipse>` +
    `</svg>`
  return { front, letters }
}

// ── Jirachi: the wish meter. Seven wish stars light one by one as the context fills (it wakes for
// seven days every thousand years); asleep at first, glowing when all seven are lit; a compaction
// grants the wish and the stars shoot into the sky.
export const starsLit = (f: number) => Math.max(0, Math.min(7, Math.floor((Math.max(0, f) / 100) * 7)))
const star = (x: number, y: number, r: number) => {
  const pts = Array.from({ length: 10 }, (_, k) => {
    const a = -Math.PI / 2 + (k * Math.PI) / 5
    const rr = k % 2 ? r * 0.45 : r
    return `${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`
  })
  return pts.join(' ')
}

function jirachi(f: number, mega: boolean, cardSvg: string, sprites: Record<string, string>) {
  const i = img(sprites[mega ? 'shiny-jirachi' : 'jirachi'] ?? '')
  const lit = mega ? 7 : starsLit(f)
  const cx = 176
  const cy = RARE_H - 16
  const sleepy = !mega && f < 15
  const stars = Array.from({ length: 7 }, (_, k) => {
    const a = Math.PI * (1.08 + (k * 0.84) / 6) // an arc over Jirachi's head
    const x = cx + 52 * Math.cos(a)
    const y = 86 + 40 * Math.sin(a)
    if (mega) {
      // the wish is granted: each star shoots up into the sky, again and again
      return `<polygon points="${star(x, y, 4.5)}" fill="#ffe060"><animateTransform attributeName="transform" type="translate" values="0 0;${(k - 3) * 6} -90" dur="2.6s" begin="${k * 0.25}s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="2.6s" begin="${k * 0.25}s" repeatCount="indefinite"/></polygon>`
    }
    return k < lit
      ? `<polygon points="${star(x, y, 4.5)}" fill="#ffe060"><animate attributeName="opacity" values="1;0.55;1" dur="2s" begin="${k * 0.3}s" repeatCount="indefinite"/></polygon>`
      : `<polygon points="${star(x, y, 4.5)}" fill="none" stroke="#ffe060" stroke-width="0.8" opacity="0.4"/>`
  }).join('')
  const glow =
    lit === 7
      ? `<circle cx="${cx}" cy="82" r="34" fill="#fff4a0" opacity="0.25"><animate attributeName="r" values="28;38;28" dur="2.4s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.15;0.35;0.15" dur="2.4s" repeatCount="indefinite"/></circle>`
      : ''
  const zzz = sleepy
    ? [0, 1, 2].map(k => `<text x="${cx + 26}" y="64" font-family="Menlo,monospace" font-size="${8 + k * 2}" font-weight="bold" fill="#e8f0ff" opacity="0">z<animateTransform attributeName="transform" type="translate" values="0 0;${6 + k * 3} -18" dur="3s" begin="${k}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;0" dur="3s" begin="${k}s" repeatCount="indefinite"/></text>`).join('')
    : ''
  return (
    svgOpen(RARE_H) +
    card(cardSvg) +
    base(cx, cy, 48) +
    glow +
    hover(i, cx, 50, 58, cy, sleepy ? ' opacity="0.75"' : '') +
    stars +
    zzz +
    `</svg>`
  )
}

export function rareScene(kind: Rare, f: number | null, mega: boolean, cardSvg: string, sprites: Record<string, string>): { front: string; letters: Letter[] } {
  const v = f ?? 0
  if (kind === 'unown') return unown(v, mega, cardSvg, sprites)
  return { front: (kind === 'celebi' ? celebi : jirachi)(v, mega, cardSvg, sprites), letters: [] }
}
