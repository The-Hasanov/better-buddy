import type { ClientModule, ClientSurface } from 'claude-code'

import type { Size } from './render'

type Viewer = { isAway: boolean; isMotionReduced: boolean }
type PadInput = { key?: string; clickAt?: { x: number; y: number } }
export type PadMessage = PadInput & { viewer?: Viewer }

const VIEWER_CHECK_MS = 500

const viewerOf = ({ isWindowFocused, isMotionReduced }: ClientSurface<Viewer | null>): Viewer => ({ isAway: !isWindowFocused, isMotionReduced })

const send = (surface: ClientSurface<Viewer | null>, input: PadInput) => {
  const viewer = viewerOf(surface)
  surface.setState(viewer)
  surface.post({ ...input, viewer })
}

const Pad: ClientModule<Size, Viewer | null> = ({ columns, rows }, surface) => {
  const { Box } = surface.elements

  if (surface.state === undefined) {
    surface.setState(null)
    surface.onKey(({ key, ctrl, meta }) => {
      if (!ctrl && !meta) send(surface, { key })
    })
    surface.onPointer(({ type, x, y }) => {
      if (type === 'down') send(surface, { clickAt: { x, y } })
    })
    surface.every(VIEWER_CHECK_MS, () => {
      const viewer = viewerOf(surface)
      const isKnown = viewer.isAway === surface.state?.isAway && viewer.isMotionReduced === surface.state.isMotionReduced
      if (!isKnown) send(surface, {})
    })
  }

  return <Box width={columns} height={rows} />
}

export default Pad
