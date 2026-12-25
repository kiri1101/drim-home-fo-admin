import type { MaybeRefOrGetter } from 'vue'
import type { Queue } from '#shared/types/verification'

export function useQueue(page: MaybeRefOrGetter<number> = 1) {
  const { refresh: checkAccount } = useAccount()
  const wanted = computed(() => toValue(page))
  const answer = useFetch<Queue>('/api/verifications', { key: computed(() => `queue-${wanted.value}`), query: { page: wanted } })
  if (import.meta.client) {
    watch(answer.error, (error) => {
      if (error) {
        void checkAccount()
      }
    })
  }
  return answer
}
