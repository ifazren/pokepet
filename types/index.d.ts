export type PetFill = number | null
/** Which starter's evolution line the pet follows. */
export type Starter =
  | 'charmander' | 'bulbasaur' | 'squirtle'
  | 'chikorita' | 'cyndaquil' | 'totodile'
  | 'treecko' | 'torchic' | 'mudkip'
  | 'pikachu'
  | 'groudon' | 'kyogre' | 'rayquaza' | 'mewtwo' | 'giratina' | 'zacian'
  | 'cosmog' | 'necrozma' | 'typenull' | 'kyurem'
  | 'turtwig' | 'chimchar' | 'piplup'
  | 'snivy' | 'tepig' | 'oshawott'
  | 'chespin' | 'fennekin' | 'froakie'
  | 'rowlet' | 'litten' | 'popplio'
  | 'grookey' | 'scorbunny' | 'sobble'
  | 'sprigatito' | 'fuecoco' | 'quaxly'
/** A rare Pokémon that can turn up on a new session instead of the partner. */
export type Rare = 'celebi' | 'unown' | 'jirachi'
/** The battle backdrop drawn behind the pet. */
export type Backdrop = 'none' | 'field' | 'cave' | 'sunset' | 'forest' | 'snow' | 'night' | 'volcano'
/** When the main loop's last request went out, and how long its prompt cache lives. */
export type PetCache = { at: number; ttlMs: number } | null

declare module 'claude-code' {
  interface PluginState {
    'pokepet': { fill: PetFill; isMega: boolean; hp: number | null; cache: PetCache; now: number; bg: Backdrop; rolled: boolean; starter: Starter; rare: Rare | null; rareRolled: boolean; partnerRolled: boolean }
  }
}
