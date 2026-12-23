import localFont from 'next/font/local'

/**
 * Jost, for the score: it's drawn after the geometric sans-serifs of 1920s
 * Germany, which concert posters were still set in forty years later. The
 * page uses the ends of its range, large and light or small and heavy.
 *
 * `preload: false`, because a preloaded face is fetched by every route on the
 * site, and this one belongs to /alt5.
 */
export const jost = localFont({
  src: [
    {
      path: '../../../lib/fonts/files/jost/jost-latin.woff2',
      weight: '100 900',
      style: 'normal'
    }
  ],
  variable: '--score-font',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  fallback: ['Futura', 'Century Gothic', 'Avenir Next', 'sans-serif']
})
