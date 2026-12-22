import styles from './PrintBookmark.module.css'

/**
 * What a post leaves behind when it is printed: a bookmark to cut out, with
 * the post's own icon and title, its address, somewhere to note how far you
 * got, and the site's turtle walking along the edge. It takes the place of
 * the author card and the social links, which are no use on paper.
 *
 * Never shown on screen. The rest of the print styles are in
 * styles/print.css.
 */
export function PrintBookmark({
  title,
  icon,
  author,
  url
}: {
  title: string
  /** The page's Notion icon. Only an emoji is used; an image is left out. */
  icon?: string | null
  author: string
  url: string
}) {
  const emoji = icon && !/[./]/.test(icon) ? icon : undefined

  return (
    <aside className={styles.wrapper} aria-hidden='true'>
      <p className={styles.hint}>
        <ScissorsIcon /> Reading this in more than one sitting? Here&rsquo;s a
        bookmark.
      </p>
      <div className={styles.bookmark}>
        <span className={styles.hole} />
        <div className={styles.text}>
          <div className={styles.heading}>
            {emoji && <span className={styles.icon}>{emoji}</span>}
            <div>
              <div className={styles.title}>{title}</div>
              <div className={styles.source}>
                {author} · {url.replace(/^https?:\/\//, '')}
              </div>
            </div>
          </div>
          <div className={styles.progress}>
            Slow and steady: <Blank /> <Blank /> <Blank />
          </div>
        </div>
        <img
          className={styles.turtle}
          src='/favicon-192x192.png'
          alt=''
          width={192}
          height={192}
        />
      </div>
    </aside>
  )
}

/** Somewhere to write a page number. */
function Blank() {
  return (
    <span className={styles.blank}>
      page <span className={styles.rule} />
    </span>
  )
}

function ScissorsIcon() {
  return (
    <svg
      className={styles.scissors}
      viewBox='0 0 24 24'
      fill='none'
      stroke='currentColor'
      strokeWidth='1.8'
      strokeLinecap='round'
    >
      <circle cx='6' cy='6' r='3' />
      <circle cx='6' cy='18' r='3' />
      <path d='M8.6 7.6 20 16M8.6 16.4 20 8' />
    </svg>
  )
}
