import * as THREE from 'three'
import { fur } from './fur.js'
import { paint } from './paint.js'
import { bunch, spot, tube } from './shapes.js'

const PI = Math.PI
const SIZE = [0.4, 0.22]
/** Puts it on the lap of a figure. */
export const onLap = (lap, { desk }) => lap.position.set(0, desk.y, desk.z + SIZE[1] / 2 + 0.012)
/** Where the middle of a hand goes for its underside to rest on the keys. `along` is -1 to 1, across that hand's half. */
export const onKeys = (out, side, { desk, hand }, along = 0) =>
  out.set(
    side * (0.095 + along * 0.05),
    desk.y + 0.022 + hand.deep * 0.92,
    desk.z + SIZE[1] / 2 - 0.012,
  )
const plain = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 })
const plush = (geometry, colour) => fur(geometry, { colour, length: 0.007, shells: 7, fine: 230 })

/** Not worn: it is on the lap of a character at work. */
export function laptop({ colour, trim }) {
  const [w, d] = SIZE
  const shell = (wide, high) => new THREE.BoxGeometry(wide, high, 0.02, 6, 6, 1)
  const edge = plain(trim)
  const rim = (y, high) => {
    const [a, b] = [w / 2, high / 2]
    return spot(
      tube(
        [
          [-a, -b, 0],
          [0, -b, 0],
          [a, -b, 0],
          [a, 0, 0],
          [a, b, 0],
          [0, b, 0],
          [-a, b, 0],
          [-a, 0, 0],
        ],
        0.006,
        { steps: 120, closed: true },
      ),
      edge,
      [0, y, 0],
    )
  }
  const base = bunch(plush(shell(w, d), colour), rim(0, d))
  base.rotation.x = -PI / 2
  const keys = spot(
    new THREE.PlaneGeometry(w * 0.82, d * 0.5),
    new THREE.MeshStandardMaterial({
      roughness: 0.6,
      map: paint(256, 96, (c, W, H) => {
        c.fillStyle = '#4b4f57'
        c.fillRect(0, 0, W, H)
        c.fillStyle = '#23262b'
        for (let r = 0; r < 5; r++)
          for (let k = 0; k < 13; k++) c.fillRect(4 + k * 19.3, 4 + r * 18.4, 16, 15)
      }),
    }),
    [0, 0.02, 0.02],
    [-PI / 2, 0, PI],
  )
  const lid = bunch(
    plush(shell(w, d), colour),
    rim(0, d),
    spot(
      new THREE.PlaneGeometry(w * 0.88, d * 0.82),
      new THREE.MeshBasicMaterial({ color: '#dfeef0' }),
      [0, 0, -0.02],
      [0, PI, 0],
    ),
  )
  lid.position.set(0, 0.125, d / 2 + 0.045)
  lid.rotation.x = 0.5
  return bunch(base, keys, lid)
}
