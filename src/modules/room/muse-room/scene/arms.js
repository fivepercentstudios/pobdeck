import * as THREE from 'three'

const DOWN = new THREE.Vector3(0, -1, 0)
const [u, f, dir, pole, elbow] = Array.from({ length: 5 }, () => new THREE.Vector3())
const [qu, qf, turn] = Array.from({ length: 3 }, () => new THREE.Quaternion())
const euler = new THREE.Euler()

/** How long the arm is, and how big the hand is, from the shapes that were made for it. */
export function measureArm(shapes, [x, y]) {
  let low = Infinity
  for (const {
    geometry: {
      attributes: { position: p },
    },
  } of shapes)
    for (let i = 0; i < p.count; i++) low = Math.min(low, p.getY(i))
  let [wide, deep] = [0, 0]
  for (const {
    geometry: {
      attributes: { position: p },
    },
  } of shapes) {
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > low + 0.11) continue
      wide = Math.max(wide, Math.abs(p.getX(i)) - x)
      deep = Math.max(deep, -p.getZ(i))
    }
  }
  const half = Math.min(0.09, Math.max(0.03, wide))
  return { long: Math.max(0.12, y - low - half), half, deep: Math.min(0.09, Math.max(0.025, deep)) }
}

/**
 * An arm with an elbow. The shapes bend smoothly about it, and `reach` puts the hand on a point.
 * Everything is measured in the body, with the arm hanging down.
 */
export function makeArm(side, [x, y], { long }) {
  const [upper, lower] = [new THREE.Bone(), new THREE.Bone()]
  const half = long / 2
  const shoulder = new THREE.Vector3(side * x, y, 0)
  upper.position.copy(shoulder)
  lower.position.y = -half
  upper.add(lower)
  const skeleton = new THREE.Skeleton(
    [upper, lower],
    [y, y - half].map((h) => new THREE.Matrix4().makeTranslation(-side * x, -h, 0)),
  )
  const soft = Math.min(0.08, half * 0.6)
  return {
    upper,
    lower,
    skeleton,
    shoulder,
    long,
    /** Says which half each point moves with. */
    skin(geometry) {
      const p = geometry.attributes.position
      const [which, weight] = [new Uint16Array(p.count * 4), new Float32Array(p.count * 4)]
      for (let i = 0; i < p.count; i++) {
        const t = THREE.MathUtils.smoothstep(p.getY(i), y - half - soft, y - half + soft)
        which[i * 4 + 1] = 1
        weight[i * 4] = t
        weight[i * 4 + 1] = 1 - t
      }
      geometry.setAttribute('skinIndex', new THREE.BufferAttribute(which, 4))
      geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4))
      return geometry
    },
    /** Swings from the shoulder: out to the side, forward, and bent at the elbow. */
    swing(out, forward, bend = 0) {
      upper.quaternion.setFromEuler(euler.set(-forward, 0, side * out))
      lower.quaternion.setFromEuler(euler.set(-bend, 0, 0))
      lower.position.y = -half
    },
    /** Puts the hand at a point, or as near as it will go. `amount` blends from the last swing. */
    reach(to, amount = 1) {
      if (amount < 0.001) return
      dir.copy(to).sub(shoulder)
      const d = Math.min(long * 1.35, Math.max(long * 0.42, dir.length()))
      dir.normalize()
      // Soft toys have a little give.
      const part = Math.max(long, d * 1.002) / 2
      pole.set(side, -0.45, -0.2)
      pole.addScaledVector(dir, -pole.dot(dir)).normalize()
      elbow
        .copy(dir)
        .multiplyScalar(d / 2)
        .addScaledVector(pole, Math.sqrt(Math.max(0, part * part - (d * d) / 4)))
      u.copy(elbow).normalize()
      f.copy(dir).multiplyScalar(d).sub(elbow).normalize()
      qu.setFromUnitVectors(DOWN, u)
      qf.copy(qu).invert().multiply(turn.setFromUnitVectors(u, f)).multiply(qu)
      upper.quaternion.slerp(qu, amount)
      lower.quaternion.slerp(qf, amount)
      lower.position.y = -half + (half - part) * amount
    },
    /** Where the middle of the hand is, in the body. */
    hand(out) {
      out.set(0, -half, 0).applyQuaternion(lower.quaternion)
      out.y += lower.position.y
      return out.applyQuaternion(upper.quaternion).add(shoulder)
    },
  }
}
