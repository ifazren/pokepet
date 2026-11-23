# pokepet examples

## A chat from start to compaction

Partner: Charmander (`/pokepet charmander`).

| Moment | What the window shows |
|---|---|
| New chat, before the first reply | **Charmander ♂ Lv1**, HP `??` |
| First replies come back | HP fills in, e.g. **HP 87%**. The symbol turns **♀ red**: the cache is hot |
| You step away for a while | After the cache lifetime passes (5 minutes or 1 hour), the symbol turns **♂ blue** |
| Context reaches 40% | **Charmeleon Lv40** |
| Context reaches 75% | **Charizard Lv75**, hovering and bobbing over its base |
| The chat is compacted | A toast: *"Charizard is reacting to the compaction... Mega Charizard X!"*. **Mega Charizard X** stays for the rest of the chat, even though the level drops back down |

## Choosing a partner

```text
/pokepet froakie
```

> Froakie is your partner now: Froakie → Frogadier → Greninja, and Ash-Greninja after a compaction.

Or right-click the pet → **Pokémon** → **Gen 6** → **Froakie**.

![Gen 4–9 special forms](images/gen4-9-special-forms.png)

## A different partner every chat

```text
/pokepet random-pokemon
```

> A random partner each new chat. This one: Torchic.

Each new chat greets you with a toast like *"Your partner this chat: Cosmog!"*. To go back to a fixed partner, pick one by name.

## Legendaries

```text
/pokepet rayquaza
```

Rayquaza for the first half of the context, **Mega Rayquaza** from 50%, and the black **Shiny Mega Rayquaza** after a compaction.

![Legendaries](images/legendaries.png)

Lines that really progress work the same way, with more stages:

```text
/pokepet cosmog
```

Cosmog → Cosmoem (40%) → Solgaleo (75%) → **Dusk Mane Necrozma** after a compaction.

## Backgrounds

```text
/pokepet volcano
/pokepet random
/pokepet none
```

`random` draws a new painting for each new chat. `none` shows the pet on its own.

## Rare visitors

They turn up by chance, about one new chat in twenty, with *"A wild Jirachi appeared!"*. To meet one now:

```text
/pokepet summon unown
```

Unown spells C-L-A-U-D-E as the context fills. Send it away with `/pokepet summon off`, or by picking any partner.

![Rare visitors at 5%, 50%, 100% and after a compaction](images/rare-visitors.png)

## Two chats side by side

1. Chat A has Bulbasaur at Lv20, chat B has Mudkip at Lv70.
2. Click into chat B, and the window shows Marshtomp.
3. Click back to chat A, and within half a second it shows Bulbasaur again.

A pick in the window's menu always goes to the chat it is showing.

## Making the window small and out of the way

Right-click → **Settings**:

- **Size → Small** (75%)
- untick **Always on top** to let other windows cover it
- untick **Open with new chats**, then bring it back any time with `/pokepet window on`

Or hide it from the menu and click the Poké Ball in the menu bar to show it again.

![Gen 3 and Pikachu's line](images/gen3-and-pikachu.png)
