import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

/**
 * Subscribe to ephemeral seat holds for a showtime via Supabase Realtime Presence.
 *
 * Pass `ownSeatIds` to broadcast that this client is holding those seats.
 * Returns the set of seat IDs currently held by *other* clients.
 */
export function useSeatHolds(
  showtimeId: string | undefined,
  ownSeatIds: string[] = [],
): Set<string> {
  const [heldByOthers, setHeldByOthers] = useState<Set<string>>(new Set())
  const myKey = useRef(crypto.randomUUID()).current

  useEffect(() => {
    if (!showtimeId) return

    const channel = supabase.channel(`seat-holds:${showtimeId}`, {
      config: { presence: { key: myKey } },
    })

    function sync() {
      const state = channel.presenceState<{ seatIds: string[] }>()
      const held = new Set<string>()
      for (const [key, presences] of Object.entries(state)) {
        if (key === myKey) continue
        for (const p of presences as Array<{ seatIds?: string[] }>) {
          for (const id of p.seatIds ?? []) held.add(id)
        }
      }
      setHeldByOthers(held)
    }

    channel
      .on('presence', { event: 'sync' }, sync)
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED' && ownSeatIds.length > 0) {
          await channel.track({ seatIds: ownSeatIds })
        }
      })

    return () => { supabase.removeChannel(channel) }
  }, [showtimeId])

  return heldByOthers
}
