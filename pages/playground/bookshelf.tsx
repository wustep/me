import { useEffect, useState } from 'react'

import { PlaygroundLayout } from '@/components/wustep/PlaygroundLayout'
import { useDarkMode } from '@/lib/use-dark-mode'

const APP_URL = 'https://wustep-bookshelf.vercel.app/'

export default function PlaygroundBookshelfPage() {
  const [hasMounted, setHasMounted] = useState(false)
  const { isDarkMode } = useDarkMode()
  const mode = isDarkMode ? 'dark' : 'light'

  // The server renders light, so the iframe waits for the client to know the
  // theme; rendering it earlier would load the wrong ?mode= and then reload.
  useEffect(() => {
    setHasMounted(true)
  }, [])

  return (
    <PlaygroundLayout
      title='Bookshelf'
      breadcrumbs={[{ label: 'Bookshelf' }]}
      fullFrame
      openHref={APP_URL}
    >
      {/* The bookshelf app shows its own loader. Until it paints, this area
          shows the app's background (--bg-primary) so the hand-off is
          seamless in either theme. */}
      <div className='relative min-h-0 flex-1 bg-[#faf8f5] dark:bg-[#131110]'>
        {hasMounted && (
          <iframe
            src={`${APP_URL}?mode=${mode}`}
            title='Bookshelf'
            className='absolute inset-0 h-full w-full border-0'
            allow='autoplay; fullscreen'
            allowFullScreen
          />
        )}
      </div>
    </PlaygroundLayout>
  )
}
