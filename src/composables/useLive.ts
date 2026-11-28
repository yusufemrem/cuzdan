import { liveQuery } from 'dexie'
import { onScopeDispose, ref, shallowRef, type Ref, type ShallowRef } from 'vue'

/**
 * Dexie sorgusunu reaktif hale getirir: veritabanı değişince otomatik güncellenir
 * (başka sekmede yapılan değişiklikler dahil).
 */
export function useLive<T>(query: () => T | Promise<T>, initial: T): {
  data: ShallowRef<T>
  ready: Ref<boolean>
  error: Ref<unknown>
} {
  const data = shallowRef(initial) as ShallowRef<T>
  const ready = ref(false)
  const error = ref<unknown>(null)
  const sub = liveQuery(query).subscribe({
    next: (v) => {
      data.value = v
      ready.value = true
    },
    error: (e) => {
      error.value = e
      ready.value = true
      console.error(e)
    },
  })
  onScopeDispose(() => sub.unsubscribe())
  return { data, ready, error }
}
