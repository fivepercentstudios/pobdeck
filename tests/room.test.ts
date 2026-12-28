import { describe, expect, it } from 'vitest'
import { commands } from '../src/worker/commands/index.js'
import fox from '../src/modules/room/muse-room/scene/characters/fox.json'
import { command, ok, refused } from './helpers.js'

interface Added {
  widgets: { id: string; version: number; settings: { character: string } }[]
}
const add = (settings: object = {}) =>
  ok<Added>('widgets_add', { widgets: [{ type: 'room', settings }] }).then(
    ({ widgets }) => widgets[0]!,
  )
const change = (part: number, values: object) => ({
  ...fox,
  parts: fox.parts.map((each, index) => (index === part ? { ...each, ...values } : each)),
})

describe('the room', () => {
  it('starts with Jolly, and takes a character as an object or as text', async () => {
    const room = await add()
    expect(room.settings.character).toBe('')
    const { widget } = await ok<{ widget: typeof room & object }>('widget_update', {
      id: room.id,
      version: room.version,
      settings: { character: fox },
    })
    expect(JSON.parse(widget.settings.character).name).toBe('Fox')
    expect((await add({ character: JSON.stringify(fox) })).settings.character).toBe(
      widget.settings.character,
    )
  })

  it('tells the form that the character can be left empty', async () => {
    const { types } = await ok<{
      types: { settings: { required?: string[] } }[]
    }>('widget_types', { type: 'room' })
    expect(types[0]!.settings.required ?? []).not.toContain('character')
  })

  it('lets an agent decorate it, and refuses what there is none of', async () => {
    const room = await add()
    expect(room.settings).toMatchObject({ outside: 'now', walls: 'sage', pet: 'cat', tasks: true })
    const { widget } = await ok<{ widget: { settings: object } }>('widget_update', {
      id: room.id,
      version: room.version,
      settings: { walls: 'plum', rug: 'stars', poster: 'moon', pet: 'none', agent: false },
    })
    expect(widget.settings).toMatchObject({ walls: 'plum', rug: 'stars', agent: false })
    await refused(
      'widgets_add',
      { widgets: [{ type: 'room', settings: { walls: 'gold' } }] },
      400,
      /walls/,
    )
  })

  it('keeps a file that it would accept again', async () => {
    const { settings } = await add({ character: fox })
    expect((await add({ character: settings.character })).settings.character).toBe(
      settings.character,
    )
  })

  it.each<[string, unknown, RegExp]>([
    ['text that is not a file', 'a fox', /not a character file/],
    ['an unknown material', change(0, { material: 'nope' }), /no material called/],
    ['an unknown setting', change(0, { script: 'alert(1)' }), /script/],
    [
      'an address for a colour',
      { ...fox, laptop: { colour: 'url(https://x.example)' } },
      /colour like/,
    ],
    ['one that is too long', 'x'.repeat(50_001), /up to 50000/],
  ])('refuses %s, and says why', async (_name, character, message) => {
    await refused(
      'widgets_add',
      { widgets: [{ type: 'room', settings: { character } }] },
      400,
      message,
    )
  })

  it('gives agents its directions only when they ask for them', async () => {
    type Types = { types: { type: string; guide?: string }[] }
    const all = await ok<Types>('widget_types', {})
    expect(all.types.every(({ guide }) => guide === undefined)).toBe(true)
    const { types } = await ok<Types>('widget_types', { type: 'room' })
    expect(types.map(({ type }) => type)).toEqual(['room'])
    expect(types[0]!.guide).toContain('widget_update')
    expect(types[0]!.guide).not.toMatch(/\{(check|compare)\}/)
    await refused('widget_types', { type: 'nope' }, 400, /no nope widget/)
  })

  it('does not send agents the whole file with the rest of the deck', async () => {
    const { id } = await add({ character: fox })
    const overview = commands.find(({ name }) => name === 'deck_overview')!
    const full = await ok<Record<string, unknown>>('deck_overview', {})
    expect(JSON.stringify(full)).toContain('coat trim')
    const brief = JSON.stringify(overview.forAgents!(full))
    expect(brief).toContain('Fox. For the whole file')
    expect(brief).not.toContain('coat trim')
    const { data } = await ok<{ data: Added['widgets'][number] }>('record_read', {
      type: 'widget',
      id,
    })
    expect(data.settings.character).toContain('coat trim')
  })

  it('leaves the file out of search', async () => {
    await add({ character: fox })
    expect(await (await command('search', { query: 'raincoat' })).json()).toMatchObject({
      results: [],
    })
  })
})
