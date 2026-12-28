import { z } from 'zod'
import { addDays } from '../../shared/dates.js'
import { CommandError } from '../../worker/commands/errors.js'
import { checkAddress, fetchPublic } from '../../worker/fetch.js'

const MAX_BYTES = 512 * 1024
const MAX_SECRET = 4000
const MAX_HEADERS = 5
/** Shorter ones would match ordinary words in a reply. */
const HIDDEN_FROM = 6

export const SIGN_INS = ['none', 'bearer', 'basic', 'query'] as const

/** Those that say how a request travels, or who it is from, are not the owner's to set. */
const RESERVED =
  /^(host|connection|content-.*|transfer-encoding|upgrade|te|trailer|expect|accept-encoding|proxy-.*|x-forwarded-.*|x-real-ip|cf-(?!access-client-).*)$/i

const secret = z
  .string()
  .trim()
  .max(MAX_SECRET)
  .regex(/^[\x20-\x7e]*$/, 'A key can only have ordinary letters, numbers and signs.')

/** How to sign in to a service. The secret parts are never returned. */
export const signInSchema = z
  .object({
    kind: z.enum(SIGN_INS),
    name: z
      .string()
      .trim()
      .max(200)
      .default('')
      .describe('The username, or what the key is called in the address.'),
    // A password can hold any letter, and is encoded before it is sent.
    secret: z.string().max(MAX_SECRET).default(''),
    headers: z
      .array(
        z.object({
          name: z
            .string()
            .trim()
            .max(100)
            .regex(/^[\w!#$%&'*+.^`|~-]+$/, 'Give each header a name with no spaces in it.')
            .refine((name) => !RESERVED.test(name), 'That header cannot be set.'),
          value: secret.min(1, 'Give each header a value.'),
        }),
      )
      .max(MAX_HEADERS)
      .default([]),
  })
  .superRefine(({ kind, name, secret: key }, context) => {
    const refuse = (message: string) => context.addIssue({ code: 'custom', message })
    if (kind === 'bearer' && !key.trim()) refuse('Enter the key.')
    if (kind === 'bearer' && !secret.safeParse(key).success) {
      refuse('A key can only have ordinary letters, numbers and signs.')
    }
    if (kind === 'basic' && (!name || name.includes(':'))) refuse('Enter the username.')
    if (kind === 'query' && (!name || !key)) refuse('Enter the key and what it is called.')
  })
export type SignIn = z.infer<typeof signInSchema>

export const hasSecret = ({ kind, headers }: SignIn) => kind !== 'none' || headers.length > 0

const PROBLEMS = {
  refused:
    'The service answered with status {count}. Check the address, what to read and the sign-in.',
  failed: 'The service could not be reached, or took too long.',
  tooLarge: `The reply is too large. It can be up to ${MAX_BYTES / 1024} KB, so ask for less.`,
}

/** Checks where a service is, and drops a slash from its end. */
export function readAddress(address: string): URL {
  const url = URL.parse(address.trim())
  if (!url) {
    throw new CommandError('invalid_input', 'Use a public web address that starts with https://.')
  }
  checkAddress(url)
  if (url.search || url.hash) {
    throw new CommandError('invalid_input', 'Put anything after a ? in what to read, not here.')
  }
  return url
}

/** Puts dates in a path. {today}, {today-7} and {today+7} are days on the owner's calendar. */
export const fillPath = (path: string, today: string) =>
  path.replace(/\{today(?:([+-])(\d{1,4}))?\}/g, (_, sign?: string, days?: string) =>
    addDays(today, sign ? Number(`${sign}${days}`) : 0),
  )

const base64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))

const HIDDEN = '•••'

/** Finds a secret in text, however it is written: as it is, in an address, or in JSON inside text. */
function secretPattern(secret: string): string {
  const literal = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&')
  return [...secret]
    .map((letter) => {
      if (/[a-z0-9]/i.test(letter)) return letter
      const bytes = [...new TextEncoder().encode(letter)]
      const inAddress = bytes.map((byte) => `%${byte.toString(16).padStart(2, '0')}`).join('')
      const units = Array.from({ length: letter.length }, (_, at) => letter.charCodeAt(at))
      const inJson = units.map((unit) => `\\u${unit.toString(16).padStart(4, '0')}`).join('')
      const anyCase = (text: string) =>
        literal(text).replace(/[a-f]/g, (one, at: number, all: string) =>
          // The u of an escape is always small, and is not a digit.
          all[at - 1] === '\\' ? one : `[${one}${one.toUpperCase()}]`,
        )
      const ways = [anyCase(inAddress), anyCase(inJson), literal(`\\${letter}`), literal(letter)]
      if (letter === ' ') ways.push('\\+')
      return `(?:${ways.join('|')})`
    })
    .join('')
}

/**
 * Takes secrets out of a reply. Some services repeat the request in it, and agents can read replies.
 * It works on what the JSON says, because one secret can be written in it in many ways.
 */
function withoutSecrets(reply: unknown, secrets: string[]): unknown {
  const known = [...new Set(secrets.map((secret) => secret.trim()))]
    .filter((secret) => secret.length >= HIDDEN_FROM)
    // The longest first, so that no end of one is left behind.
    .sort((a, b) => b.length - a.length)
  if (known.length === 0) return reply
  const pattern = new RegExp(known.map(secretPattern).join('|'), 'g')
  const clean = (value: unknown): unknown => {
    if (typeof value === 'string') return value.replace(pattern, HIDDEN)
    if (typeof value === 'number') return String(value).search(pattern) < 0 ? value : HIDDEN
    if (Array.isArray(value)) return value.map(clean)
    if (typeof value !== 'object' || value === null) return value
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key.replace(pattern, HIDDEN), clean(item)]),
    )
  }
  return clean(reply)
}

/**
 * What to hide of a header. A service can repeat only the key from `Token abc`, `session=abc` or
 * `Basic` and a password.
 */
function partsOf(header: string): string[] {
  const rest = header.trim().replace(/^\S+\s+/, '')
  const values = header.split(/[;,]/).map((part) => part.slice(part.indexOf('=') + 1).trim())
  const parts = [header, rest, ...values, ...values.map((value) => value.replace(/^"|"$/g, ''))]
  if (/^basic\s/i.test(header.trim())) {
    try {
      const pair = new TextDecoder().decode(Uint8Array.from(atob(rest), (one) => one.charCodeAt(0)))
      parts.push(pair, pair.slice(pair.indexOf(':') + 1))
    } catch {
      // Not what it says it is, so there is nothing inside it to hide.
    }
  }
  return parts
}

/** Letters and numbers together at this length are more likely a key than a word. */
const LIKE_A_KEY = /^(?=.*[a-z])(?=.*\d)[a-z\d]{12,}$/i
const NAMED_AS_KEY = /key|token|secret|auth|pass|sig/i

/** What to hide of an address and what is read there, and any key that was typed into them. */
function partsOfAddress(address: string, paths: string[], days: string[]): string[] {
  const base = readAddress(address)
  const start = base.href.replace(/\/$/, '')
  const urls = paths.flatMap((path) =>
    days.flatMap((today) => {
      const filled = fillPath(path, today)
      const url = URL.parse(start + filled)
      return url ? [{ filled, url }] : []
    }),
  )
  const keys = [base, ...urls.map(({ url }) => url)].flatMap((url) => [
    ...url.pathname.split('/').map(decoded),
    ...[...url.searchParams].flatMap(([name, value]) =>
      NAMED_AS_KEY.test(name) ? [value] : value.split(','),
    ),
  ])
  return [
    base.hostname,
    base.pathname,
    ...urls.flatMap(({ filled, url }) => [filled, url.pathname, url.pathname + url.search]),
    ...urls.flatMap(({ url }) =>
      [...url.searchParams].flatMap(([name, value]) => (NAMED_AS_KEY.test(name) ? [value] : [])),
    ),
    ...keys.filter((part) => part.split(/[^a-z\d]+/i).some((piece) => LIKE_A_KEY.test(piece))),
  ]
}

function decoded(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

/**
 * A part of a reply as agents get it. Many services give their own address in links, and the owner
 * is not asked to share that. The page still gets the links, so that they work.
 */
export const withoutAddress = (
  value: unknown,
  { address, paths }: { address: string; paths: string[] },
  days: string[],
): unknown => withoutSecrets(value, partsOfAddress(address, paths, days))

/** Asks a service for some JSON. Neither the address nor the sign-in is in any error. */
export async function requestJson(
  source: { address: string; signIn: SignIn },
  path: string,
  today: string,
): Promise<string> {
  const { signIn } = source
  const base = readAddress(source.address)
  const url = new URL(base.href.replace(/\/$/, '') + fillPath(path, today))
  // The path starts with / or ?, so this is only to be sure that a key goes nowhere else.
  if (url.origin !== base.origin) {
    throw new CommandError('invalid_input', 'What to read must start with / or ?.')
  }
  const headers: Record<string, string> = Object.fromEntries(
    signIn.headers.map(({ name, value }) => [name, value]),
  )
  const hidden = [signIn.secret, ...signIn.headers.flatMap(({ value }) => partsOf(value))]
  if (signIn.kind === 'bearer') headers['Authorization'] = `Bearer ${signIn.secret.trim()}`
  if (signIn.kind === 'basic') {
    const pair = base64(`${signIn.name}:${signIn.secret}`)
    headers['Authorization'] = `Basic ${pair}`
    hidden.push(pair)
  }
  if (signIn.kind === 'query') url.searchParams.set(signIn.name, signIn.secret)

  const { bytes } = await fetchPublic(url.href, {
    says: PROBLEMS,
    accept: 'application/json, */*;q=0.1',
    maxBytes: MAX_BYTES,
    headers,
    secret: hasSecret(signIn),
  })
  try {
    const reply: unknown = JSON.parse(new TextDecoder().decode(bytes ?? new Uint8Array()))
    return JSON.stringify(withoutSecrets(reply, hidden))
  } catch {
    throw new CommandError(
      'invalid_input',
      'The reply was not JSON. Check that this address is for the service’s API.',
    )
  }
}
