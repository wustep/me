import localFont from 'next/font/local'

/**
 * Gabarito, for every word on the page: sturdy and geometric, with round
 * bowls and flat ends like the nine letters.
 *
 * `preload: false`, because a preloaded face is fetched by every route on the
 * site, and this one belongs to /alt1.
 */
export const gabarito = localFont({
  src: [
    {
      path: '../../../lib/fonts/files/gabarito/gabarito-latin.woff2',
      weight: '400 900',
      style: 'normal'
    }
  ],
  variable: '--nl-sans',
  display: 'swap',
  preload: false,
  // Until it arrives, Arial drawn as wide and set as high, so no line moves.
  adjustFontFallback: 'Arial',
  fallback: ['system-ui', 'sans-serif']
})
