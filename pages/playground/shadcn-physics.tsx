import { PlaygroundLayout } from '@/components/wustep/PlaygroundLayout'

const APP_URL = 'https://shadbook-app.vercel.app/physics'

export default function ShadcnPhysicsPage() {
  return (
    <PlaygroundLayout
      title='Shadcn + Physics'
      breadcrumbs={[{ label: 'Shadcn + Physics' }]}
      fullFrame
      openHref={APP_URL}
    >
      <iframe
        src={APP_URL}
        title='Shadcn + Physics'
        className='flex-1 w-full border-0'
        loading='lazy'
        allow='accelerometer; ambient-light-sensor; fullscreen; gyroscope; magnetometer; xr-spatial-tracking'
        allowFullScreen
      />
    </PlaygroundLayout>
  )
}
