import { Score } from '@/components/alt/alt5/Score'
import { AltHead } from '@/components/alt/AltHead'
import { useAltTheme } from '@/components/alt/useAltTheme'

export default function Alt5() {
  const { isDark } = useAltTheme()
  return (
    <>
      <AltHead number={5} themeColor={isDark ? '#000000' : '#ffd21a'} />
      <Score />
    </>
  )
}
