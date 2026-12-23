import localFont from 'next/font/local'

/**
 * Anybody, for all of it. Its width axis runs from half to one and a half,
 * so a title can be squeezed by the fall and spread out to land, and eleven
 * titles of different lengths can all be set to one measure.
 *
 * `preload: false`, because a preloaded face is fetched by every route on the
 * site, and this one belongs to /alt3. What stands in for it until it comes
 * is in the page's styles.
 */
export const anybody = localFont({
  src: [
    {
      path: '../../../lib/fonts/files/anybody/anybody-latin.woff2',
      weight: '100 900',
      style: 'normal'
    }
  ],
  variable: '--anybody',
  display: 'swap',
  preload: false,
  declarations: [{ prop: 'font-stretch', value: '50% 150%' }],
  adjustFontFallback: false
})

/**
 * The same file, for the titles. In any other face they'd be the wrong length
 * and then jump, so they wait for this one (up to three seconds, as browsers
 * have it).
 */
export const anybodyTitle = localFont({
  src: [
    {
      path: '../../../lib/fonts/files/anybody/anybody-latin.woff2',
      weight: '100 900',
      style: 'normal'
    }
  ],
  variable: '--anybody-title',
  display: 'block',
  preload: false,
  declarations: [{ prop: 'font-stretch', value: '50% 150%' }],
  adjustFontFallback: false
})
