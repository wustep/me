import Matter, { type Body } from 'matter-js'

import { PILE } from './pile'
import { type Kind, SIZES } from './sizes'

/**
 * The inside of the U as a matter.js world, with the pile where the page drew
 * it. Loaded the first time the U is touched.
 */

const WALL = 10
const solid = {
  isStatic: true,
  friction: 0.35,
  restitution: 0.1,
  // Its own category, so a part can be let past the others but not the glass.
  collisionFilter: { category: 2 }
}

/** The glass. The outer walls carry on upwards, so what jumps comes back. */
function tube() {
  const { Bodies } = Matter
  const thick = 60
  const radius = 150 - WALL
  const list = [
    Bodies.rectangle(WALL - thick / 2, -210, thick, 1200, solid),
    Bodies.rectangle(300 - WALL + thick / 2, -210, thick, 1200, solid),
    Bodies.rectangle(150, -105, 100 + 2 * WALL, 990, solid),
    Bodies.circle(150, 390, 50 + WALL, solid, 48)
  ]
  const slabs = 26
  for (let i = 0; i < slabs; i++) {
    const a = (Math.PI * (i + 0.5)) / slabs
    list.push(
      Bodies.rectangle(
        150 + Math.cos(a) * (radius + thick / 2),
        390 + Math.sin(a) * (radius + thick / 2),
        (Math.PI * radius) / slabs + 6,
        thick,
        { ...solid, angle: a + Math.PI / 2 }
      )
    )
  }
  return list
}

function part(kind: Kind, x: number, y: number, angle: number): Body {
  const { Bodies, Body } = Matter
  const size = SIZES[kind]
  const o = {
    friction: 0.35,
    frictionStatic: 0.6,
    frictionAir: 0.012,
    restitution: 0.18,
    density: 0.0012,
    slop: 0.04
  }
  const body =
    'r' in size
      ? Bodies.circle(x, y, size.r, o, 28)
      : Bodies.rectangle(x, y, size.w, size.h, {
          ...o,
          chamfer: { radius: Math.min(size.round, size.h / 2 - 0.5) }
        })
  Body.setAngle(body, angle)
  return body
}

export function build(onKnock: (force: number) => void) {
  const { Composite, Engine, Events } = Matter
  const engine = Engine.create({
    positionIterations: 12,
    velocityIterations: 10
  })
  engine.gravity.y = 1.1
  const bodies = PILE.map(({ kind, x, y, a }) => part(kind, x, y, a))
  Composite.add(engine.world, [...tube(), ...bodies])
  Events.on(engine, 'collisionStart', ({ pairs }) => {
    for (const { bodyA, bodyB } of pairs) {
      const speed = Math.hypot(
        bodyA.velocity.x - bodyB.velocity.x,
        bodyA.velocity.y - bodyB.velocity.y
      )
      if (speed > 2.2) onKnock(speed)
    }
  })
  return { engine, bodies, matter: Matter }
}
