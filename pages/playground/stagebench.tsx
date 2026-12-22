import { PlaygroundLayout } from '@/components/wustep/PlaygroundLayout'

const APP_URL = 'https://stagebench.vercel.app/'

export default function PlaygroundStageBenchPage() {
  return (
    <PlaygroundLayout
      title='StageBench'
      breadcrumbs={[{ label: 'StageBench' }]}
      fullFrame
      openHref={APP_URL}
    >
      <iframe
        src={APP_URL}
        title='StageBench'
        className='flex-1 w-full border-0'
        loading='lazy'
        allow='autoplay; fullscreen'
        allowFullScreen
      />
    </PlaygroundLayout>
  )
}
