import { useEffect, useState } from 'react'

import { PlaygroundLayout } from '@/components/wustep/PlaygroundLayout'
import { shareVideo } from '@/lib/share-card'

const APP_URL = 'https://dom-ino.vercel.app/'

export default function PlaygroundDominoPage() {
  const [hasMounted, setHasMounted] = useState(false)

  useEffect(() => {
    setHasMounted(true)
  }, [])

  return (
    <PlaygroundLayout
      title='DOM-ino'
      breadcrumbs={[{ label: 'DOM-ino' }]}
      shareVideo={shareVideo('playground/og/dom-ino')}
      fullFrame
      openHref={APP_URL}
    >
      {hasMounted && (
        <iframe
          src={APP_URL}
          title='DOM-ino'
          className='flex-1 w-full border-0'
          loading='lazy'
          allow='autoplay; fullscreen'
          allowFullScreen
        />
      )}
    </PlaygroundLayout>
  )
}
