import Head from 'next/head'

import { bioText, siteName } from '@/lib/site-identity'

/**
 * The head of an alternate home page. They all repeat the real home page's
 * content, so they ask search engines to skip them, and the tab says which
 * one it is.
 */
export function AltHead({
  number,
  themeColor
}: {
  number: 1 | 2 | 3 | 4 | 5
  /** Tints the browser chrome on phones; pass the page's current ground. */
  themeColor?: string
}) {
  return (
    <Head>
      <title>{`${siteName} (alt ${number})`}</title>
      <meta name='description' content={bioText} />
      <meta name='robots' content='noindex' key='robots' />
      {themeColor && (
        <meta name='theme-color' content={themeColor} key='theme-color' />
      )}
    </Head>
  )
}
