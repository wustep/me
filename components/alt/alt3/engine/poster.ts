import { SvgPen } from './pen'
import { drawStill, type World } from './scene'

/**
 * A world as SVG markup, for the server to send as the first picture. Its
 * colours are CSS variables, so it's right by day and by night before any
 * script has run.
 */
export function poster(world: World, tall: boolean): string {
  const names = Object.keys(world.palette.day)
  const colors = Object.fromEntries(
    names.map((name) => [name, `var(--p-${name})`])
  )
  const pen = new SvgPen(tall ? 'pt' : 'pw')
  drawStill(pen, world, tall, colors, (time, draw) => {
    pen.markup += `<g data-time="${time}">`
    draw()
    pen.markup += '</g>'
  })
  return pen.markup
}

const variables = (colors: object) =>
  Object.entries(colors)
    .map(([name, color]) => `--p-${name}:${color}`)
    .join(';')

/** The variables that colour a poster: the day's, then the night's. */
export function posterColors({ palette }: World): [day: string, night: string] {
  return [variables(palette.day), variables(palette.night)]
}
