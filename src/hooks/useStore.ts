import { useEffect, useState } from 'react'
import { pepStore } from '../core/store'
import type { AppSnapshot } from '../core/store'

export function useStore(): AppSnapshot {
  const [snap, setSnap] = useState<AppSnapshot>(() => pepStore.snapshot)
  useEffect(() => pepStore.subscribe(() => setSnap(pepStore.snapshot)), [])
  return snap
}
