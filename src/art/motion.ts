import { clamp } from '../core/math'

function ease(from: number, to: number, x: number) {
  const t = clamp((x - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}

// Normalized phases for reaching, removing the empty magazine, seating
// the replacement and returning the support hand to the forward grip.
export function reloadPose(progress: number, tubeFeed: boolean) {
  const t = clamp(progress, 0, 1)
  const reach = ease(0.04, 0.25, t) * (1 - ease(0.78, 0.965, t))
  const removal = ease(0.24, 0.445, t) * (1 - ease(0.55, 0.775, t))
  const rack = ease(0.76, 0.839, t) * (1 - ease(0.84, 0.91, t))
  const cant = ease(0, 0.21, t) * (1 - ease(0.79, 1, t))
  const feed = Math.sin(Math.PI * clamp((t - 0.22) / 0.55, 0, 1) * 3) ** 2 * reach
  return { reach, travel: tubeFeed ? feed * 0.26 : removal, rack, cant }
}
