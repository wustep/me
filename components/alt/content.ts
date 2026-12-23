/**
 * What the alternate home pages (/alt1 to /alt5) say and link to.
 *
 * Nothing here is new copy: titles, dates and notes come from the playground
 * registry, the current home page, lib/site-identity.ts and the site's feed.
 * The pages import this rather than the registry because the registry brings
 * every animated cover with it. `content.test.ts` fails if the two drift.
 */

import { githubUrl, linkedinUrl, xUrl } from '../../lib/site-identity'

export {
  bioText,
  siteName,
  siteTagline,
  workHistory,
  writingPersonal,
  writingSoftware
} from '../../lib/site-identity'

export type AltLink = {
  title: string
  href: string
  /** A few words about it, as the site already puts it. */
  note?: string
}

export type Experiment = {
  id: string
  title: string
  href: string
  /** The one-liner under the title on /playground. */
  summary: string
  year: number
  /** 1 to 12. */
  month: number
  /** The app itself, for a page that shows it running. */
  live?: string
  /** Starred in the playground sidebar. */
  starred?: boolean
}

/** Every playground entry, newest first. */
export const experiments = [
  {
    id: 'instruments',
    title: 'Instruments',
    href: '/playground/instruments',
    summary: 'Physically modeled piano, strings, and winds',
    year: 2026,
    month: 11,
    live: 'https://instruments-wustep.vercel.app/',
    starred: true
  },
  {
    id: 'jamming',
    title: 'Jamming',
    href: '/playground/jamming',
    summary: 'Doodled animals improvising music together',
    year: 2026,
    month: 10,
    live: 'https://jamming.wustep.me/'
  },
  {
    id: 'things',
    title: 'Things',
    href: '/playground/things',
    summary: 'A shelf of the real things I own',
    year: 2026,
    month: 10,
    live: 'https://things.wustep.me/'
  },
  {
    id: 'nordstage4',
    title: 'Nord Stage 4',
    href: '/playground/nordstage4',
    summary: 'Every Nord Stage 4 control, explained',
    year: 2026,
    month: 10,
    live: 'https://nordstage4.vercel.app/'
  },
  {
    id: 'ko-ii',
    title: 'EP-133 K.O. II',
    href: '/playground/ko-ii',
    summary: 'A playable, unofficial guide to the EP-133',
    year: 2026,
    month: 10,
    live: 'https://ko-ii.vercel.app/'
  },
  {
    id: 'contraptions',
    title: 'Contraptions',
    href: '/playground/contraptions',
    summary: 'Rube Goldberg experiments in <canvas>',
    year: 2026,
    month: 9,
    live: 'https://contraptions-wustep.vercel.app/',
    starred: true
  },
  {
    id: 'jev',
    title: 'Jev Playground',
    href: '/playground/jev',
    summary: 'Jev picks the labels; code writes the notes',
    year: 2026,
    month: 9,
    live: 'https://jev-playground.vercel.app/'
  },
  {
    id: 'maths',
    title: 'Maths',
    href: '/playground/maths',
    summary: 'AI agents taking runs at open math problems',
    year: 2026,
    month: 8,
    live: 'https://maths.wustep.me/'
  },
  {
    id: 'splashpanic',
    title: 'Splash Panic!',
    href: '/playground/splashpanic',
    summary: 'Multiplayer water-balloon chaos with bubble traps & rescues',
    year: 2026,
    month: 7,
    live: 'https://splashpanic.vercel.app/',
    starred: true
  },
  {
    id: 'stagebench',
    title: 'StageBench',
    href: '/playground/stagebench',
    summary: 'Evaluating models through Nord Stage 4 replicas',
    year: 2026,
    month: 6,
    live: 'https://stagebench.vercel.app/',
    starred: true
  },
  {
    id: 'lenses',
    title: 'Lenses',
    href: '/playground/lenses',
    summary: 'A canvas of frames for seeing the world',
    year: 2026,
    month: 5
  },
  {
    id: 'lenses-illustrations',
    title: 'Lenses Illustration Lab',
    href: '/playground/lenses-illustrations',
    summary: 'Testing ground for lenses illustrations and palettes',
    year: 2026,
    month: 5
  },
  {
    id: 'dom-ino',
    title: 'DOM-ino',
    href: '/playground/dom-ino',
    summary: 'Throw elements through text with real-time paragraph reflow',
    year: 2026,
    month: 4,
    live: 'https://dom-ino.vercel.app/'
  },
  {
    id: 'prompting',
    title: 'Prompting',
    href: '/prompting',
    summary: 'A field guide to prompting coding agents',
    year: 2026,
    month: 4
  },
  {
    id: 'bookshelf',
    title: 'Bookshelf',
    href: '/playground/bookshelf',
    summary: 'An interactive bookshelf of my favorite books',
    year: 2025,
    month: 12,
    live: 'https://wustep-bookshelf.vercel.app/'
  },
  {
    id: 'spot-it',
    title: 'Spot it!',
    href: '/playground/spot-it',
    summary: 'Explore the symbol matching card game and its mechanics',
    year: 2025,
    month: 12,
    live: 'https://spot-its.vercel.app/'
  },
  {
    id: 'shadcn-physics',
    title: 'Shadcn + Physics',
    href: '/playground/shadcn-physics',
    summary: 'Throw, stack, and collide shadcn/ui components with Matter.js',
    year: 2025,
    month: 5,
    live: 'https://shadbook-app.vercel.app/physics'
  },
  {
    id: 'midi-visualizer',
    title: 'MIDI Visualizer',
    href: '/playground/midi-visualizer',
    summary: 'Synthesia-inspired music visualizer',
    year: 2020,
    month: 12
  },
  {
    id: 'starry-sequencer',
    title: 'Starry Night Sequencer',
    href: '/playground/starry-sequencer',
    summary: 'Audio-reactive MIDI visualizer inspired by Van Gogh',
    year: 2016,
    month: 12,
    live: 'https://wustep.github.io/starry-sequencer/player.html'
  },
  {
    id: 'tbdbitl',
    title: 'TBDBITL',
    href: '/playground/tbdbitl',
    summary: 'D3.js infographic celebrating the Ohio State Marching band',
    year: 2016,
    month: 12,
    live: 'https://wustep.github.io/tbdbitl/'
  }
] as const satisfies readonly Experiment[]

export type ExperimentId = (typeof experiments)[number]['id']

const experimentsById = new Map<string, Experiment>(
  experiments.map((entry) => [entry.id, entry])
)

export function getExperiment(id: ExperimentId): Experiment {
  // Every ExperimentId comes from the list above, so the lookup can't miss.
  return experimentsById.get(id)!
}

/** The work projects on the home page. Its other four are experiments. */
export const workProjects = [
  {
    title: 'Building Dashboards at Notion',
    href: 'https://x.com/wustep/article/2032479265300852817',
    note: 'Behind the scenes of building and designing dashboards'
  },
  {
    title: 'Databases',
    href: '/notion',
    note: 'Database infrastructure and builder UX'
  },
  {
    title: 'Profiles',
    href: '/so-long-meta',
    note: 'Read my badge post about my 3 years at Facebook'
  }
] as const satisfies readonly AltLink[]

/** The site's index pages. */
export const sitePages = [
  { title: 'Projects', href: '/projects' },
  { title: 'Writing', href: '/writing' },
  { title: 'Playground', href: '/playground' },
  { title: 'Contact', href: '/contact' }
] as const satisfies readonly AltLink[]

export const socialLinks = [
  { title: 'X', href: xUrl },
  { title: 'LinkedIn', href: linkedinUrl },
  { title: 'GitHub', href: githubUrl }
] as const satisfies readonly AltLink[]

/** A run of the bio: plain text, a link, or a phrase with a note behind it. */
export type BioRun = { text: string; href?: string; note?: string }

/** The home page's bio with its links. Joined, it reads as `bioText`. */
export const bio: readonly BioRun[] = [
  {
    text: 'I’m Stephen, a product & design engineer who now also manages engineers. I think a lot about tools for thought, software design, and '
  },
  { text: 'personal philosophy', href: '/philosophy' },
  { text: '. I grew up mostly in ' },
  {
    text: 'Toledo, Ohio',
    note: 'Los Angeles, CA → Toledo, OH → Seattle, WA → San Francisco, CA. I moved a lot!'
  },
  { text: ', and live in San Francisco now. I also enjoy ' },
  {
    text: 'roguelike deckbuilders',
    note: 'Favorites: Slay the Spire 1 & 2, Monster Train, Balatro'
  },
  { text: ', ' },
  { text: 'piano improvisation', href: '/on-music-improvisation' },
  { text: ', and making ' },
  { text: 'random web projects', href: '/playground' },
  { text: '.' }
]

export type DatedPost = {
  title: string
  href: string
  year: number
  month: number
  day: number
}

/**
 * Posts with their publish dates, from https://wustep.me/feed. Newest first.
 * Two posts about playground entries (the Starry Night Sequencer and TBDBITL
 * write-ups) are left out because the entries stand for them.
 */
export const posts: readonly DatedPost[] = [
  { title: 'aug ’26', href: '/aug-26', year: 2026, month: 8, day: 31 },
  {
    title: 'Dashboards at Notion',
    href: '/dashboards',
    year: 2026,
    month: 3,
    day: 13
  },
  {
    title: 'Headspace, part 2',
    href: '/headspace-ii',
    year: 2026,
    month: 2,
    day: 26
  },
  { title: 'Spot it!', href: '/spot-it', year: 2026, month: 2, day: 17 },
  { title: 'oct ’25', href: '/oct-25', year: 2025, month: 10, day: 22 },
  {
    title: 'On philosophy',
    href: '/philosophy',
    year: 2025,
    month: 9,
    day: 15
  },
  {
    title: 'On music improvisation',
    href: '/on-music-improvisation',
    year: 2025,
    month: 6,
    day: 29
  },
  { title: 'april ’25', href: '/april-25', year: 2025, month: 5, day: 6 },
  {
    title: 'Shadbook: Design system docs',
    href: '/shadbook',
    year: 2025,
    month: 4,
    day: 6
  },
  { title: 'jan ’25', href: '/jan-25', year: 2025, month: 1, day: 26 },
  {
    title: 'Building Bomberman with Claude!',
    href: '/bomberman',
    year: 2024,
    month: 11,
    day: 30
  },
  {
    title: 'Software experimentation sins',
    href: '/experimentation-sins',
    year: 2024,
    month: 11,
    day: 17
  },
  { title: 'Headspace', href: '/headspace', year: 2024, month: 11, day: 7 },
  {
    title: 'Advice for students',
    href: '/advice-students',
    year: 2024,
    month: 9,
    day: 23
  },
  { title: 'On debugging', href: '/debugging', year: 2024, month: 8, day: 4 },
  { title: 'Foraging', href: '/foraging', year: 2024, month: 6, day: 25 },
  {
    title: 'Databases at Notion',
    href: '/notion',
    year: 2024,
    month: 4,
    day: 14
  },
  {
    title: 'Graphs of knowledge',
    href: '/cs-knowledge-graph',
    year: 2023,
    month: 3,
    day: 2
  },
  {
    title: 'Vulnerability',
    href: '/vulnerability',
    year: 2023,
    month: 2,
    day: 1
  },
  {
    title: 'Technology Recommendations',
    href: '/tech-recs',
    year: 2023,
    month: 1,
    day: 19
  },
  {
    title: 'Don’t thrash the user',
    href: '/thrash',
    year: 2022,
    month: 11,
    day: 28
  },
  {
    title: 'wustep.me: now powered by Notion',
    href: '/wustep-me',
    year: 2022,
    month: 11,
    day: 21
  },
  { title: 'Welcome!', href: '/welcome', year: 2022, month: 11, day: 19 },
  {
    title: 'So long, Meta',
    href: '/so-long-meta',
    year: 2022,
    month: 8,
    day: 8
  },
  {
    title: 'Profiles on Facebook.com',
    href: '/fb-profiles',
    year: 2022,
    month: 8,
    day: 1
  },
  { title: 'On Play', href: '/on-play', year: 2020, month: 10, day: 4 },
  { title: 'Highlighty', href: '/highlighty', year: 2020, month: 3, day: 1 },
  {
    title: 'Rapid Prototyping: Highlighty',
    href: '/rapid-prototyping-highlighty',
    year: 2019,
    month: 5,
    day: 18
  },
  {
    title: 'Books, Audiobooks, and Podcasts',
    href: '/books-podcasts',
    year: 2019,
    month: 5,
    day: 9
  },
  {
    title: 'wustep.me: powered by Ghost',
    href: '/wustep-me-ghost',
    year: 2019,
    month: 5,
    day: 6
  },
  { title: 'Chorus', href: '/chorus', year: 2018, month: 4, day: 30 },
  { title: 'Greenbears', href: '/greenbears', year: 2014, month: 12, day: 1 }
]
