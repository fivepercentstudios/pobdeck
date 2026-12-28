/** Finds where a level line meets a shape, for laying clothes, eyes and buttons on it. */
export class Surface {
  constructor(geometries, step = 0.02) {
    this.step = step
    this.rows = new Map()
    for (const g of geometries) {
      const p = g.attributes.position.array
      const index = g.index?.array
      const count = index ? index.length : p.length / 3
      for (let i = 0; i < count; i += 3) {
        const t = new Float64Array(9)
        for (let k = 0; k < 3; k++)
          for (let c = 0; c < 3; c++) t[k * 3 + c] = p[(index ? index[i + k] : i + k) * 3 + c]
        const low = Math.floor(Math.min(t[1], t[4], t[7]) / step)
        const high = Math.floor(Math.max(t[1], t[4], t[7]) / step)
        for (let r = low; r <= high; r++) (this.rows.get(r) ?? this.rows.set(r, []).get(r)).push(t)
      }
    }
  }
  /** Every distance along the line from (x, y, z), going level towards (dx, dz). */
  hits(x, y, z, dx, dz) {
    const found = []
    // Just off the exact place of a row of points, where a line could slip between two triangles.
    y += 1.7e-6
    x += 1.3e-6
    z += 0.9e-6
    for (const t of this.rows.get(Math.floor(y / this.step)) ?? []) {
      const ends = []
      for (let a = 0; a < 3; a++) {
        const b = (a + 1) % 3
        const [ya, yb] = [t[a * 3 + 1], t[b * 3 + 1]]
        if (ya < y === yb < y) continue
        const k = (y - ya) / (yb - ya)
        ends.push(
          t[a * 3] + (t[b * 3] - t[a * 3]) * k - x,
          t[a * 3 + 2] + (t[b * 3 + 2] - t[a * 3 + 2]) * k - z,
        )
      }
      if (ends.length < 4) continue
      const [ax, az, bx, bz] = ends
      const [sideA, sideB] = [ax * dz - az * dx, bx * dz - bz * dx]
      if (sideA < 0 === sideB < 0) continue
      const k = sideA / (sideA - sideB)
      found.push((ax + (bx - ax) * k) * dx + (az + (bz - az) * k) * dz)
    }
    return found
  }
  /** How far forward it reaches at (x, y), or null if it is not there. */
  front(x, y) {
    const hits = this.hits(x, y, 0, 0, 1)
    return hits.length ? Math.max(...hits) : null
  }
  /** The same from behind, as a height above 0 or below it. */
  back(x, y) {
    const hits = this.hits(x, y, 0, 0, 1)
    return hits.length ? Math.min(...hits) : null
  }
  /** How far out it reaches from the middle, in a direction. 0 is the front. */
  out(angle, y) {
    const hits = this.hits(0, y, 0, Math.sin(angle), Math.cos(angle)).filter((d) => d > 0)
    return hits.length ? Math.max(...hits) : null
  }
  inside(x, y, z) {
    return this.hits(x, y, z, 0.8, 0.6).filter((d) => d > 0).length % 2 === 1
  }
}
