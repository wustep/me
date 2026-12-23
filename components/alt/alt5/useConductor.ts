import * as React from 'react'

import { conduct, type Conductor, type State } from './conductor'

/** The performance, for as long as the sheet is on the page. */
export function useConductor(sheet: React.RefObject<HTMLElement | null>) {
  const [state, setState] = React.useState<State>({
    playing: 'no',
    sound: null
  })
  const conductor = React.useRef<Conductor>(null)

  React.useEffect(() => {
    if (!sheet.current) return
    const own = conduct(sheet.current, setState)
    conductor.current = own
    return () => {
      conductor.current = null
      own.destroy()
    }
  }, [sheet])

  return { ...state, conductor }
}
