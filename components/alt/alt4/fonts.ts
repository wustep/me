import localFont from 'next/font/local'

import { cn } from '@/lib/utils'

import styles from './letters.module.css'

/**
 * Libre Caslon Condensed, the only face on /alt4. Regular sets the running
 * text, bold marks where a part begins, and the italic is kept for the titles
 * of essays, the way a book would set them.
 *
 * The page's own letters come with its stylesheet (letters.module.css), so
 * these two files are only fetched for one that isn't among them, an “é” say.
 *
 * `preload: false`, because a preloaded face is fetched by every route on the
 * site, and this one belongs to /alt4.
 */
const caslon = localFont({
  src: [
    {
      path: '../../../lib/fonts/files/libre-caslon-condensed/libre-caslon-condensed-latin.woff2',
      weight: '400 700',
      style: 'normal'
    },
    {
      path: '../../../lib/fonts/files/libre-caslon-condensed/libre-caslon-condensed-latin-italic.woff2',
      weight: '400 700',
      style: 'italic'
    }
  ],
  variable: '--reflow-face',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  fallback: ['Times New Roman', 'Times', 'serif']
})

/** Defines both of the variables that the stylesheet's `font-family` names. */
export const typeClass = cn(styles.letters, caslon.variable)
