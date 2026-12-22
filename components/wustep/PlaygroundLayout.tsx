'use client'

import { ExternalLink } from 'lucide-react'
import Link from 'next/link'
import * as React from 'react'

import { HouseFillIcon } from '@/components/icons/InlineIcons'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger
} from '@/components/ui/sidebar'
import { OwnerModeToggle } from '@/components/wustep/OwnerModeToggle'
import { PlaygroundHead } from '@/components/wustep/PlaygroundHead'
import { PlaygroundSidebar } from '@/components/wustep/PlaygroundSidebar'
import { ThemeToggle } from '@/components/wustep/ThemeToggle'
import {
  migrateSidebarCookie,
  readSidebarOpen,
  SIDEBAR_READY_ATTR,
  subscribeSidebarOpen,
  writeSidebarOpen
} from '@/lib/playground-sidebar'
import { type ShareVideo } from '@/lib/share-card'
import { useDarkMode } from '@/lib/use-dark-mode'
import { cn } from '@/lib/utils'

type PlaygroundThemeContextValue = {
  hasMounted: boolean
  isDarkMode: boolean
  toggleDarkMode: () => void
}

const PlaygroundThemeContext =
  React.createContext<PlaygroundThemeContextValue | null>(null)

const getClientSidebarOpen = () => readSidebarOpen() ?? true
// Static HTML is always rendered open, so hydration must start open too —
// React doesn't patch attributes that differ from the server HTML.
const getServerSidebarOpen = () => true

export function usePlaygroundTheme() {
  return React.useContext(PlaygroundThemeContext)
}

interface PlaygroundLayoutProps {
  children: React.ReactNode
  title: string
  /** Meta description for pages not in the registry (entries use theirs). */
  description?: string
  /** Looping link-preview clip (og:video), shown beside the share card. */
  shareVideo?: ShareVideo
  /** Absolute URL of a 1200×630 share card that replaces the registry one. */
  shareImage?: string
  breadcrumbs?: { label: string; href?: string }[]
  /** When true, children fill the entire frame (no padding, no title, no max-width) */
  fullFrame?: boolean
  /** Standalone URL for iframe toys — shown as an "open in its own tab" header action. */
  openHref?: string
}

export function PlaygroundLayout({
  children,
  title,
  description,
  shareVideo,
  shareImage,
  breadcrumbs = [],
  fullFrame = false,
  openHref
}: PlaygroundLayoutProps) {
  const [hasMounted, setHasMounted] = React.useState(false)
  // Client-side navigations mount with the stored preference. A hard load
  // hydrates open and then re-renders collapsed if that's the preference;
  // the _document noflash script has the CSS showing it collapsed already.
  const isSidebarOpen = React.useSyncExternalStore(
    subscribeSidebarOpen,
    getClientSidebarOpen,
    getServerSidebarOpen
  )
  const { isDarkMode, toggleDarkMode } = useDarkMode()

  React.useEffect(() => {
    setHasMounted(true)
    migrateSidebarCookie()
    // The store re-render above has committed by the next frame; hand the
    // sidebar back to its own classes (and transitions) then.
    const frame = requestAnimationFrame(() => {
      document.documentElement.setAttribute(SIDEBAR_READY_ATTR, '')
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  const playgroundTheme = React.useMemo(
    () => ({ hasMounted, isDarkMode, toggleDarkMode }),
    [hasMounted, isDarkMode, toggleDarkMode]
  )

  return (
    <PlaygroundThemeContext.Provider value={playgroundTheme}>
      <PlaygroundHead
        title={title}
        description={description}
        shareVideo={shareVideo}
        shareImage={shareImage}
      />
      <SidebarProvider
        open={isSidebarOpen}
        onOpenChange={writeSidebarOpen}
        style={
          {
            '--sidebar-width': '16rem'
          } as React.CSSProperties
        }
      >
        <PlaygroundSidebar />
        <LayoutContent
          title={title}
          breadcrumbs={breadcrumbs}
          hasMounted={hasMounted}
          isDarkMode={isDarkMode}
          toggleDarkMode={toggleDarkMode}
          fullFrame={fullFrame}
          openHref={openHref}
        >
          {children}
        </LayoutContent>
      </SidebarProvider>
    </PlaygroundThemeContext.Provider>
  )
}

type LayoutContentProps = PlaygroundLayoutProps & {
  hasMounted: boolean
  isDarkMode: boolean
  toggleDarkMode: () => void
}

function LayoutContent({
  children,
  title,
  breadcrumbs,
  hasMounted,
  isDarkMode,
  toggleDarkMode,
  fullFrame,
  openHref
}: LayoutContentProps) {
  return (
    <SidebarInset className='bg-background'>
      <header className='owner-mode-toggle-reveal-group flex h-[55px] shrink-0 items-center gap-2 border-b px-4 pr-3 bg-background'>
        <SidebarTrigger className='-ml-1' />
        {/* The grid's only crumb is hidden on phones, so its rule goes too. */}
        <Separator
          orientation='vertical'
          className={cn(
            'mr-2 data-[orientation=vertical]:h-4',
            !breadcrumbs?.length && 'hidden md:block'
          )}
        />
        <Breadcrumb>
          <BreadcrumbList>
            {[
              { label: 'Playground', href: '/playground', hideOnMobile: true },
              ...(breadcrumbs ?? [])
            ].map((crumb, index, arr) => (
              <React.Fragment key={`${crumb.label}-${index}`}>
                <BreadcrumbItem
                  className={index === 0 ? 'hidden md:block' : undefined}
                >
                  {crumb.href ? (
                    <BreadcrumbLink href={crumb.href}>
                      {crumb.label}
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                  )}
                </BreadcrumbItem>
                {index < arr.length - 1 && (
                  <BreadcrumbSeparator
                    className={index === 0 ? 'hidden md:block' : undefined}
                  />
                )}
              </React.Fragment>
            ))}
          </BreadcrumbList>
        </Breadcrumb>
        <div className='relative ml-auto flex items-center gap-2'>
          {openHref ? (
            <>
              <a
                href={openHref}
                target='_blank'
                rel='noreferrer'
                aria-label='Open in its own tab'
                title='Open in its own tab'
                className='playground-action-button relative inline-flex h-8 w-8 items-center justify-center rounded-md after:absolute after:-inset-1.5'
              >
                <ExternalLink className='h-4 w-4' aria-hidden='true' />
              </a>
              <Separator
                orientation='vertical'
                className='data-[orientation=vertical]:h-4'
              />
            </>
          ) : null}
          <Link
            href='/'
            className='playground-home-button playground-action-button relative inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors after:absolute after:-inset-1.5'
            aria-label='Go home'
          >
            <HouseFillIcon className='playground-home-icon h-4 w-4' />
          </Link>
          <OwnerModeToggle className='playground-owner-mode-toggle playground-action-button relative h-8 w-8 rounded-md text-base after:absolute after:-inset-1.5' />
          <ThemeToggle
            isDark={hasMounted ? isDarkMode : false}
            onToggle={toggleDarkMode}
            className='playground-theme-button playground-action-button relative inline-flex h-8 w-8 items-center justify-center rounded-md after:absolute after:-inset-1.5'
          />
        </div>
      </header>
      {fullFrame ? (
        <div className='flex min-w-0 flex-1 flex-col bg-background'>
          {children}
        </div>
      ) : (
        <div className='flex flex-1 flex-col gap-4 p-4 pt-8 pb-16 bg-background'>
          <div className='w-full max-w-4xl mx-auto'>
            <h1 className='text-4xl font-bold tracking-[-0.02em] mb-8'>
              {title}
            </h1>
            {children}
          </div>
        </div>
      )}
    </SidebarInset>
  )
}
