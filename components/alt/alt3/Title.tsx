import * as React from 'react'

import styles from './Title.module.css'

/** An experiment's title, with a plus as big as the letters beside it. */
export function Title({ children }: { children: string }) {
  return (
    <span>
      {children.split('+').map((part, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span className={styles.plus}>+</span>}
          {part}
        </React.Fragment>
      ))}
    </span>
  )
}
