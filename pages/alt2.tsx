import { Repaint } from '@/components/alt/alt2/Repaint'
import { AltHead } from '@/components/alt/AltHead'
import { useAltTheme } from '@/components/alt/useAltTheme'

export default function AltTwoPage() {
  const { isDark } = useAltTheme()
  return (
    <>
      <AltHead number={2} themeColor={isDark ? '#1a2520' : '#eceeed'} />
      <Repaint />
    </>
  )
}
