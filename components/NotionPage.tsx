import { track } from '@vercel/analytics'
import dynamic from 'next/dynamic'
import Head from 'next/head'
import Image from 'next/legacy/image'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { type PageBlock } from 'notion-types'
import {
  getBlockTitle,
  getBlockValue,
  getPageProperty,
  parsePageId
} from 'notion-utils'
import * as React from 'react'
import BodyClassName from 'react-body-classname'
import {
  type ComponentOverrideFn,
  type NotionComponents,
  NotionRenderer
} from 'react-notion-x'

import type * as types from '@/lib/types'
import * as config from '@/lib/config'
import { formatLongDate, formatMonthYear } from '@/lib/format-date'
import { getExternalUrlMap } from '@/lib/get-external-url-map'
import { mapImageUrl, shouldUnoptimizeNotionImage } from '@/lib/map-image-url'
import { getCanonicalPageUrl, mapPageUrl } from '@/lib/map-page-url'
import { getPageShareOverride } from '@/lib/page-share-overrides'
import { searchNotion } from '@/lib/search-notion'
import { shareCardUrl } from '@/lib/share-card'
import { smartenQuotes, smartenRecordMapQuotes } from '@/lib/smart-quotes'
import { useDarkMode } from '@/lib/use-dark-mode'
import { useSearchParam } from '@/lib/use-search-param'
import { cn } from '@/lib/utils'

import { ErrorPage } from './ErrorPage'
import { Footer } from './Footer'
import { Loading } from './Loading'
import { NotionPageHeader } from './NotionPageHeader'
import { NotionPageSkeleton } from './NotionPageSkeleton'
import { Page404 } from './Page404'
import { PageAside } from './PageAside'
import { PageHead } from './PageHead'
import { PrintBookmark } from './PrintBookmark'
import styles from './styles.module.css'
import { Comments } from './wustep/Comments'
import { WustepFooter } from './wustep/WustepFooter'

function NotionLegacyImage(props: React.ComponentProps<typeof Image>) {
  const src = typeof props.src === 'string' ? props.src : undefined
  return (
    <Image
      {...props}
      unoptimized={props.unoptimized || shouldUnoptimizeNotionImage(src)}
    />
  )
}

// -----------------------------------------------------------------------------
// dynamic imports for optional components
// -----------------------------------------------------------------------------

// `next/dynamic` only preloads a chunk before hydration when the loader is a
// direct `import()`. The previous `.then()` wrappers were invisible to that
// analysis, so these components rendered on the server and then hydrated as
// empty — React discarded the server tree on every Notion page.
const Code = dynamic(() => import('@/components/notion/code'))
const Collection = dynamic(() => import('@/components/notion/collection'))
const Equation = dynamic(() => import('@/components/notion/equation'))
const Pdf = dynamic(
  () => import('react-notion-x/build/third-party/pdf').then((m) => m.Pdf),
  {
    ssr: false
  }
)
const Modal = dynamic(
  () =>
    import('react-notion-x/build/third-party/modal').then((m) => {
      m.Modal.setAppElement('.notion-viewport')
      return m.Modal
    }),
  {
    ssr: false
  }
)

// Lazy like the other third-party embeds above: react-tweet only loads on the
// handful of pages that actually contain a tweet.
const Tweet = dynamic(() => import('./NotionTweet'), { ssr: false })

const propertyLastEditedTimeValue: ComponentOverrideFn = (
  { block, pageHeader },
  defaultFn
) => {
  if (pageHeader && block?.last_edited_time) {
    return `Last updated ${formatLongDate(block.last_edited_time)}`
  }

  return defaultFn()
}

const propertyDateValue: ComponentOverrideFn = (
  { data, schema, pageHeader },
  defaultFn
) => {
  if (pageHeader && schema?.name?.toLowerCase() === 'published') {
    const publishDate = data?.[0]?.[1]?.[0]?.[1]?.start_date

    if (publishDate) {
      return formatLongDate(publishDate)
    }
  }

  /* [@wustep: For list view dates, format as "Dec 2016" instead of "Dec 31, 2016"] */
  if (!pageHeader && data?.[0]?.[1]?.[0]?.[1]?.start_date) {
    return formatMonthYear(data[0][1][0][1].start_date)
  }

  return defaultFn()
}

const propertyTextValue: ComponentOverrideFn = (
  { schema, pageHeader },
  defaultFn
) => {
  if (pageHeader && schema?.name?.toLowerCase() === 'author') {
    return <b>{defaultFn()}</b>
  }

  return defaultFn()
}

interface NotionPageWrapperProps extends types.PageProps {
  componentOverrides?: Partial<NotionComponents>
}

export function NotionPage({
  site,
  recordMap,
  error,
  pageId,
  notionFallbackUrl,
  componentOverrides
}: NotionPageWrapperProps) {
  const router = useRouter()
  const lite = useSearchParam('lite')

  // lite mode is for oembed
  const isLiteMode = lite === 'true'

  const { isDarkMode } = useDarkMode()

  const externalUrlMap = React.useMemo(
    () =>
      recordMap ? getExternalUrlMap(recordMap) : new Map<string, string>(),
    [recordMap]
  )

  // What the renderer draws: the same blocks with typographic quotes in
  // their prose. Slugs, URLs and metadata keep reading `recordMap` itself.
  const displayRecordMap = React.useMemo(
    () => (recordMap ? smartenRecordMapQuotes(recordMap) : recordMap),
    [recordMap]
  )

  const siteMapPageUrl = React.useMemo(() => {
    const params: Record<string, string> = {}
    if (lite) params.lite = lite

    const searchParams = new URLSearchParams(params)
    if (!site) return undefined
    const baseMapPageUrl = mapPageUrl(site, recordMap!, searchParams)
    return (pageId = '') => {
      const externalUrl = externalUrlMap.get(
        parsePageId(pageId, { uuid: false })!
      )
      if (externalUrl) return externalUrl
      return baseMapPageUrl(pageId)
    }
  }, [site, recordMap, lite, externalUrlMap])

  const ExternalAwarePageLink = React.useMemo(() => {
    function PageLinkComponent(props: any) {
      const { href, ...rest } = props
      if (href && (href.startsWith('http://') || href.startsWith('https://'))) {
        return (
          <a
            href={href}
            target='_blank'
            rel='noopener noreferrer'
            data-external-link
            {...rest}
          />
        )
      }
      return <a href={href} {...rest} />
    }
    PageLinkComponent.displayName = 'ExternalAwarePageLink'
    return PageLinkComponent
  }, [])

  const components = React.useMemo<Partial<NotionComponents>>(
    () => ({
      nextLegacyImage: NotionLegacyImage,
      nextLink: Link,
      Code,
      Collection,
      Equation,
      Pdf,
      Modal,
      Tweet,
      Header: NotionPageHeader,
      PageLink: ExternalAwarePageLink,
      propertyLastEditedTimeValue,
      propertyTextValue,
      propertyDateValue,
      ...componentOverrides
    }),
    [componentOverrides, ExternalAwarePageLink]
  )

  const keys = Object.keys(recordMap?.block || {})
  const block = getBlockValue(recordMap?.block?.[keys[0]!])

  const isRootPage =
    parsePageId(block?.id) === parsePageId(site?.rootNotionPageId)

  const auxiliaryPageIds = new Set(Object.values(config.pageUrlOverrides))
  const isAuxiliaryPage =
    !isRootPage &&
    auxiliaryPageIds.has(parsePageId(block?.id, { uuid: false })!)

  const isBlogPost =
    block?.type === 'page' && block?.parent_table === 'collection'

  const showTableOfContents =
    !!isBlogPost &&
    !getPageProperty<string>('Disable Table of Contents', block, recordMap!)
  const minTableOfContentsItems = 3

  const pageAside = React.useMemo(
    () => (
      <PageAside
        block={block!}
        recordMap={recordMap!}
        isBlogPost={isBlogPost}
      />
    ),
    [block, recordMap, isBlogPost]
  )

  const footer = React.useMemo(() => <Footer />, [])

  // Redirect to external URL if the page has one configured
  const externalRedirectUrl = React.useMemo(() => {
    if (!block || !recordMap) return null
    const isExternal = getPageProperty<boolean>('External', block, recordMap)
    if (!isExternal) return null
    return getPageProperty<string>('External URL', block, recordMap) || null
  }, [block, recordMap])

  React.useEffect(() => {
    if (externalRedirectUrl) {
      window.location.replace(externalRedirectUrl)
    }
  }, [externalRedirectUrl])

  React.useEffect(() => {
    if (notionFallbackUrl) {
      track('notion-fallback-redirect', {
        page: pageId ?? 'unknown',
        destination: notionFallbackUrl
      })
      window.location.replace(notionFallbackUrl)
    }
  }, [notionFallbackUrl, pageId])

  if (router.isFallback) {
    return <NotionPageSkeleton />
  }

  if (externalRedirectUrl && block && recordMap) {
    // Posts marked External (e.g. /dashboards → an X article) only bounce
    // visitors to the real post. Give crawlers a real title and description
    // instead of an empty head, but keep the stub itself out of search: the
    // canonical copy lives at the external URL.
    const description = getPageProperty<string>('Description', block, recordMap)
    return (
      <>
        <Head>
          <title>{getBlockTitle(block, recordMap) || site?.name}</title>
          {description && <meta name='description' content={description} />}
          <meta name='robots' content='noindex,follow' />
        </Head>
        <Loading />
      </>
    )
  }

  if (externalRedirectUrl || notionFallbackUrl) {
    return <Loading />
  }

  if (error || !site || !block || !recordMap) {
    if (error && error.statusCode !== 404) {
      return <ErrorPage statusCode={error.statusCode} />
    }

    return <Page404 site={site} pageId={pageId} error={error} />
  }

  const title = getBlockTitle(block, recordMap) || site.name

  if (config.isDev) {
    // @wustep: only do this if in dev
    console.log('notion page', {
      title,
      pageId,
      rootNotionPageId: site.rootNotionPageId,
      recordMap
    })
  }

  if (!config.isServer) {
    // add important objects to the window global for easy debugging
    const g = window as unknown as Record<string, unknown>
    g.pageId = pageId
    g.recordMap = recordMap
    g.block = block
  }

  const canonicalPageUrl = config.isDev
    ? undefined
    : getCanonicalPageUrl(site, recordMap)(pageId)

  const socialImage = mapImageUrl(
    getPageProperty<string>('Social Image', block, recordMap) ||
      (block as PageBlock).format?.page_cover ||
      config.defaultPageCover,
    block
  )

  // Index pages mounted at fixed paths (/updates, /writing…) have no
  // Description or cover of their own; give them real share copy and cards.
  const shareOverride = getPageShareOverride(pageId)

  const socialDescription =
    getPageProperty<string>('Description', block, recordMap) ||
    shareOverride?.description ||
    config.description

  const shouldDisableCollectionLinks = getPageProperty<string>(
    'Disable Collection Links',
    block,
    recordMap
  )

  // @wustep: Show post comments!
  const postComments =
    !isRootPage &&
    getPageProperty<string>('Author', block, recordMap) === 'Stephen Wu' &&
    getPageProperty<boolean>('Disable Comments', block, recordMap) !== true ? (
      <Comments />
    ) : undefined

  // @wustep: Custom post footers based on author
  const postFooter =
    !isRootPage &&
    getPageProperty<string>('Author', block, recordMap) === 'Stephen Wu' ? (
      <>
        <WustepFooter />
        <PrintBookmark
          title={smartenQuotes(title)}
          icon={(block as PageBlock).format?.page_icon}
          author={site.name}
          url={getCanonicalPageUrl(site, recordMap)(pageId)}
        />
      </>
    ) : undefined

  // @wustep: Allow showing property names normally
  const enablePagePropertyNames = getPageProperty<boolean>(
    'Enable Page Property Names',
    block,
    recordMap
  )

  return (
    <>
      <PageHead
        pageId={pageId}
        site={site}
        title={shareOverride?.title ?? title}
        description={socialDescription}
        image={socialImage}
        shareImage={shareOverride && shareCardUrl(shareOverride.card)}
        url={canonicalPageUrl}
        isBlogPost={isBlogPost}
      />

      {isLiteMode && <BodyClassName className='notion-lite' />}
      {isDarkMode && <BodyClassName className='dark-mode' />}

      <NotionRenderer
        bodyClassName={cn(
          styles.notion,
          pageId === site.rootNotionPageId && 'index-page',
          isAuxiliaryPage && 'auxiliary-page',
          shouldDisableCollectionLinks && 'disable-collection-links',
          enablePagePropertyNames && 'enable-page-property-names'
        )}
        darkMode={isDarkMode}
        components={components}
        recordMap={displayRecordMap!}
        rootPageId={site.rootNotionPageId}
        rootDomain={site.domain}
        fullPage={!isLiteMode}
        previewImages={!!recordMap.preview_images}
        showCollectionViewDropdown={false}
        showTableOfContents={showTableOfContents}
        minTableOfContentsItems={minTableOfContentsItems}
        defaultPageIcon={config.defaultPageIcon}
        defaultPageCover={config.defaultPageCover}
        defaultPageCoverPosition={config.defaultPageCoverPosition}
        mapPageUrl={siteMapPageUrl}
        mapImageUrl={mapImageUrl}
        searchNotion={config.isSearchEnabled ? searchNotion : undefined}
        pageAside={pageAside}
        pageFooter={
          <>
            {postFooter}
            {postComments}
          </>
        }
        footer={footer}
      />
    </>
  )
}
