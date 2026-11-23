import { expect, mock, test } from 'claude-code/testing'

import { lettersShown, rareName, rareScene, skyTint, starsLit } from './rare'
import { BACKDROP_NAMES, backdropSvg, hpBox, isHot, randomBackdrop, scene, stageFor, stageIndex, STARTERS } from './register'

const PANE = {
  plugin: 'pokepet',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 20,
    bodyColumns: 60,
    scroll: { offset: 0, bodyRows: 19 },
    view: {},
  },
} as const

const MSGS = [{ role: 'user', text: 'hi', toolUses: [] }] as any
const GIF_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" width="1" height="1"><image href="data:image/gif;base64,R0lGODdhAQABAIAAAAAAAAAAACwAAAAAAQABAAAIBAABBAQAOw==" width="1" height="1" style="image-rendering:pixelated"/></svg>'

const measure = (tokens: number, used = 27) => ({
  context: { tokens, window: 1000 },
  rateLimits: [{ kind: 'five_hour', percentUsed: used }],
  changed: ['context' as const],
})

// The pet shows only in the desktop window: the band stays empty, and the scene the window draws is
// what the mod publishes. watch() records those writes; shown() reads the HP card back out of them.
const watch = (on: any) => {
  const writes: Record<string, string> = {}
  on('fs.write', (_: any, e: any) => ((writes[e.path] = e.text), { value: undefined }))
  on('session.id', () => ({ value: 'chat-t' }))
  return writes
}
const shown = async ($: any, writes: Record<string, string>) => {
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Svg' })).toBeFalsy()
  await ui.unmount()
  const { layers } = JSON.parse(writes['/tmp/pokepet/chat-t.scene.json'] ?? '{"layers":[]}')
  const front = layers.map((l: any) => l.svg).find((s: string) => s.includes('>HP</text>')) ?? ''
  const [label, sym, lv, , hpText] = [...front.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1])
  return `${label} ${sym} ${lv} HP ${hpText}`
}

test('stage, level, HP and gender follow the session', async ($, on) => {
  const writes = watch(on)
  on('session.usage', () => ({ value: { context: { window: 1000, breakdown: { autoCompactThreshold: 1000, rawMaxTokens: 1000 } } } as any }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('ui.toast', () => ({ value: undefined }))
  on('fs.read', () => ({ value: GIF_SVG }))
  on('session.compact', (_, e) => (e.instructions === 'skip' ? { skip: 'no' } : { messages: MSGS }))

  expect(await shown($, writes)).toBe('Charmander ♂ Lv1 HP ??')

  await $.session.measure(measure(500))
  expect(await shown($, writes)).toBe('Charmeleon ♂ Lv50 HP 73%')

  await $.session.measure(measure(900, 85))
  expect(await shown($, writes)).toBe('Charizard ♂ Lv90 HP 15%')

  // A skipped compaction, a subagent's and a precompute do not evolve.
  await $.session.compact({ trigger: 'manual', messages: MSGS, instructions: 'skip' })
  await $.session.compact({ trigger: 'auto', messages: MSGS, agentId: 'a1' })
  await $.session.compact({ trigger: 'precompute', messages: MSGS })
  expect(await shown($, writes)).toMatch(/^Charizard /)

  await $.session.compact({ trigger: 'auto', messages: MSGS })
  await $.session.measure(measure(100))
  expect(await shown($, writes)).toBe('M.Charizard X ♂ Lv10 HP 73%')
})

test('cache heat and the HP box', () => {
  expect(isHot(null, 0)).toBe(false)
  expect(isHot({ at: 1000, ttlMs: 300_000 }, 200_000)).toBe(true)
  expect(isHot({ at: 1000, ttlMs: 300_000 }, 302_000)).toBe(false)
  const box = hpBox('Charizard', 42, 73, true)
  expect(box).toContain('♀')
  expect(box).toContain('Lv42')
  expect(box).toContain('73%')
  expect(hpBox('Charizard', 42, null, false)).toContain('♂')
})

test('every backdrop has its painting and an animation of its own', () => {
  expect(BACKDROP_NAMES).toEqual(['none', 'field', 'cave', 'sunset', 'forest', 'snow', 'night', 'volcano'])
  for (const b of ['field', 'cave', 'sunset', 'forest', 'snow', 'night', 'volcano'] as const) {
    const svg = backdropSvg(b, 240, 120, 'data:image/jpeg;base64,AAAA')
    expect(svg).toContain('href="data:image/jpeg;base64,AAAA"')
    expect(svg).toMatch(/<animate(Transform)? /)
    // the painting first, so the animation draws over it
    expect(svg.indexOf('<image')).toBeLessThan(svg.indexOf('<animate'))
  }
  // the front layer carries no backdrop of its own
  expect(scene('Charmander', '', GIF_SVG)).not.toContain('preserveAspectRatio')
})

test('random draws only painted backdrops, and reaches each of them', () => {
  const seen = new Set<string>()
  for (let i = 0; i < 400; i++) seen.add(randomBackdrop())
  expect(seen.has('none')).toBe(false)
  expect([...seen].sort()).toEqual(['cave', 'field', 'forest', 'night', 'snow', 'sunset', 'volcano'])
})

test('a new session with random saved draws a painted backdrop', async ($, on) => {
  // the 1-in-20 rare roll is already taken, so the partner shows every run
  on('state.get', (_, e: any, next: any) => (e.key === 'rareRolled' ? { value: { value: true, version: 1 } } : next(e)))
  on('store.get', (_, e: any) => ({ value: e.key === 'bg' ? 'random' : undefined }))
  on('command.register', () => ({ value: { command: 'pokepet' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  const drawn: string[] = []
  on('fs.read', (_, e: any) => {
    const m = String(e.path).match(/assets\/bg\/(\w+)\.txt$/)
    if (m) drawn.push(m[1]!)
    return { value: m ? 'data:image/jpeg;base64,AAAA' : GIF_SVG }
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.unmount()
  expect(drawn.length).toBeGreaterThan(0)
  expect(['cave', 'field', 'forest', 'night', 'snow', 'sunset', 'volcano']).toContain(drawn[0])
})

test('each starter evolves along its own line', () => {
  expect(STARTERS).toEqual(['charmander', 'bulbasaur', 'squirtle', 'chikorita', 'cyndaquil', 'totodile', 'treecko', 'torchic', 'mudkip', 'pikachu', 'groudon', 'kyogre', 'rayquaza', 'mewtwo', 'giratina', 'zacian', 'cosmog', 'necrozma', 'typenull', 'kyurem', 'turtwig', 'chimchar', 'piplup', 'snivy', 'tepig', 'oshawott', 'chespin', 'fennekin', 'froakie', 'rowlet', 'litten', 'popplio', 'grookey', 'scorbunny', 'sobble', 'sprigatito', 'fuecoco', 'quaxly'])
  // the special-form rule on the new lines: a Mega, else a special form, else Shiny
  expect(['tepig', 'oshawott', 'froakie', 'grookey', 'chespin', 'quaxly'].map(s => stageFor(0, true, s as any))).toEqual(['Mega Emboar', 'Hisuian Samurott', 'Ash-Greninja', 'Gigantamax Rillaboom', 'Shiny Chesnaught', 'Shiny Quaquaval'])
  expect([10, 50, 90].map(f => stageFor(f, false, 'cosmog'))).toEqual(['Cosmog', 'Cosmoem', 'Solgaleo'])
  expect(stageFor(10, true, 'cosmog')).toBe('Dusk Mane Necrozma')
  expect([10, 60].map(f => stageFor(f, false, 'kyurem')).concat(stageFor(60, true, 'kyurem'))).toEqual(['Kyurem', 'White Kyurem', 'Black Kyurem'])
  // legendaries transform at 50%, then go Shiny after a compaction; Mewtwo swaps Megas
  expect([0, 49, 50, 100].map(f => stageFor(f, false, 'rayquaza'))).toEqual(['Rayquaza', 'Rayquaza', 'Mega Rayquaza', 'Mega Rayquaza'])
  expect(stageFor(10, true, 'rayquaza')).toBe('Shiny Mega Rayquaza')
  expect([stageFor(60, false, 'mewtwo'), stageFor(60, true, 'mewtwo')]).toEqual(['Mega Mewtwo Y', 'Mega Mewtwo X'])
  expect([10, 50, 90].map(f => stageFor(f, false, 'cyndaquil'))).toEqual(['Cyndaquil', 'Quilava', 'Typhlosion'])
  // no Mega with a sprite: the regional form stands in
  expect(stageFor(10, true, 'cyndaquil')).toBe('Hisuian Typhlosion')
  expect([10, 50, 90].map(f => stageFor(f, false, 'pikachu'))).toEqual(['Pichu', 'Pikachu', 'Raichu'])
  expect(stageFor(10, true, 'pikachu')).toBe('Alolan Raichu')
  expect(stageFor(90, true, 'torchic')).toBe('Mega Blaziken')
  // three stages split at 40% / 75%; a line with only two splits at 50%
  expect([0, 39, 40, 74, 75, 100].map(f => stageIndex(3, f))).toEqual([0, 0, 1, 1, 2, 2])
  expect([0, 49, 50, 100].map(f => stageIndex(2, f))).toEqual([0, 0, 1, 1])
  expect(stageFor(10, true, 'chikorita')).toBe('Mega Meganium')
  expect(stageFor(10, true, 'totodile')).toBe('Mega Feraligatr')
  expect([10, 50, 90].map(f => stageFor(f, false, 'bulbasaur'))).toEqual(['Bulbasaur', 'Ivysaur', 'Venusaur'])
  expect(stageFor(10, true, 'bulbasaur')).toBe('Mega Venusaur')
  expect([10, 50, 90].map(f => stageFor(f, false, 'squirtle'))).toEqual(['Squirtle', 'Wartortle', 'Blastoise'])
  expect(stageFor(10, true, 'squirtle')).toBe('Mega Blastoise')
  expect(stageFor(10, true)).toBe('Mega Charizard X')
})

test('a saved starter carries into a new session', async ($, on) => {
  const writes = watch(on)
  // the 1-in-20 rare roll is already taken, so the partner shows every run
  on('state.get', (_, e: any, next: any) => (e.key === 'rareRolled' ? { value: { value: true, version: 1 } } : next(e)))
  on('store.get', (_, e: any) => ({ value: e.key === 'starter' ? 'squirtle' : undefined }))
  on('command.register', () => ({ value: { command: 'pokepet' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('fs.read', () => ({ value: GIF_SVG }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await shown($, writes)).toBe('Squirtle ♂ Lv1 HP ??')
})

test('rare encounters show progress their own way', () => {
  const spr = (name: string) => `<svg viewBox="0 0 30 34"><image href="data:image/gif;base64,${name}"/></svg>`
  const sprites = Object.fromEntries(
    ['celebi', 'shiny-celebi', 'jirachi', 'shiny-jirachi', 'unown-c', 'unown-l', 'unown-a', 'unown-u', 'unown-d', 'unown-e', 'unown-question', 'unown-exclamation'].map(n => [n, spr(n)]),
  )
  // Celebi: dawn pink at the start, night blue at the end; a compaction rewinds to dawn and turns it Shiny
  expect(skyTint(0).color).toBe('#ff8ec0')
  expect(skyTint(100).color).toBe('#0a1450')
  expect(skyTint(50).opacity).toBeGreaterThan(0.04)
  const rewound = rareScene('celebi', 90, true, '', sprites).front
  expect(rewound).toContain('shiny-celebi')
  expect(rewound).toContain('fill="#ff8ec0"')
  expect(rareName('celebi', true)).toBe('Shiny Celebi')
  // Unown: one more letter of CLAUDE per sixth of the context; a compaction breaks it into ?!?
  expect([0, 10, 17, 50, 84, 100].map(lettersShown)).toEqual([1, 1, 2, 3, 6, 6])
  const half = rareScene('unown', 50, false, '', sprites).letters
  expect(half.map(l => l.svg.includes('opacity="1"'))).toEqual([true, true, true, false, false, false])
  expect(rareScene('unown', 50, true, '', sprites).letters.map(l => /unown-(\w+)/.exec(l.svg)?.[1])).toEqual(['question', 'exclamation', 'question'])
  // Jirachi: a wish star per seventh of the context, asleep early, the wish shoots off after a compaction
  expect([0, 14, 15, 50, 99, 100].map(starsLit)).toEqual([0, 0, 1, 3, 6, 7])
  expect(rareScene('jirachi', 5, false, '', sprites).front).toContain('>z<')
  const granted = rareScene('jirachi', 40, true, '', sprites).front
  expect(granted).toContain('shiny-jirachi')
  expect((granted.match(/values="0 0;-?\d+ -90"/g) ?? []).length).toBe(7)
})

test('a new session with random-pokemon saved draws a partner from the lines', async ($, on) => {
  const writes = watch(on)
  on('state.get', (_, e: any, next: any) => (e.key === 'rareRolled' ? { value: { value: true, version: 1 } } : next(e)))
  on('store.get', (_, e: any) => ({ value: e.key === 'starter' ? 'random' : undefined }))
  on('command.register', () => ({ value: { command: 'pokepet' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.toast', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('fs.read', () => ({ value: GIF_SVG }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const firstStages = STARTERS.map(s => stageFor(0, false, s))
  const name = (await shown($, writes)).split(' ♂')[0]
  expect(firstStages).toContain(name)
})

test('drawing the pet publishes its scene for the desktop window', async ($, on) => {
  const writes: Record<string, string> = {}
  on('fs.write', (_, e: any) => ((writes[e.path] = e.text), { value: undefined }))
  on('fs.read', () => ({ value: GIF_SVG }))
  on('session.id', () => ({ value: 'chat-1' }))
  on('clock.now', () => ({ value: 1234 }))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.unmount()
  const scene = JSON.parse(writes['/tmp/pokepet/chat-1.scene.json'] ?? '{}')
  expect(scene.H).toBeGreaterThan(0)
  expect(scene.layers.length).toBeGreaterThan(0)
  expect(writes['/tmp/pokepet/chat-1.seen']).toBe('1234')
})

test('the band above the input stays empty on every surface', async ($, on) => {
  on('fs.read', () => ({ value: GIF_SVG }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  for (const surface of ['desktop', 'terminal'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ type: 'Text', text: /engine/ })).toBeTruthy()
    expect(await ui.find({ type: 'Svg' })).toBeFalsy()
    await ui.unmount()
  }
})

test('a pick in the desktop window applies to the chat on show, once and only while fresh', async ($, on) => {
  const clock = mock.clock(on)
  const toasts: string[] = []
  let req = { id: 'r1', session: 'chat-t', want: 'squirtle', at: 0 }
  on('state.get', (_, e: any, next: any) => (e.key === 'rareRolled' ? { value: { value: true, version: 1 } } : next(e)))
  on('fs.read', (_, e: any) => ({ value: String(e.path).endsWith('request.json') ? JSON.stringify(req) : GIF_SVG }))
  on('fs.write', () => ({ value: undefined }))
  on('session.id', () => ({ value: 'chat-t' }))
  on('command.register', () => ({ value: { command: 'pokepet' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('ui.toast', (_, e: any) => (toasts.push(e.text), { value: undefined }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  req.at = clock.now()
  await clock.advance(900) // the chat looks for a pick every 0.8 s
  await clock.advance(900) // the same request again is ignored
  req = { id: 'r2', session: 'other-chat', want: 'mudkip', at: clock.now() } // another chat's
  await clock.advance(900)
  req = { id: 'r3', session: 'chat-t', want: 'mudkip', at: clock.now() - 60_000 } // stale
  await clock.advance(900)
  expect(toasts.filter(t => t.includes('partner now'))).toEqual(['Squirtle is your partner now: Squirtle → Wartortle → Blastoise, and Mega Blastoise after a compaction.'])
})

test('/pokepet dock puts the pet in the side panel; the right-click menu detaches it', async ($, on) => {
  const store: Record<string, unknown> = {}
  const opened: string[] = []
  const closed: string[] = []
  const writes = watch(on)
  on('store.get', (_, e: any) => ({ value: store[e.key] }))
  on('store.set', (_, e: any) => ((store[e.key] = e.value), { value: undefined }))
  on('ui.open', (_, e: any) => (opened.push(e.id), { value: { isPlaced: true } }))
  on('ui.close', (_, e: any) => (closed.push(e.id), { value: undefined }))
  on('process.run', () => ({ value: { code: 0, stdout: '', stderr: '' } }) as any)
  on('ui.toast', () => ({ value: undefined }))
  on('fs.read', () => ({ value: GIF_SVG }))

  const menu = { plugin: 'pokepet', surface: 'desktop', component: 'ContextMenu', props: {} } as const
  let ui = await $.ui.mount(menu)
  expect(await ui.find({ type: 'Button' })).toBeUndefined() // not docked: no row
  await ui.unmount()

  expect((await $.command.run({ command: 'pokepet', args: 'dock' } as any)).text).toMatch(/side panel/)
  expect(store.dock).toBe('on')
  expect(opened).toEqual(['pet'])

  // the panel draws the same scene the window would, and tells the window to step aside
  const pane = await $.ui.mount({ plugin: 'pokepet', surface: 'desktop', component: 'Pane', requestId: 'pet', props: { title: 'Pokémon', isFocused: false } } as any)
  expect(await pane.find({ type: 'Svg' })).toBeTruthy()
  await pane.unmount()
  expect(JSON.parse(writes['/tmp/pokepet/chat-t.scene.json']!).meta.dock).toBe('on')

  ui = await $.ui.mount(menu)
  await ui.press({ key: 'pokepet-detach' })
  await ui.unmount()
  expect(store.dock).toBe('off')
  expect(closed).toEqual(['pet'])
})
