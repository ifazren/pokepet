import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Backdrop, PetCache, Rare, Starter } from '../types'
import { RARE_FILES, RARE_H, RARE_ODDS, RARES, rareName, rareScene } from './rare'

// fill: percent of the way to auto-compact (or the full window when auto-compact is off) = the level
const fill = atom({ plugin: 'pokepet', key: 'fill' } as const, null)
const isMega = atom({ plugin: 'pokepet', key: 'isMega' } as const, false)
// hp: percent of the 5-hour rate limit left; null off a subscription or before the first reading
const hp = atom({ plugin: 'pokepet', key: 'hp' } as const, null)
const cache = atom({ plugin: 'pokepet', key: 'cache' } as const, null as PetCache)
// now: a slow tick so the gender flips when the cache goes cold with no new turn
const now = atom({ plugin: 'pokepet', key: 'now' } as const, 0)
// bg: the battle backdrop; also kept in $.store so it survives new sessions
const bg = atom({ plugin: 'pokepet', key: 'bg' } as const, 'field' as Backdrop)
// starter: which line evolves; kept in $.store too, so it survives new sessions
const starter = atom({ plugin: 'pokepet', key: 'starter' } as const, 'charmander' as Starter)
// rare: a rare Pokémon that turned up this session instead of the partner; rareRolled: the 1-in-20
// chance was already taken this session, so a mod reload does not take it again
const rare = atom({ plugin: 'pokepet', key: 'rare' } as const, null as Rare | null)
const rareRolled = atom({ plugin: 'pokepet', key: 'rareRolled' } as const, false)
const roll = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0]! % n
// rolled: this session already drew its random backdrop, so a mod reload does not draw again
const rolled = atom({ plugin: 'pokepet', key: 'rolled' } as const, false)
// partnerRolled: this session already drew its random partner, so a mod reload does not draw again
const partnerRolled = atom({ plugin: 'pokepet', key: 'partnerRolled' } as const, false)

// A painted backdrop picked at random ('none' is never drawn).
export function randomBackdrop(): Backdrop {
  const painted = BACKDROP_NAMES.filter(b => b !== 'none')
  return painted[crypto.getRandomValues(new Uint32Array(1))[0]! % painted.length]!
}

const FIVE_MIN = 300_000
const ONE_HOUR = 3_600_000

// Sprites: PokeAPI's animated Showdown GIFs, each wrapped in an SVG (assets/<file>.svg).
// h: drawn height, growing with the stage and capped so the corner stays small.
const FORMS = {
  Charmander: { file: 'charmander', h: 57 }, Charmeleon: { file: 'charmeleon', h: 70 }, Charizard: { file: 'charizard', h: 96 }, 'Mega Charizard X': { file: 'mega-charizard-x', h: 96 },
  Bulbasaur: { file: 'bulbasaur', h: 52 }, Ivysaur: { file: 'ivysaur', h: 66 }, Venusaur: { file: 'venusaur', h: 80 }, 'Mega Venusaur': { file: 'mega-venusaur', h: 90 },
  Squirtle: { file: 'squirtle', h: 54 }, Wartortle: { file: 'wartortle', h: 70 }, Blastoise: { file: 'blastoise', h: 83 }, 'Mega Blastoise': { file: 'mega-blastoise', h: 96 },
  Chikorita: { file: 'chikorita', h: 60 }, Bayleef: { file: 'bayleef', h: 72 }, Meganium: { file: 'meganium', h: 90 }, 'Mega Meganium': { file: 'mega-meganium', h: 96 },
  Cyndaquil: { file: 'cyndaquil', h: 46 }, Quilava: { file: 'quilava', h: 50 }, Typhlosion: { file: 'typhlosion', h: 96 }, 'Hisuian Typhlosion': { file: 'hisuian-typhlosion', h: 96 },
  Totodile: { file: 'totodile', h: 56 }, Croconaw: { file: 'croconaw', h: 72 }, Feraligatr: { file: 'feraligatr', h: 90 }, 'Mega Feraligatr': { file: 'mega-feraligatr', h: 96 },
  Treecko: { file: 'treecko', h: 56 }, Grovyle: { file: 'grovyle', h: 72 }, Sceptile: { file: 'sceptile', h: 90 }, 'Mega Sceptile': { file: 'mega-sceptile', h: 96 },
  Torchic: { file: 'torchic', h: 56 }, Combusken: { file: 'combusken', h: 74 }, Blaziken: { file: 'blaziken', h: 92 }, 'Mega Blaziken': { file: 'mega-blaziken', h: 96 },
  Mudkip: { file: 'mudkip', h: 56 }, Marshtomp: { file: 'marshtomp', h: 72 }, Swampert: { file: 'swampert', h: 88 }, 'Mega Swampert': { file: 'mega-swampert', h: 90 },
  Pichu: { file: 'pichu', h: 46 }, Pikachu: { file: 'pikachu', h: 56 }, Raichu: { file: 'raichu', h: 80 }, 'Alolan Raichu': { file: 'alolan-raichu', h: 84 },
  Groudon: { file: 'groudon', h: 88 }, 'Primal Groudon': { file: 'primal-groudon', h: 96 }, 'Shiny Primal Groudon': { file: 'shiny-primal-groudon', h: 96 },
  Kyogre: { file: 'kyogre', h: 56 }, 'Primal Kyogre': { file: 'primal-kyogre', h: 64 }, 'Shiny Primal Kyogre': { file: 'shiny-primal-kyogre', h: 64 },
  Rayquaza: { file: 'rayquaza', h: 92 }, 'Mega Rayquaza': { file: 'mega-rayquaza', h: 96 }, 'Shiny Mega Rayquaza': { file: 'shiny-mega-rayquaza', h: 96 },
  Mewtwo: { file: 'mewtwo', h: 88 }, 'Mega Mewtwo Y': { file: 'mega-mewtwo-y', h: 94 }, 'Mega Mewtwo X': { file: 'mega-mewtwo-x', h: 96 },
  Giratina: { file: 'giratina', h: 88 }, 'Origin Giratina': { file: 'origin-giratina', h: 96 }, 'Shiny Origin Giratina': { file: 'shiny-origin-giratina', h: 96 },
  Zacian: { file: 'zacian', h: 88 }, 'Crowned Zacian': { file: 'crowned-zacian', h: 96 }, 'Shiny Crowned Zacian': { file: 'shiny-crowned-zacian', h: 96 },
  Cosmog: { file: 'cosmog', h: 50 }, Cosmoem: { file: 'cosmoem', h: 62 }, Solgaleo: { file: 'solgaleo', h: 92 }, 'Dusk Mane Necrozma': { file: 'dusk-mane-necrozma', h: 96 },
  Necrozma: { file: 'necrozma', h: 88 }, 'Ultra Necrozma': { file: 'ultra-necrozma', h: 96 },
  'Type: Null': { file: 'type-null', h: 80 }, Silvally: { file: 'silvally', h: 96 }, 'Dragon Silvally': { file: 'dragon-silvally', h: 96 },
  Kyurem: { file: 'kyurem', h: 84 }, 'White Kyurem': { file: 'white-kyurem', h: 96 }, 'Black Kyurem': { file: 'black-kyurem', h: 96 },
  Turtwig: { file: 'turtwig', h: 54 }, Grotle: { file: 'grotle', h: 72 }, Torterra: { file: 'torterra', h: 94 }, 'Shiny Torterra': { file: 'shiny-torterra', h: 96 },
  Chimchar: { file: 'chimchar', h: 56 }, Monferno: { file: 'monferno', h: 76 }, Infernape: { file: 'infernape', h: 94 }, 'Shiny Infernape': { file: 'shiny-infernape', h: 96 },
  Piplup: { file: 'piplup', h: 54 }, Prinplup: { file: 'prinplup', h: 70 }, Empoleon: { file: 'empoleon', h: 94 }, 'Shiny Empoleon': { file: 'shiny-empoleon', h: 96 },
  Snivy: { file: 'snivy', h: 54 }, Servine: { file: 'servine', h: 72 }, Serperior: { file: 'serperior', h: 92 }, 'Shiny Serperior': { file: 'shiny-serperior', h: 96 },
  Tepig: { file: 'tepig', h: 54 }, Pignite: { file: 'pignite', h: 72 }, Emboar: { file: 'emboar', h: 92 }, 'Mega Emboar': { file: 'mega-emboar', h: 96 },
  Oshawott: { file: 'oshawott', h: 50 }, Dewott: { file: 'dewott', h: 70 }, Samurott: { file: 'samurott', h: 90 }, 'Hisuian Samurott': { file: 'hisuian-samurott', h: 96 },
  Chespin: { file: 'chespin', h: 56 }, Quilladin: { file: 'quilladin', h: 70 }, Chesnaught: { file: 'chesnaught', h: 92 }, 'Shiny Chesnaught': { file: 'shiny-chesnaught', h: 96 },
  Fennekin: { file: 'fennekin', h: 54 }, Braixen: { file: 'braixen', h: 76 }, Delphox: { file: 'delphox', h: 94 }, 'Shiny Delphox': { file: 'shiny-delphox', h: 96 },
  Froakie: { file: 'froakie', h: 52 }, Frogadier: { file: 'frogadier', h: 64 }, Greninja: { file: 'greninja', h: 82 }, 'Ash-Greninja': { file: 'ash-greninja', h: 96 },
  Rowlet: { file: 'rowlet', h: 50 }, Dartrix: { file: 'dartrix', h: 68 }, Decidueye: { file: 'decidueye', h: 94 }, 'Hisuian Decidueye': { file: 'hisuian-decidueye', h: 96 },
  Litten: { file: 'litten', h: 54 }, Torracat: { file: 'torracat', h: 72 }, Incineroar: { file: 'incineroar', h: 94 }, 'Shiny Incineroar': { file: 'shiny-incineroar', h: 96 },
  Popplio: { file: 'popplio', h: 50 }, Brionne: { file: 'brionne', h: 68 }, Primarina: { file: 'primarina', h: 92 }, 'Shiny Primarina': { file: 'shiny-primarina', h: 96 },
  Grookey: { file: 'grookey', h: 56 }, Thwackey: { file: 'thwackey', h: 76 }, Rillaboom: { file: 'rillaboom', h: 94 }, 'Gigantamax Rillaboom': { file: 'gigantamax-rillaboom', h: 96 },
  Scorbunny: { file: 'scorbunny', h: 60 }, Raboot: { file: 'raboot', h: 76 }, Cinderace: { file: 'cinderace', h: 94 }, 'Gigantamax Cinderace': { file: 'gigantamax-cinderace', h: 96 },
  Sobble: { file: 'sobble', h: 56 }, Drizzile: { file: 'drizzile', h: 72 }, Inteleon: { file: 'inteleon', h: 94 }, 'Gigantamax Inteleon': { file: 'gigantamax-inteleon', h: 96 },
  Sprigatito: { file: 'sprigatito', h: 54 }, Floragato: { file: 'floragato', h: 74 }, Meowscarada: { file: 'meowscarada', h: 94 }, 'Shiny Meowscarada': { file: 'shiny-meowscarada', h: 96 },
  Fuecoco: { file: 'fuecoco', h: 54 }, Crocalor: { file: 'crocalor', h: 70 }, Skeledirge: { file: 'skeledirge', h: 86 }, 'Shiny Skeledirge': { file: 'shiny-skeledirge', h: 96 },
  Quaxly: { file: 'quaxly', h: 54 }, Quaxwell: { file: 'quaxwell', h: 74 }, Quaquaval: { file: 'quaquaval', h: 96 }, 'Shiny Quaquaval': { file: 'shiny-quaquaval', h: 96 },
} as const

export type Stage = keyof typeof FORMS

const HEIGHT = (stage: Stage) => FORMS[stage].h

// A line: its stages by context fill, then its special form after a compaction.
// The special form is the best one PokeAPI has an animated sprite for: a Mega, else a regional or
// other special form (Hisuian Typhlosion, Alolan Raichu), else the final stage's Shiny.
// A line with one evolution starts from its baby form where one exists (Pichu); with no baby it
// has two stages, which split the context at 50% instead of 40% / 75%.
type Line = { gen: number; stages: readonly Stage[]; special: Stage }
export const LINES: Record<Starter, Line> = {
  charmander: { gen: 1, stages: ['Charmander', 'Charmeleon', 'Charizard'], special: 'Mega Charizard X' },
  bulbasaur: { gen: 1, stages: ['Bulbasaur', 'Ivysaur', 'Venusaur'], special: 'Mega Venusaur' },
  squirtle: { gen: 1, stages: ['Squirtle', 'Wartortle', 'Blastoise'], special: 'Mega Blastoise' },
  chikorita: { gen: 2, stages: ['Chikorita', 'Bayleef', 'Meganium'], special: 'Mega Meganium' },
  cyndaquil: { gen: 2, stages: ['Cyndaquil', 'Quilava', 'Typhlosion'], special: 'Hisuian Typhlosion' },
  totodile: { gen: 2, stages: ['Totodile', 'Croconaw', 'Feraligatr'], special: 'Mega Feraligatr' },
  treecko: { gen: 3, stages: ['Treecko', 'Grovyle', 'Sceptile'], special: 'Mega Sceptile' },
  torchic: { gen: 3, stages: ['Torchic', 'Combusken', 'Blaziken'], special: 'Mega Blaziken' },
  mudkip: { gen: 3, stages: ['Mudkip', 'Marshtomp', 'Swampert'], special: 'Mega Swampert' },
  pikachu: { gen: 1, stages: ['Pichu', 'Pikachu', 'Raichu'], special: 'Alolan Raichu' },
  // Legendaries don't evolve: they take their special form at 50% context, then go Shiny in it
  // after a compaction (Mewtwo has two Megas, so it turns Mega X instead).
  groudon: { gen: 3, stages: ['Groudon', 'Primal Groudon'], special: 'Shiny Primal Groudon' },
  kyogre: { gen: 3, stages: ['Kyogre', 'Primal Kyogre'], special: 'Shiny Primal Kyogre' },
  rayquaza: { gen: 3, stages: ['Rayquaza', 'Mega Rayquaza'], special: 'Shiny Mega Rayquaza' },
  mewtwo: { gen: 1, stages: ['Mewtwo', 'Mega Mewtwo Y'], special: 'Mega Mewtwo X' },
  giratina: { gen: 4, stages: ['Giratina', 'Origin Giratina'], special: 'Shiny Origin Giratina' },
  zacian: { gen: 8, stages: ['Zacian', 'Crowned Zacian'], special: 'Shiny Crowned Zacian' },
  // Legendary lines that progress: real evolutions or fusions, by the same stage rules as the starters.
  cosmog: { gen: 7, stages: ['Cosmog', 'Cosmoem', 'Solgaleo'], special: 'Dusk Mane Necrozma' }, // Necrozma absorbs Solgaleo
  necrozma: { gen: 7, stages: ['Necrozma', 'Dusk Mane Necrozma'], special: 'Ultra Necrozma' },
  typenull: { gen: 7, stages: ['Type: Null', 'Silvally'], special: 'Dragon Silvally' },
  kyurem: { gen: 5, stages: ['Kyurem', 'White Kyurem'], special: 'Black Kyurem' },
  // Gen 4–9 starters, by the same special-form rule (Mega Chesnaught, Delphox and Greninja have no
  // animated sprite yet, so Chesnaught and Delphox go Shiny and Greninja takes its Ash form).
  turtwig: { gen: 4, stages: ['Turtwig', 'Grotle', 'Torterra'], special: 'Shiny Torterra' },
  chimchar: { gen: 4, stages: ['Chimchar', 'Monferno', 'Infernape'], special: 'Shiny Infernape' },
  piplup: { gen: 4, stages: ['Piplup', 'Prinplup', 'Empoleon'], special: 'Shiny Empoleon' },
  snivy: { gen: 5, stages: ['Snivy', 'Servine', 'Serperior'], special: 'Shiny Serperior' },
  tepig: { gen: 5, stages: ['Tepig', 'Pignite', 'Emboar'], special: 'Mega Emboar' },
  oshawott: { gen: 5, stages: ['Oshawott', 'Dewott', 'Samurott'], special: 'Hisuian Samurott' },
  chespin: { gen: 6, stages: ['Chespin', 'Quilladin', 'Chesnaught'], special: 'Shiny Chesnaught' },
  fennekin: { gen: 6, stages: ['Fennekin', 'Braixen', 'Delphox'], special: 'Shiny Delphox' },
  froakie: { gen: 6, stages: ['Froakie', 'Frogadier', 'Greninja'], special: 'Ash-Greninja' },
  rowlet: { gen: 7, stages: ['Rowlet', 'Dartrix', 'Decidueye'], special: 'Hisuian Decidueye' },
  litten: { gen: 7, stages: ['Litten', 'Torracat', 'Incineroar'], special: 'Shiny Incineroar' },
  popplio: { gen: 7, stages: ['Popplio', 'Brionne', 'Primarina'], special: 'Shiny Primarina' },
  grookey: { gen: 8, stages: ['Grookey', 'Thwackey', 'Rillaboom'], special: 'Gigantamax Rillaboom' },
  scorbunny: { gen: 8, stages: ['Scorbunny', 'Raboot', 'Cinderace'], special: 'Gigantamax Cinderace' },
  sobble: { gen: 8, stages: ['Sobble', 'Drizzile', 'Inteleon'], special: 'Gigantamax Inteleon' },
  sprigatito: { gen: 9, stages: ['Sprigatito', 'Floragato', 'Meowscarada'], special: 'Shiny Meowscarada' },
  fuecoco: { gen: 9, stages: ['Fuecoco', 'Crocalor', 'Skeledirge'], special: 'Shiny Skeledirge' },
  quaxly: { gen: 9, stages: ['Quaxly', 'Quaxwell', 'Quaquaval'], special: 'Shiny Quaquaval' },
}
export const STARTERS = Object.keys(LINES) as Starter[]

// Context-fill cut-offs by how many stages a line has.
const CUTS: Record<number, readonly number[]> = { 1: [], 2: [50], 3: [40, 75] }

// Which of a line's n stages a context fill reaches.
export const stageIndex = (n: number, f: number | null) => (CUTS[n] ?? []).filter(cut => (f ?? 0) >= cut).length

export const stageFor = (f: number | null, mega: boolean, starter: Starter = 'charmander'): Stage => {
  const { stages, special } = LINES[starter]
  return mega ? special : stages[stageIndex(stages.length, f)]!
}

export const isHot = (c: PetCache, t: number) => c !== null && t < c.at + c.ttlMs

const hpColor = (p: number) => (p > 50 ? '#48d058' : p > 20 ? '#f8c000' : '#f85838')

const CARD_W = 200
const CARD_H = 52

// The battle HP box, drawn as SVG like the games' status panel.
export function hpBox(name: string, level: number, hpLeft: number | null, hot: boolean) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_W} ${CARD_H}" width="${CARD_W}" height="${CARD_H}">${hpCard(name, level, hpLeft, hot)}</svg>`
}

function hpCard(name: string, level: number, hpLeft: number | null, hot: boolean) {
  const W = CARD_W
  // "Mega Rayquaza" → "M.Rayquaza"; long names get a smaller font so they clear the symbol and level
  const label = name.replace(/^(Mega|Shiny|Alolan|Hisuian|Galarian|Gigantamax) /, m => `${m[0]}.`)
  const bar = 120
  const fillW = hpLeft === null ? 0 : Math.round((bar * Math.max(0, Math.min(100, hpLeft))) / 100)
  const sym = hot ? '♀' : '♂'
  const symColor = hot ? '#f85878' : '#3890f8'
  const hpText = hpLeft === null ? '??' : `${Math.round(hpLeft)}%`
  return (
    `<path d="M2 2 H${W - 14} L${W - 2} 50 H2 Z" fill="#f8f8d8" stroke="#404040" stroke-width="2"/>` +
    `<text x="8" y="19" font-family="Menlo,monospace" font-size="${label.length > 16 ? 10 : label.length > 14 ? 11 : 13}" font-weight="bold" fill="#404040">${label}</text>` +
    `<text x="${W - 62}" y="19" font-family="Menlo,monospace" font-size="13" font-weight="bold" fill="${symColor}">${sym}</text>` +
    `<text x="${W - 48}" y="19" font-family="Menlo,monospace" font-size="11" font-weight="bold" fill="#404040">Lv${level}</text>` +
    `<rect x="14" y="28" width="${bar + 28}" height="10" rx="3" fill="#404040"/>` +
    `<text x="17" y="36.5" font-family="Menlo,monospace" font-size="8" font-weight="bold" fill="#f8b800">HP</text>` +
    `<rect x="38" y="30" width="${bar}" height="6" rx="2" fill="#506858"/>` +
    `<rect x="38" y="30" width="${fillW}" height="6" rx="2" fill="${hpColor(hpLeft ?? 0)}"/>` +
    `<text x="${38 + bar}" y="48" text-anchor="end" font-family="Menlo,monospace" font-size="9" fill="#404040">${hpText}</text>`
  )
}

// Fliers and floaters hover over the base; the others stand on it.
const HOVERING: ReadonlySet<Stage> = new Set<Stage>([
  'Charizard', 'Mega Charizard X',
  'Rayquaza', 'Mega Rayquaza', 'Shiny Mega Rayquaza',
  'Origin Giratina', 'Shiny Origin Giratina',
  'Cosmog', 'Cosmoem', 'Necrozma', 'Ultra Necrozma',
])
const FLIES = (stage: Stage) => HOVERING.has(stage)

// The battle scene in one SVG: HP card top-left, oval base bottom-right, the sprite on (or over) it.
// Battle backdrops: a painted image (assets/bg/<name>.txt, a data: URL) with a small looping
// animation layer of its own drawn over it in SVG (SMIL), behind the card and the pet.
const rg = (id: string, c: string, a = 1) =>
  `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${a}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`
// a point that fades in and out, offset in time so a field of them twinkles
const twinkle = (x: number, y: number, r: number, c: string, i: number, dur = 2.6) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"><animate attributeName="opacity" values="1;0.15;1" dur="${dur}s" begin="${((i * 0.37) % dur).toFixed(2)}s" repeatCount="indefinite"/></circle>`
// a four-point glint, for crystals, snow sparkle and sea glitter
const glint = (x: number, y: number, s: number, c: string, i: number, dur = 2.4) =>
  `<path d="M${x} ${y - s} L${x + s * 0.25} ${y - s * 0.25} L${x + s} ${y} L${x + s * 0.25} ${y + s * 0.25} L${x} ${y + s} L${x - s * 0.25} ${y + s * 0.25} L${x - s} ${y} L${x - s * 0.25} ${y - s * 0.25} Z" fill="${c}" opacity="0">` +
  `<animate attributeName="opacity" values="0;1;0;0" keyTimes="0;0.15;0.35;1" dur="${dur}s" begin="${((i * 0.61) % dur).toFixed(2)}s" repeatCount="indefinite"/></path>`
// something that falls (snow, leaves, drips) from y0 by dy, drifting dx, looping
const fall = (shape: string, dx: number, dy: number, dur: number, begin: number) =>
  `<g>${shape}<animateTransform attributeName="transform" type="translate" values="0 0;${dx} ${dy}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>` +
  `<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.8;1" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></g>`
const bird = (x: number, y: number, dur: number, begin: number, W: number) =>
  `<path d="M${x} ${y} q3 -3 6 0 q3 -3 6 0" stroke="#2a1a30" stroke-width="1.2" fill="none">` +
  `<animateTransform attributeName="transform" type="translate" values="0 0;${W + 40} -10" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></path>`

const FX: Record<Exclude<Backdrop, 'none'>, (W: number, H: number) => string> = {
  field: (W, H) =>
    // sun shafts breathing through the big tree, cloud wisps drifting, butterflies, glints in the grass
    `<path d="M${W * 0.14} ${H * 0.08} L${W * 0.3} ${H * 0.12} L${W * 0.42} ${H * 0.5} L${W * 0.2} ${H * 0.52} Z" fill="#fff6c0" opacity="0.1"><animate attributeName="opacity" values="0.04;0.16;0.04" dur="5s" repeatCount="indefinite"/></path>` +
    `<g opacity="0.5" fill="#fff"><ellipse cx="${W * 0.45}" cy="${H * 0.3}" rx="16" ry="3"/><ellipse cx="${W * 0.78}" cy="${H * 0.26}" rx="20" ry="3.5"/>` +
    `<animateTransform attributeName="transform" type="translate" values="-8 0;12 0;-8 0" dur="22s" repeatCount="indefinite"/></g>` +
    [[W * 0.28, H * 0.66, '#f8f070'], [W * 0.55, H * 0.5, '#ffffff'], [W * 0.12, H * 0.76, '#e8b0f8']]
      .map(([x, y, c], i) =>
        `<g><path d="M${x} ${y} l-3 -2 l0 4 Z M${x} ${y} l3 -2 l0 4 Z" fill="${c}"><animate attributeName="opacity" values="1;0.35;1" dur="0.35s" repeatCount="indefinite"/></path>` +
        `<animateTransform attributeName="transform" type="translate" values="0 0;12 -6;22 2;8 6;0 0" dur="${7 + i * 2}s" repeatCount="indefinite"/></g>`)
      .join('') +
    [[W * 0.08, H * 0.86], [W * 0.2, H * 0.92], [W * 0.62, H * 0.9], [W * 0.85, H * 0.62]].map(([x, y], i) => glint(x!, y!, 2.5, '#fffbe0', i, 3)).join(''),
  cave: (W, H) =>
    // the crystals catching light, drips from the stalactites, a shimmer on the pooled water
    [[0.03, 0.22], [0.1, 0.36], [0.06, 0.47], [0.2, 0.05], [0.45, 0.2], [0.57, 0.3], [0.76, 0.24], [0.84, 0.17], [0.93, 0.1], [0.95, 0.38]]
      .map(([fx, fy], i) => glint(W * fx!, H * fy!, i % 3 ? 3 : 4.5, i % 2 ? '#d8b0ff' : '#b0f4ff', i, 2.6)).join('') +
    [[0.35, 0.1], [0.55, 0.12], [0.78, 0.16]]
      .map(([fx, fy], i) => fall(`<ellipse cx="${W * fx!}" cy="${H * fy!}" rx="0.9" ry="1.8" fill="#b8e8ff"/>`, 0, H * 0.45, 2 + i * 0.5, i * 0.9)).join('') +
    [0, 1, 2].map(i => `<rect x="${W * (0.18 + i * 0.07)}" y="${H * (0.56 + i * 0.04)}" width="${10 - i * 2}" height="0.8" fill="#c8f0ff" opacity="0"><animate attributeName="opacity" values="0;0.7;0" dur="2.4s" begin="${i * 0.7}s" repeatCount="indefinite"/></rect>`).join(''),
  sunset: (W, H) =>
    // the sun breathing, glitter on its path across the water, foam along the waves, birds crossing
    `<defs>${rg('sunhalo', '#ffe0a0', 0.55)}</defs>` +
    `<circle cx="${W * 0.39}" cy="${H * 0.4}" r="26" fill="url(#sunhalo)"><animate attributeName="r" values="22;30;22" dur="5s" repeatCount="indefinite"/></circle>` +
    [[0.38, 0.47], [0.4, 0.5], [0.37, 0.53], [0.41, 0.56], [0.39, 0.59], [0.36, 0.49]]
      .map(([fx, fy], i) => glint(W * fx!, H * fy!, 2.2, '#fff4c0', i, 1.8)).join('') +
    [[0.12, 0.505], [0.5, 0.515], [0.8, 0.505]]
      .map(([fx, fy], i) => `<rect x="${W * fx!}" y="${H * fy!}" width="22" height="1" rx="0.5" fill="#ffffff" opacity="0"><animate attributeName="opacity" values="0;0.8;0" dur="3s" begin="${i}s" repeatCount="indefinite"/>` +
        `<animateTransform attributeName="transform" type="translate" values="0 0;6 0" dur="3s" begin="${i}s" repeatCount="indefinite"/></rect>`).join('') +
    bird(-20, H * 0.18, 16, 0, W) + bird(-34, H * 0.24, 19, 4, W),
  forest: (W, H) =>
    // the god rays breathing, dust motes in the beam, fireflies along the moss, leaves drifting down
    `<path d="M${W * 0.16} 0 L${W * 0.3} 0 L${W * 0.44} ${H * 0.5} L${W * 0.3} ${H * 0.52} Z" fill="#fff8c8" opacity="0.08"><animate attributeName="opacity" values="0.03;0.15;0.03" dur="6s" repeatCount="indefinite"/></path>` +
    [[0.26, 0.2], [0.3, 0.3], [0.34, 0.38], [0.24, 0.12]]
      .map(([fx, fy], i) => `<circle cx="${W * fx!}" cy="${H * fy!}" r="0.7" fill="#fffbe0" opacity="0.8"><animateTransform attributeName="transform" type="translate" values="0 0;3 -4;6 1;0 0" dur="${6 + i}s" repeatCount="indefinite"/></circle>`).join('') +
    [[0.22, 0.52], [0.44, 0.56], [0.68, 0.5], [0.86, 0.53], [0.12, 0.66]]
      .map(([fx, fy], i) => `<g>${twinkle(W * fx!, H * fy!, 1.4, '#eaff8a', i, 2.8)}<animateTransform attributeName="transform" type="translate" values="0 0;4 -3;-2 -5;0 0" dur="${5 + i}s" repeatCount="indefinite"/></g>`).join('') +
    fall(`<ellipse cx="${W * 0.32}" cy="${H * 0.05}" rx="2" ry="0.9" fill="#b8a040"/>`, 26, H * 0.6, 7, 0) +
    fall(`<ellipse cx="${W * 0.75}" cy="${H * 0.08}" rx="2" ry="0.9" fill="#90a838"/>`, -20, H * 0.6, 8, 3.5),
  snow: (W, H) =>
    // mist drifting at the mountains' feet, snow falling at two depths, sparkle on the snowfield
    `<g fill="#ffffff" opacity="0.35"><ellipse cx="${W * 0.6}" cy="${H * 0.4}" rx="30" ry="4"/><ellipse cx="${W * 0.82}" cy="${H * 0.36}" rx="22" ry="3"/>` +
    `<animateTransform attributeName="transform" type="translate" values="-10 0;12 0;-10 0" dur="20s" repeatCount="indefinite"/></g>` +
    [[0.05, 0], [0.2, 1], [0.35, 2], [0.5, 3], [0.65, 4], [0.8, 5], [0.95, 6], [0.12, 7], [0.42, 8], [0.72, 9], [0.28, 10], [0.88, 11]]
      .map(([fx, i]) => fall(`<circle cx="${W * fx!}" cy="-4" r="${i! % 3 ? 0.9 : 1.6}" fill="#fff"/>`, i! % 2 ? 10 : -8, H + 8, i! % 3 ? 7 + (i! % 4) : 5, (i! * 0.55) % 6)).join('') +
    [[0.35, 0.68], [0.6, 0.62], [0.78, 0.75], [0.5, 0.86], [0.9, 0.66]].map(([fx, fy], i) => glint(W * fx!, H * fy!, 2, '#ffffff', i, 3)).join(''),
  night: (W, H) =>
    // the moon's glow breathing, stars twinkling, a shooting star over the milky way, valley mist, fireflies
    `<defs>${rg('moonhalo', '#c8dcff', 0.5)}</defs>` +
    `<circle cx="${W * 0.24}" cy="${H * 0.14}" r="22" fill="url(#moonhalo)"><animate attributeName="opacity" values="0.6;1;0.6" dur="5s" repeatCount="indefinite"/></circle>` +
    [[0.42, 0.06], [0.5, 0.16], [0.58, 0.04], [0.62, 0.24], [0.7, 0.1], [0.78, 0.2], [0.86, 0.06], [0.94, 0.14], [0.55, 0.28], [0.9, 0.28], [0.74, 0.03], [0.98, 0.04]]
      .map(([fx, fy], i) => twinkle(W * fx!, H * fy!, i % 4 ? 0.7 : 1.1, '#ffffff', i, 2.2 + (i % 3) * 0.6)).join('') +
    `<path d="M${W * 0.92} ${H * 0.05} l-30 12" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity="0"><animate attributeName="opacity" values="0;0;0.95;0" keyTimes="0;0.88;0.92;1" dur="8s" repeatCount="indefinite"/>` +
    `<animateTransform attributeName="transform" type="translate" values="0 0;0 0;-22 9" keyTimes="0;0.88;1" dur="8s" repeatCount="indefinite"/></path>` +
    `<g fill="#b8c8ff" opacity="0.25"><ellipse cx="${W * 0.45}" cy="${H * 0.52}" rx="34" ry="3"/><ellipse cx="${W * 0.72}" cy="${H * 0.49}" rx="24" ry="2.5"/>` +
    `<animateTransform attributeName="transform" type="translate" values="-8 0;10 0;-8 0" dur="18s" repeatCount="indefinite"/></g>` +
    [[0.1, 0.62], [0.22, 0.75], [0.3, 0.88], [0.88, 0.56], [0.06, 0.8]].map(([fx, fy], i) => twinkle(W * fx!, H * fy!, 1.2, '#c8f878', i + 3, 3.4)).join(''),
  volcano: (W, H) =>
    // the crater pulsing, embers rising from the eruption and the cracks, lavafalls glowing, smoke drifting
    `<defs>${rg('crater', '#ffb040', 0.6)}${rg('crack', '#ff6020', 0.5)}</defs>` +
    `<circle cx="${W * 0.75}" cy="${H * 0.2}" r="20" fill="url(#crater)"><animate attributeName="r" values="16;24;16" dur="2.6s" repeatCount="indefinite"/></circle>` +
    [0.72, 0.75, 0.78, 0.74, 0.77]
      .map((fx, i) => fall(`<circle cx="${W * fx}" cy="${H * 0.2}" r="${i % 2 ? 0.8 : 1.2}" fill="${i % 2 ? '#ffd060' : '#ff8030'}"/>`, (i - 2) * 6, -H * 0.18, 2 + (i % 3) * 0.5, i * 0.45)).join('') +
    [0.12, 0.2, 0.32, 0.5, 0.06]
      .map((fx, i) => fall(`<circle cx="${W * fx}" cy="${H * 0.85}" r="0.9" fill="#ffa040"/>`, i % 2 ? 6 : -6, -H * 0.45, 3 + (i % 3) * 0.6, i * 0.7)).join('') +
    [[0.1, 0.38], [0.37, 0.45], [0.93, 0.4]]
      .map(([fx, fy], i) => `<rect x="${W * fx! - 2}" y="${H * fy!}" width="4" height="${H * 0.1}" rx="2" fill="#ffd070" opacity="0.2"><animate attributeName="opacity" values="0.1;0.45;0.1" dur="1.8s" begin="${i * 0.5}s" repeatCount="indefinite"/></rect>`).join('') +
    `<ellipse cx="${W * 0.15}" cy="${H * 0.78}" rx="${W * 0.18}" ry="${H * 0.14}" fill="url(#crack)"><animate attributeName="opacity" values="0.4;1;0.4" dur="2.2s" repeatCount="indefinite"/></ellipse>` +
    `<g fill="#2a1414" opacity="0.3"><circle cx="${W * 0.76}" cy="${H * 0.06}" r="10"/><circle cx="${W * 0.82}" cy="${H * 0.02}" r="12"/>` +
    `<animateTransform attributeName="transform" type="translate" values="0 0;8 -4;0 0" dur="8s" repeatCount="indefinite"/></g>`,
}

export const BACKDROP_NAMES: Backdrop[] = ['none', 'field', 'cave', 'sunset', 'forest', 'snow', 'night', 'volcano']

// The backdrop layer: the painting cropped to fill W x H, its animation over it. The animation is
// drawn in the painting's own 240 x 160 frame (3:2), so it stays on what it belongs to however it crops.
export function backdropSvg(name: Exclude<Backdrop, 'none'>, W: number, H: number, paint: string) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
    `<svg viewBox="0 0 240 160" preserveAspectRatio="xMidYMid slice" width="${W}" height="${H}">` +
    `<image href="${paint}" width="240" height="160"/>` +
    FX[name](240, 160) +
    `</svg></svg>`
  )
}


// Where the sprite, base and card sit; the scene's height follows the stage.
function geometry(stage: Stage, spriteSvg: string) {
  const W = 240
  const href = spriteSvg.match(/href="([^"]+)"/)?.[1] ?? ''
  const sw = Number(spriteSvg.match(/viewBox="0 0 (\d+) (\d+)"/)?.[1] ?? 1)
  const sh = Number(spriteSvg.match(/viewBox="0 0 (\d+) (\d+)"/)?.[2] ?? 1)
  // drawn at the stage's height, unless that makes it wider than the scene can hold (Kyogre)
  const MAX_W = 200
  const dh = Math.round(Math.min(HEIGHT(stage), (sh * MAX_W) / sw))
  const dw = Math.round((sw * dh) / sh)
  const cx = W - 6 - Math.max(dw, 90) / 2
  const rx = Math.max(dw / 2, 40) + 6
  const lift = FLIES(stage) ? 24 : 0
  const x = cx - dw / 2
  // Top of the sprite level with the card's pointed bottom-right corner (card y 50, at 0.7 scale, offset 4);
  // the card ends there, so even a wide sprite never overlaps it.
  const y = 4 + 50 * 0.7
  const cy = y + dh - 4 + lift
  const H = cy + 16
  return { W, H, href, dw, dh, cx, cy, rx, x, y }
}

export const sceneHeight = (stage: Stage, spriteSvg: string) => geometry(stage, spriteSvg).H

// The front layer: HP card, base and pet, transparent elsewhere so the backdrop shows through.
export function scene(stage: Stage, card: string, spriteSvg: string) {
  const { W, H, href, dw, dh, cx, cy, rx, x, y } = geometry(stage, spriteSvg)
  const bob = FLIES(stage)
    ? '<animateTransform attributeName="transform" type="translate" values="0 0;0 6;0 0" dur="2.4s" repeatCount="indefinite"/>'
    : ''
  const shadow = FLIES(stage)
    ? `<ellipse cx="${cx}" cy="${cy}" rx="${rx * 0.55}" ry="5" fill="#000" opacity="0.18"><animate attributeName="rx" values="${rx * 0.45};${rx * 0.55};${rx * 0.45}" dur="2.4s" repeatCount="indefinite"/></ellipse>`
    : ''
  const scale = 0.7
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
    `<g transform="translate(4 4) scale(${scale})">${card}</g>` +
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="14" fill="#c8c8b8" stroke="#888878" stroke-width="2"/>` +
    `<ellipse cx="${cx}" cy="${cy - 2}" rx="${rx - 8}" ry="9" fill="#e8e8d8"/>` +
    shadow +
    `<g>${bob}<image href="${href}" x="${x}" y="${y}" width="${dw}" height="${dh}" style="image-rendering:pixelated"/></g>` +
    `</svg>`
  )
}

const svgs = new Map<string, string>()
const paints = new Map<string, string>()

async function paint($: EngineInterface, name: Exclude<Backdrop, 'none'>) {
  let uri = paints.get(name)
  if (uri === undefined) {
    uri = (await $.fs.read(`${$.plugin.root}/assets/bg/${name}.txt`)).trim()
    paints.set(name, uri)
  }
  return uri
}

async function sprite($: EngineInterface, stage: Stage) {
  return asset($, FORMS[stage].file)
}

// Each user's own data folder: the sprites and the window's Electron that setup downloads
// (tools/setup.sh), kept outside the plugin so an update never wipes them.
let data: string | undefined
async function dataDir($: EngineInterface) {
  data ??= `${(await $.env.get('HOME').catch(() => undefined)) ?? '/tmp'}/.pokepet`
  return data
}

// A sprite as an SVG wrapping its animated GIF, sized from the GIF's own header. The pet shows only
// in the desktop window, which has no size limit, so the GIF is used whole.
async function asset($: EngineInterface, name: string) {
  const cached = svgs.get(name)
  if (cached !== undefined) return cached
  try {
    const { base64 } = await $.fs.read(`${await dataDir($)}/sprites/${name}.gif`, { as: 'bytes' })
    const head = atob(base64.slice(0, 16))
    const w = head.charCodeAt(6) | (head.charCodeAt(7) << 8)
    const h = head.charCodeAt(8) | (head.charCodeAt(9) << 8)
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">` +
      `<image href="data:image/gif;base64,${base64}" width="${w}" height="${h}" style="image-rendering:pixelated"/></svg>`
    svgs.set(name, svg)
    return svg
  } catch {
    // not downloaded (yet): a Poké Ball stands in, and is not cached, so the sprite shows once setup has it
    return PLACEHOLDER
  }
}

const PLACEHOLDER =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">' +
  '<image href="data:image/svg+xml;base64,' +
  btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="#fff" stroke="#333" stroke-width="3"/><path d="M3 24a21 21 0 0 1 42 0z" fill="#e33" stroke="#333" stroke-width="3"/><circle cx="24" cy="24" r="6" fill="#fff" stroke="#333" stroke-width="3"/></svg>') +
  '" width="48" height="48"/></svg>'

// Runs setup in the background (tools/setup.sh): sprites, then Electron, then it opens the window.
// One run at a time; a run older than 15 minutes is taken as dead.
async function startSetup($: EngineInterface) {
  const dir = await dataDir($)
  const lock = `${dir}/setup.running`
  const since = Number(await $.fs.read(lock).catch(() => '0')) || 0
  if ((await $.clock.now()) - since < 15 * 60_000) return false
  await $.fs.write(lock, String(await $.clock.now()))
  await $.process.run([
    '/bin/sh',
    '-c',
    '( /bin/sh "$0" "$1" > "$1/setup.log" 2>&1; rm -f "$1/setup.running" ) </dev/null >/dev/null 2>&1 &',
    `${$.plugin.root}/tools/setup.sh`,
    dir,
  ])
  return true
}

async function isSetUp($: EngineInterface) {
  return $.fs.read(`${await dataDir($)}/setup.done`).then(
    () => true,
    () => false,
  )
}

// Notes what the pet last did in /tmp/pokepet/<session>.status, so a pet that does not show can be
// diagnosed from outside the chat.
async function noteStatus($: EngineInterface, status: Record<string, unknown>) {
  await $.fs
    .write(`${WINDOW_DIR}/${await $.session.id()}.status`, JSON.stringify({ at: await $.clock.now(), ...status }))
    .catch(() => {})
}

// The desktop window (../window): every chat writes its scene here when the app draws its pet, and
// the window shows the chat that drew most recently, i.e. the one you have open.
const WINDOW_DIR = '/tmp/pokepet'
const PANE = { id: 'pet', title: 'Pokémon' } as const
type Layer = { svg: string; left: number; top: number }
let lastScene = ''

async function publish($: EngineInterface, H: number, layers: Layer[], meta: Record<string, unknown>) {
  const id = await $.session.id()
  const scene = JSON.stringify({ H, layers, meta })
  // the scene only when it changed (it can be 200 KB); the "drew just now" stamp every time
  if (scene !== lastScene) {
    await $.fs.write(`${WINDOW_DIR}/${id}.scene.json`, scene)
    lastScene = scene
  }
  await $.fs.write(`${WINDOW_DIR}/${id}.seen`, String(await $.clock.now()))
}

async function launchWindow($: EngineInterface) {
  // the window's own Electron, installed by setup into the data folder; -n starts a fresh
  // instance, and the window's single-instance lock makes a second one exit
  const electron = `${await dataDir($)}/runtime/node_modules/electron/dist/Electron.app`
  await $.process.run(['/usr/bin/open', '-n', '-g', '-a', electron, '--args', `${$.plugin.root}/window`])
}

// A pick in the desktop window's menu arrives as DIR/request.json for the chat on show; that
// chat applies it as if typed after /pokepet. Only fresh requests count, each once.
let lastRequest = ''
async function takeRequest($: EngineInterface) {
  const raw = await $.fs.read(`${WINDOW_DIR}/request.json`).catch(() => '')
  if (raw === '') return
  const req = JSON.parse(raw) as { id: string; session: string; want: string; at: number }
  if (req.id === lastRequest || req.session !== (await $.session.id())) return
  lastRequest = req.id
  if ((await $.clock.now()) - req.at > 10_000) return
  $.ui.toast(await applyPet($, req.want))
}

// What the desktop window's menu lists: every partner, backdrop and rare visitor.
async function writeCatalog($: EngineInterface) {
  const catalog = {
    starters: STARTERS.map(id => ({ id, label: LINES[id].stages[0], gen: LINES[id].gen })),
    backdrops: BACKDROP_NAMES,
    rares: RARES,
  }
  await $.fs.write(`${WINDOW_DIR}/catalog.json`, JSON.stringify(catalog))
}

export const register: Register = on => {
  let threshold: number | undefined // module var is fine: re-read after a reload

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'pokepet',
      description: 'Pick the pet in the desktop window, its backdrop, or a rare visitor',
      argumentHint: `${STARTERS.join(' | ')} | random-pokemon | dock | undock | window on|off | setup | ${[...BACKDROP_NAMES, 'random'].join(' | ')} | summon <${RARES.join('|')}|off>`,
    })
    const docked = (await $.store.get('dock')) === 'on'
    // first run (or a setup that did not finish): fetch the sprites and the window in the background
    if (!(await isSetUp($)) && (await startSetup($).catch(() => false))) {
      $.ui.toast('pokepet is setting up: downloading sprites and its window. Your pet appears in a minute or two.')
    } else if (docked) {
      // unasked, the app seats it only in a wide enough window; /pokepet dock always does
      await $.ui.open(PANE).catch(() => {})
    } else if ((await $.store.get('window')) !== 'off') {
      await launchWindow($).catch(() => {})
    }
    if (!(await read($, rareRolled))) {
      await update($, rareRolled, () => true)
      if (roll(RARE_ODDS) === 0) {
        const kind = RARES[roll(RARES.length)]!
        await update($, rare, () => kind)
        $.ui.toast(`A wild ${rareName(kind, false)} appeared!`)
      }
    }
    // $.store keeps the partner across sessions: a starter's name, or 'random' for a new one each session
    const savedStarter = await $.store.get('starter')
    if (savedStarter === 'random') {
      if (!(await read($, partnerRolled))) {
        const pick = STARTERS[roll(STARTERS.length)]!
        await update($, starter, () => pick)
        await update($, partnerRolled, () => true)
        if ((await read($, rare)) === null) $.ui.toast(`Your partner this chat: ${LINES[pick].stages[0]}!`)
      }
    } else if (STARTERS.includes(savedStarter as Starter)) {
      await update($, starter, () => savedStarter as Starter)
    }
    // $.store keeps the choice across sessions: a backdrop's name, or 'random' for a new draw each session
    const saved = await $.store.get('bg')
    if (saved === 'random') {
      if (!(await read($, rolled))) {
        const pick = randomBackdrop()
        await update($, bg, () => pick)
        await update($, rolled, () => true)
      }
    } else if (BACKDROP_NAMES.includes(saved as Backdrop)) {
      await update($, bg, () => saved as Backdrop)
    }
    await writeCatalog($).catch(() => {})
    $.clock.every(800, () => takeRequest($).catch(() => {}))
    $.clock.every(15_000, async () => {
      const t = await $.clock.now()
      await update($, now, () => t)
    })
    return next(e)
  })

  // a closed chat never counts as the one on screen
  on('session.end', async ($, e, next) => {
    await $.fs.write(`${WINDOW_DIR}/${await $.session.id()}.seen`, '0').catch(() => {})
    return next(e)
  })

  on('command.run', { command: 'pokepet' }, async ($, e) => ({ text: await applyPet($, e.args) }))

  // Cache heat: the main loop's last request, and the lifetime its cache write was given.
  on('turn.step', async function* ($, e, next) {
    if (e.agentId !== undefined) return yield* next(e)
    const at = await $.clock.now()
    const r = yield* next(e)
    const u = r.usage
    await update($, cache, prev => {
      const ttlMs =
        (u?.ephemeral_1h_input_tokens ?? 0) > 0 ? ONE_HOUR
        : (u?.ephemeral_5m_input_tokens ?? 0) > 0 ? FIVE_MIN
        : prev?.ttlMs ?? FIVE_MIN // a pure cache read keeps the lifetime of the last write
      return { at, ttlMs }
    })
    await update($, now, () => at)
    return r
  })

  on('session.measure', async ($, e, next) => {
    const five = e.rateLimits.find(l => l.kind === 'five_hour')
    if (five) await update($, hp, () => Math.max(0, 100 - five.percentUsed))

    if (threshold === undefined) {
      try {
        const u = await $.session.usage({ breakdown: 'summary' })
        const b = u.context.breakdown
        threshold = b?.autoCompactThreshold ?? b?.rawMaxTokens ?? e.context.window
      } catch {
        threshold = e.context.window
      }
    }
    const tokens = e.context.tokens
    if (tokens !== undefined && threshold) {
      const pct = Math.min(100, Math.round((tokens / threshold) * 100))
      await update($, fill, () => pct)
    }
    return next(e)
  })

  on('session.compact', async ($, e, next) => {
    const r = await next(e)
    // Only the main conversation's real compaction evolves; precompute is a dry run.
    if (!e.agentId && e.trigger !== 'precompute' && !r.skip) {
      const was = await read($, isMega)
      await update($, isMega, () => true)
      const line = LINES[await read($, starter)]
      if (!was) $.ui.toast(`${line.stages.at(-1)} is reacting to the compaction... ${line.special}!`)
    }
    return r
  })

  // Docked: the same scene in the Claude app's side panel (`/pokepet dock`), this chat's own pet.
  on('ui.render', { component: 'Pane', requestId: PANE.id }, async ($, e) => {
    try {
      return await drawPet($, e)
    } catch (err) {
      await noteStatus($, { error: String((err as Error)?.stack ?? err).slice(0, 2000) })
      const { Text } = $.ui.resolve(e)
      return <Text>The pet could not be drawn: see /tmp/pokepet</Text>
    }
  })

  // While docked, the app's right-click menu offers to send the pet back to its desktop window.
  on('ui.render', { component: 'ContextMenu' }, async ($, e, next) => {
    if ((await $.store.get('dock').catch(() => undefined)) !== 'on') return next(e)
    const { Box, Button } = $.ui.resolve(e)
    const detach = async () => $.ui.toast(await applyPet($, 'undock'))
    return (
      <Box flexDirection="column">
        {await next(e)}
        <Button key="pokepet-detach" onPress={detach}>
          Detach pet to desktop window
        </Button>
      </Box>
    )
  })

  // The pet shows only in the desktop window (../window). The band above the input stays empty, but
  // the app asking a chat to draw it is the sign that chat is on screen: the scene is published for
  // the window then.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface === 'desktop' || e.surface === 'mobile') {
      try {
        await drawPet($, e)
      } catch (err) {
        // a pet that fails to draw says why in its status file instead of vanishing silently
        await noteStatus($, { error: String((err as Error)?.stack ?? err).slice(0, 2000) })
      }
    }
    return next(e)
  })
}

async function drawPet($: EngineInterface, e: Parameters<EngineInterface['ui']['resolve']>[0]) {
  {
    const f = await read($, fill)
    const mega = await read($, isMega)
    const stage = stageFor(f, mega, await read($, starter))
    const visitor = await read($, rare)
    // a rare visitor takes the partner's place for the session
    const name = visitor === null ? stage : rareName(visitor, mega)
    const level = Math.max(1, f ?? 1)
    const hpLeft = await read($, hp)
    const hot = isHot(await read($, cache), await read($, now))
    const ui = $.ui.resolve(e)
    const { Box, Text } = ui

    // Terminal and VS Code draw no SVG: the same facts as one text line.
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      const bars = hpLeft === null ? 0 : Math.round(hpLeft / 10)
      return (
        <Text>
          <Text bold>{`${name} `}</Text>
          <Text color={hot ? '#f85878' : '#3890f8'}>{hot ? '♀' : '♂'}</Text>
          <Text>{` Lv${level} HP `}</Text>
          <Text color={hpColor(hpLeft ?? 0)}>{'▓'.repeat(bars)}</Text>
          <Text dimColor>{`${'░'.repeat(10 - bars)} ${hpLeft === null ? '??' : `${Math.round(hpLeft)}%`}`}</Text>
        </Text>
      )
    }

    const { Svg } = $.ui.resolve(e as typeof e & { surface: 'desktop' })
    const label = `${name}, level ${level}, ${hpLeft === null ? 'HP unknown' : `${Math.round(hpLeft)}% of 5-hour limit left`}, cache ${hot ? 'hot' : 'cold'}`
    const back = await read($, bg)
    // a painting that is missing or unreadable leaves the backdrop off rather than the whole widget
    const uri = back === 'none' ? null : await paint($, back).catch(() => null)
    let H: number
    let front: string
    let letters: { svg: string; left: number; top: number }[] = []
    if (visitor === null) {
      const spr = await sprite($, stage)
      H = sceneHeight(stage, spr)
      front = scene(stage, hpCard(stage, level, hpLeft, hot), spr)
    } else {
      const files = RARE_FILES[visitor]
      const sprites = Object.fromEntries(await Promise.all(files.map(async k => [k, await asset($, k)] as const)))
      H = RARE_H
      ;({ front, letters } = rareScene(visitor, f, mega, hpCard(name, level, hpLeft, hot), sprites))
    }
    // Layers: the painted backdrop and its animation behind, the card and pet in front (and, for
    // Unown, one small layer per letter).
    const backSvg = back !== 'none' && uri !== null ? backdropSvg(back, 240, H, uri) : null
    // what this chat has picked, so the window's menu can tick it
    const meta = {
      name,
      starter: await read($, starter),
      savedStarter: await $.store.get('starter').catch(() => undefined),
      bg: back,
      savedBg: await $.store.get('bg').catch(() => undefined),
      rare: visitor,
      window: await $.store.get('window').catch(() => undefined),
      dock: await $.store.get('dock').catch(() => undefined),
    }
    void publish(
      $,
      H,
      [...(backSvg === null ? [] : [{ svg: backSvg, left: 0, top: 0 }]), { svg: front, left: 0, top: 0 }, ...letters],
      meta,
    ).catch(() => {})
    return (
      <Box position="relative" width={240} height={H}>
        {back !== 'none' && uri !== null && (
          <Box position="absolute" top={0} left={0}>
            <Svg source={backSvg ?? ''} alt={`${back} backdrop`} width={240} height={H} />
          </Box>
        )}
        <Box position="absolute" top={0} left={0}>
          <Svg source={front} alt={label} width={240} height={H} />
        </Box>
        {letters.map((l, k) => (
          <Box key={`letter-${k}`} position="absolute" top={l.top} left={l.left}>
            <Svg source={l.svg} alt={k === 0 ? 'Unown' : ' '} />
          </Box>
        ))}
      </Box>
    )
  }
}

// What /pokepet <args> does; the desktop window's menu sends the same words.
async function applyPet($: EngineInterface, args: string): Promise<string> {
  const want = args.trim().toLowerCase()
  if (want === 'setup') {
    const started = await startSetup($)
    return started
      ? 'pokepet setup is running in the background (sprites, then the window). Log: ~/.pokepet/setup.log'
      : 'pokepet setup is already running. Log: ~/.pokepet/setup.log'
  }
  if (want === 'summon' || want.startsWith('summon ')) {
    const which = want.slice(6).trim()
    if (which === 'off') {
      await update($, rare, () => null)
      return 'The rare Pokémon left. Your partner is back.'
    }
    if (!RARES.includes(which as Rare)) {
      return `Summon one of: ${RARES.join(', ')}, or "off" to send it away.`
    }
    await update($, rare, () => which as Rare)
    return `A wild ${rareName(which as Rare, false)} appeared! (summoned)`
  }
  if (STARTERS.includes(want as Starter)) {
    await update($, rare, () => null)
    await update($, starter, () => want as Starter)
    await $.store.set('starter', want)
    const line = LINES[want as Starter]
    return `${line.stages[0]} is your partner now: ${line.stages.join(' → ')}, and ${line.special} after a compaction.`
  }
  if (want === 'window' || want === 'window on') {
    await $.store.set('window', 'on')
    await launchWindow($).catch(() => {})
    return 'Pet window is on: it shows the pet of the chat you have open.'
  }
  if (want === 'dock') {
    await $.store.set('dock', 'on')
    const opened = await $.ui.open(PANE)
    return opened.isPlaced
      ? 'Your pet is in the Claude side panel now. Right-click → "Detach pet to desktop window" (or /pokepet undock) brings it back out.'
      : 'Your pet will sit in the Claude side panel. If it is not showing, type /pokepet dock in this chat.'
  }
  if (want === 'undock') {
    await $.store.set('dock', 'off')
    await $.ui.close({ id: PANE.id }).catch(() => {})
    await $.store.set('window', 'on')
    await launchWindow($).catch(() => {})
    return 'Your pet is back in its desktop window.'
  }
  if (want === 'window off') {
    await $.store.set('window', 'off')
    return 'Pet window stays off in new chats. Quit the open one from the menu-bar Poké Ball.'
  }
  if (want === 'random-pokemon') {
    const pick = STARTERS[roll(STARTERS.length)]!
    await update($, rare, () => null)
    await update($, starter, () => pick)
    await update($, partnerRolled, () => true)
    await $.store.set('starter', 'random')
    return `A random partner each new chat. This one: ${LINES[pick].stages[0]}.`
  }
  if (want === 'random') {
    const pick = randomBackdrop()
    await update($, bg, () => pick)
    await update($, rolled, () => true)
    await $.store.set('bg', 'random')
    return `Random backdrop each new session. This one: ${pick}.`
  }
  if (want !== '') {
    if (!BACKDROP_NAMES.includes(want as Backdrop)) {
      return `Nothing called "${want}". Pick a partner (${[...STARTERS, 'random-pokemon'].join(', ')}) or a backdrop (${[...BACKDROP_NAMES, 'random'].join(', ')}).`
    }
    await update($, bg, () => want as Backdrop)
    await $.store.set('bg', want)
  }
  return want === '' ? 'Your pet is in its desktop window (`/pokepet window on` if you closed it).' : `Backdrop set to ${want}.`
}
