import type { MaybeRefOrGetter } from 'vue'
import type { PromotionPreview } from '#shared/types/promotion'

const PAUSE_MS = 300

export function usePromotionPreview(wanted: MaybeRefOrGetter<object | null>) {
  const { asAccount } = useAccount()
  const preview = ref<PromotionPreview | null>(null)
  const pending = ref(false)
  const failed = ref(false)
  let pause: ReturnType<typeof setTimeout> | undefined
  let latest = 0

  async function load(): Promise<void> {
    const body = toValue(wanted)
    if (body === null) {
      return
    }
    const turn = ++latest
    pending.value = true
    try {
      const answer = await asAccount($fetch<PromotionPreview>('/api/promotions/preview', { method: 'POST', body }))
      if (turn === latest) {
        preview.value = answer
        failed.value = false
      }
    } catch {
      if (turn === latest) {
        preview.value = null
        failed.value = true
      }
    } finally {
      if (turn === latest) {
        pending.value = false
      }
    }
  }

  onMounted(() => {
    void load()
    watch(() => JSON.stringify(toValue(wanted)), () => {
      clearTimeout(pause)
      latest++
      pending.value = toValue(wanted) !== null
      pause = setTimeout(() => void load(), PAUSE_MS)
    })
  })
  onScopeDispose(() => clearTimeout(pause))

  return { preview: shallowReadonly(preview), pending: readonly(pending), failed: readonly(failed), load }
}
