import { useDeck, type Sky } from '../../app/deck.js'
import type { Condition } from './conditions.js'
import { useReply } from './data.js'
import type { Forecast } from './forecast.js'
import { readPlace, weatherReading } from './places.js'

const WEATHER: Record<Condition, Sky['weather']> = {
  'Clear sky': 'clear',
  'Mostly clear': 'clear',
  'Partly cloudy': 'cloud',
  Overcast: 'cloud',
  Fog: 'fog',
  'Freezing fog': 'fog',
  'Light drizzle': 'rain',
  Drizzle: 'rain',
  'Heavy drizzle': 'rain',
  'Freezing drizzle': 'rain',
  'Light rain': 'rain',
  Rain: 'rain',
  'Heavy rain': 'rain',
  'Freezing rain': 'rain',
  'Light snow': 'snow',
  Snow: 'snow',
  'Heavy snow': 'snow',
  'Light showers': 'rain',
  Showers: 'rain',
  'Heavy showers': 'rain',
  'Snow showers': 'snow',
  'Heavy snow showers': 'snow',
  Thunderstorm: 'storm',
  'Heavy thunderstorm': 'storm',
  'Thunderstorm with hail': 'storm',
}

/** What the first weather widget on the deck says, as the owner has chosen that place. */
export function useSky(wanted: boolean): Sky | null {
  const { dashboards } = useDeck()
  const widget = wanted
    ? dashboards.flatMap(({ widgets }) => widgets).find(({ type }) => type === 'weather')
    : undefined
  const place = readPlace(String(widget?.settings.place ?? ''))
  const { data } = useReply(widget ? weatherReading(String(widget.settings.place)) : '')
  const conditions = (data as unknown as Forecast | undefined)?.now.conditions
  if (!place || !conditions) return null
  return { weather: WEATHER[conditions as Condition], south: Number(place.latitude) < 0 }
}
