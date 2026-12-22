import { PlaygroundLayout } from '@/components/wustep/PlaygroundLayout'

const APP_URL = 'https://wustep.github.io/tbdbitl/'

export default function PlaygroundTbdbitlPage() {
  return (
    <PlaygroundLayout
      title='TBDBITL'
      breadcrumbs={[{ label: 'TBDBITL' }]}
      fullFrame
      openHref={APP_URL}
    >
      <iframe
        src={APP_URL}
        title='TBDBITL'
        className='flex-1 w-full border-0'
        loading='lazy'
        allow='autoplay; fullscreen'
        allowFullScreen
      />
    </PlaygroundLayout>
  )
}
