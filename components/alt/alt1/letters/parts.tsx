import { type Kind, SIZES } from './sizes'

/** A box of a part's own size, centred; `line` draws it as an outline. */
function Box({
  kind,
  fill,
  line
}: {
  kind: Kind
  fill: string
  line?: string
}) {
  const size = SIZES[kind]
  const inset = line ? 2 : 0
  const stroke = line ? { stroke: line, strokeWidth: 4 } : undefined
  if ('r' in size) return <circle r={size.r - inset} fill={fill} {...stroke} />
  return (
    <rect
      x={-size.w / 2 + inset}
      y={-size.h / 2 + inset}
      width={size.w - 2 * inset}
      height={size.h - 2 * inset}
      rx={size.round - inset}
      fill={fill}
      {...stroke}
    />
  )
}

/** The line that stands for a label, at this size. */
function Label({ w, fill = '#fff' }: { w: number; fill?: string }) {
  return <rect x={-w / 2} y={-4.5} width={w} height={9} rx={4.5} fill={fill} />
}

const AVATARS = {
  avatarA: 'var(--ui-yellow)',
  avatarB: 'var(--ui-blue)',
  avatarC: 'var(--ui-violet)'
} as const

/**
 * One shadcn/ui component, as plain as it can be and still be itself. Its
 * light and dark themes swap with the tube, which is dark by day.
 */
export function Part({ kind }: { kind: Kind }) {
  switch (kind) {
    case 'primary':
      return (
        <>
          <Box kind={kind} fill='var(--ui-primary)' />
          <Label w={46} />
        </>
      )
    case 'destructive':
      return (
        <>
          <Box kind={kind} fill='var(--ui-red)' />
          <Label w={40} />
        </>
      )
    case 'outline':
      return (
        <>
          <Box kind={kind} fill='var(--tube)' line='var(--ui-line)' />
          <Label w={40} fill='var(--ui-line)' />
        </>
      )
    case 'secondary':
      return (
        <>
          <Box kind={kind} fill='var(--ui-soft)' />
          <Label w={36} fill='var(--ui-line)' />
        </>
      )
    case 'switchOn':
      return (
        <>
          <Box kind={kind} fill='var(--ui-green)' />
          <circle cx={16} r={15} fill='#fff' />
        </>
      )
    case 'switchOff':
      return (
        <>
          <Box kind={kind} fill='var(--ui-off)' />
          <circle cx={-16} r={15} fill='#fff' />
        </>
      )
    case 'slider':
      return (
        <>
          <rect
            x={-39}
            y={-6}
            width={78}
            height={12}
            rx={6}
            fill='var(--ui-soft)'
          />
          <rect
            x={-39}
            y={-6}
            width={46}
            height={12}
            rx={6}
            fill='var(--ui-line)'
          />
          <circle
            cx={8}
            r={12}
            fill='var(--tube)'
            stroke='var(--ui-line)'
            strokeWidth={4}
          />
        </>
      )
    case 'progress':
      return (
        <>
          <Box kind={kind} fill='var(--ui-soft)' />
          <rect
            x={-38}
            y={-10.5}
            width={51}
            height={21}
            rx={10.5}
            fill='var(--ui-blue)'
          />
        </>
      )
    case 'badgeGreen':
      return (
        <>
          <Box kind={kind} fill='var(--ui-green)' />
          <Label w={31} />
        </>
      )
    case 'badgeBlue':
      return (
        <>
          <Box kind={kind} fill='var(--ui-blue)' />
          <Label w={26} />
        </>
      )
    case 'badgeViolet':
      return (
        <>
          <Box kind={kind} fill='var(--ui-violet)' />
          <Label w={36} />
        </>
      )
    case 'avatarA':
    case 'avatarB':
    case 'avatarC':
      return (
        <>
          <Box kind={kind} fill={AVATARS[kind]} />
          <circle cy={-6} r={8.5} fill='#fff' />
          <path
            d='M-15 17.500A15 11.500 0 0 1 15 17.500A25 25 0 0 1 -15 17.500Z'
            fill='#fff'
          />
        </>
      )
    case 'check':
      return (
        <>
          <Box kind={kind} fill='var(--ui-primary)' />
          <path
            d='M-9 0.500L-3 7L9 -6.500'
            fill='none'
            stroke='#fff'
            strokeWidth={5.5}
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </>
      )
    case 'icon':
      return (
        <>
          <Box kind={kind} fill='var(--tube)' line='var(--ui-line)' />
          <path
            d='M-9.500 0H9.500M0 -9.500V9.500'
            stroke='var(--ui-line)'
            strokeWidth={5}
            strokeLinecap='round'
          />
        </>
      )
    case 'like':
      return (
        <>
          <Box kind={kind} fill='var(--ui-violet)' />
          <path
            d='M0 13C-19 1 -13 -13 0 -4.500C13 -13 19 1 0 13Z'
            fill='#fff'
          />
        </>
      )
  }
}
