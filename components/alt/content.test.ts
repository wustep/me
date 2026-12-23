import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  bio,
  bioText,
  experiments,
  posts,
  sitePages,
  workProjects,
  writingPersonal,
  writingSoftware
} from './content'

const root = new URL('../../', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), 'utf8')

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
]

const FIELD = /^ {8}(title|url|summary|date):\s*'([^']*)'/gm

/**
 * The registry imports every cover component, so read it as text: one object
 * literal per entry, indented six spaces.
 */
function registryEntries() {
  return read('playground/registry.tsx')
    .split(/\n {6}\{\n/)
    .slice(1)
    .map((block) =>
      Object.fromEntries(
        Array.from(block.matchAll(FIELD), ([, name, value]) => [name, value])
      )
    )
}

function byTitle(a: { title?: string }, b: { title?: string }) {
  return (a.title ?? '').localeCompare(b.title ?? '')
}

describe('alternate home page content', () => {
  it('lists every playground entry as the registry has it', () => {
    const fromContent = experiments.map(
      ({ title, href, summary, year, month }) => ({
        title,
        url: href,
        summary,
        date: `${MONTHS[month - 1]} ${year}`
      })
    )
    expect(fromContent.toSorted(byTitle)).toEqual(
      registryEntries().toSorted(byTitle)
    )
  })

  it('embeds the same apps as the playground pages', () => {
    for (const entry of experiments) {
      if (!('live' in entry)) continue
      const page = read(`pages${entry.href}.tsx`)
      expect(page, entry.title).toContain(`'${entry.live}'`)
    }
  })

  it('tells the same bio as the home page', () => {
    const joined = bio.map((run) => run.text).join('')
    expect(joined.replaceAll('’', "'")).toBe(bioText)
  })

  it('only links to pages that exist', () => {
    const index = JSON.parse(read('lib/generated/notion-index.json')) as {
      canonicalPageMap: Record<string, string>
    }
    // Section pages that Notion serves from outside the generated index.
    const known = new Set(['projects', 'writing'])
    const links = [
      ...posts,
      ...sitePages,
      ...workProjects,
      ...writingPersonal,
      ...writingSoftware,
      ...bio.filter((run) => run.href !== undefined)
    ]
    for (const { href = '' } of links) {
      if (!href.startsWith('/')) continue
      const slug = href.slice(1)
      if (known.has(slug) || slug in index.canonicalPageMap) continue
      const isPage = [`pages/${slug}.tsx`, `pages/${slug}/index.tsx`].some(
        (path) => {
          try {
            return read(path).length > 0
          } catch {
            return false
          }
        }
      )
      expect(isPage, `${href} is not a page`).toBe(true)
    }
  })
})
