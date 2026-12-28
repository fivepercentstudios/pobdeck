// A small tune made by the browser, so there is no recording to load or license.
const BPM = 96
const EACH = 60 / BPM
let context
let out
let timer
let began = 0
let next = 0
let from = null

const chords = [
  [57, 60, 64, 67],
  [62, 65, 69, 72],
  [55, 59, 62, 65],
  [60, 64, 67, 71],
]
const tune = [
  76,
  null,
  79,
  76,
  null,
  74,
  72,
  null,
  74,
  null,
  77,
  76,
  null,
  72,
  69,
  null,
  74,
  null,
  74,
  71,
  null,
  67,
  71,
  null,
  72,
  74,
  76,
  null,
  79,
  null,
  76,
  null,
]
const pitch = (n) => 440 * 2 ** ((n - 69) / 12)

function note(n, at, long, loud, type = 'triangle', cut = 1800) {
  const [o, g, f] = [context.createOscillator(), context.createGain(), context.createBiquadFilter()]
  o.type = type
  o.frequency.value = pitch(n)
  f.type = 'lowpass'
  f.frequency.value = cut
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(loud, at + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, at + long)
  o.connect(f).connect(g).connect(out)
  o.start(at)
  o.stop(at + long + 0.05)
}
function thump(at) {
  const [o, g] = [context.createOscillator(), context.createGain()]
  o.frequency.setValueAtTime(125, at)
  o.frequency.exponentialRampToValueAtTime(44, at + 0.13)
  g.gain.setValueAtTime(0.55, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.26)
  o.connect(g).connect(out)
  o.start(at)
  o.stop(at + 0.3)
}
let hiss
function brush(at, loud, long) {
  if (!hiss) {
    hiss = context.createBuffer(1, context.sampleRate * 0.3, context.sampleRate)
    const d = hiss.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const [s, g, f] = [
    context.createBufferSource(),
    context.createGain(),
    context.createBiquadFilter(),
  ]
  s.buffer = hiss
  f.type = 'highpass'
  f.frequency.value = long > 0.1 ? 1700 : 6500
  g.gain.setValueAtTime(loud, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + long)
  s.connect(f).connect(g).connect(out)
  s.start(at)
  s.stop(at + long)
}
/** One half beat, written a moment before it is heard. */
function step(i, at) {
  const bar = Math.floor(i / 8) % 4
  const swing = i % 2 ? EACH * 0.08 : 0
  if (i % 8 === 0) for (const n of chords[bar]) note(n, at, EACH * 3.6, 0.045, 'triangle', 900)
  if (i % 4 === 0) thump(at)
  if (i % 4 === 2) brush(at, 0.13, 0.16)
  brush(at + swing, i % 2 ? 0.035 : 0.055, 0.045)
  if (i % 8 === 0 || i % 8 === 5) note(chords[bar][0] - 24, at, EACH * 0.9, 0.2, 'sine', 500)
  const n = tune[i % 32]
  if (n && Math.floor(i / 32) % 2 === 0) note(n, at + swing, EACH * 0.95, 0.085, 'triangle', 2600)
}

/** Without sound, only the beat is kept, so that nothing asks the browser for audio before someone wants it. */
export const music = {
  /** `now` is in seconds, by the clock that `beat` is asked with. */
  start(loud, now) {
    this.stop()
    from = now
    if (!loud) return
    context ??= new AudioContext()
    if (!out) {
      out = context.createGain()
      out.connect(context.destination)
    }
    out.gain.setValueAtTime(0.7, context.currentTime)
    void context.resume()
    began = context.currentTime + 0.08
    next = 0
    timer = setInterval(() => {
      while (began + next * EACH * 0.5 < context.currentTime + 0.25) {
        step(next, Math.max(context.currentTime, began + next * EACH * 0.5))
        next++
      }
    }, 60)
  },
  stop() {
    clearInterval(timer)
    timer = undefined
    from = null
    if (out) out.gain.setTargetAtTime(0, context.currentTime, 0.05)
  },
  /** How many beats in, so that the dance and the tune agree. */
  beat(now) {
    if (from === null) return 0
    const heard =
      timer !== undefined && context.state === 'running'
        ? context.currentTime - began - (context.outputLatency || 0)
        : now - from
    return Math.max(0, heard / EACH)
  },
}
