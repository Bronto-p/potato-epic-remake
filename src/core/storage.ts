// The callbacks are synchronous. A lock must never span a frame, an SDK
// request, an animation or a user prompt.
export type Exclusive = <T>(apply: () => T) => Promise<T>
export const withSaveLock: Exclusive = async <T>(apply: () => T) => {
  let entered = false
  try {
    const locks = globalThis.navigator?.locks
    if (locks)
      return await locks.request('windport:save', () => {
        entered = true
        return apply()
      })
  } catch (error) {
    // A denied Locks API can fall back to a fresh read. Never replay a
    // callback that already ran, even if it threw after granting a reward.
    if (entered) throw error
  }
  return apply()
}
