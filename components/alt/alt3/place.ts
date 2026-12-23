/**
 * Which world each visit to the page is at. The router comes back to the top
 * of a page, which here is another world than the one a link was opened from.
 */
const name = () => {
  const state = window.history.state as { key?: string } | null
  return `fall-in:${state?.key ?? ''}`
}

export function rememberPlace(world: number) {
  try {
    sessionStorage.setItem(name(), String(world))
  } catch {
    // Storage can be turned off. Then it's the top.
  }
}

export function recallPlace(): number {
  try {
    return Number(sessionStorage.getItem(name())) || 0
  } catch {
    return 0
  }
}
