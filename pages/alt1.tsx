import { NineLetters } from '@/components/alt/alt1/NineLetters'
import { AltHead } from '@/components/alt/AltHead'
import { useAltTheme } from '@/components/alt/useAltTheme'

export default function AltOnePage() {
  const { isDark } = useAltTheme()
  return (
    <>
      <AltHead number={1} themeColor={isDark ? '#481a46' : '#ff97b0'} />
      <NineLetters />
    </>
  )
}
