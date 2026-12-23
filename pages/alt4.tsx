import { Reflow } from '@/components/alt/alt4/Reflow'
import { AltHead } from '@/components/alt/AltHead'
import { useAltTheme } from '@/components/alt/useAltTheme'

/** One running text set huge, with the experiments lying in it to be thrown. */
export default function Alt4Page() {
  const { isDark, toggleDarkMode } = useAltTheme()
  return (
    <>
      <AltHead number={4} themeColor={isDark ? '#140f7a' : '#ffffff'} />
      <Reflow isDark={isDark} onToggleTheme={toggleDarkMode} />
    </>
  )
}
