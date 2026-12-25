<script setup lang="ts">
import type { DocumentFile, Verification } from '#shared/types/verification'

const id = String(useRoute().params.id)
const { asAccount, refresh: checkAccount } = useAccount()
const { data: request, error, refresh } = await useFetch<Verification>(`/api/verifications/${encodeURIComponent(id)}`, { key: `request-${id}` })
const { data: queue, refresh: refreshQueue } = useQueue()
const done = useState<string | null>('decision', () => null)

if (error.value?.statusCode === 404) {
  throw createError({ statusCode: 404, statusMessage: 'Unknown request', fatal: true })
}

const told = useTemplateRef<HTMLElement>('told')
const approving = ref(false)
const rejecting = ref(false)
const taken = ref(false)
const seen = ref<Partial<Record<DocumentFile, boolean>>>({})
const name = computed(() => request.value ? fullName(request.value) : '')
const allSeen = computed(() => request.value?.files.every(file => seen.value[file]) ?? false)
const outcome = computed(() => request.value?.status === 'approved' ? 'approuvée' : 'refusée')
const next = computed(() => queue.value?.people.find(person => person.id !== id))
const summary = computed(() => {
  const current = request.value
  return current ? [accountLabel(current), documentLabel(current).toLowerCase(), `${attemptLabel(current.attempt)} demande`, `envoyée ${lowerFirst(sentLabel(current.sentAt, current.readAt))}`].join(', ') : ''
})

useSeoMeta({ title: () => `${name.value || 'Identité'} · DrymHome Admin` })

const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1)

if (import.meta.client) {
  watch(error, (failure) => {
    if (failure) {
      void checkAccount()
    }
  }, { immediate: true })
}

async function decide(body: { decision: 'approve' } | { decision: 'reject', reason: string }): Promise<void> {
  try {
    await asAccount($fetch(`/api/verifications/${id}/review`, { method: 'POST', body }))
  } catch (cause) {
    const code = errorCode(cause)
    if (code !== 'VERIFICATION_NOT_PENDING' && code !== 'DOCUMENT_ALREADY_USED') {
      throw cause
    }
    taken.value = code === 'DOCUMENT_ALREADY_USED'
    await Promise.all([refresh(), refreshQueue()])
    approving.value = false
    rejecting.value = false
    return
  }
  done.value = `L’identité ${ofPerson(name.value)} est ${body.decision === 'approve' ? 'approuvée' : 'refusée'}.`
  await navigateTo('/')
}
</script>

<template>
  <div>
    <NuxtLink to="/" class="link link--target"><i class="pi pi-arrow-left back" aria-hidden="true" />Identités à vérifier</NuxtLink>
    <h1>{{ name || 'Demande' }}</h1>
    <p v-if="request" class="meta summary">{{ summary }}</p>
  </div>
  <template v-if="request">
    <div v-if="request.status !== 'pending'" class="handled" role="status">
      <p ref="told" class="notice" tabindex="-1">Cette demande a déjà été {{ outcome }}{{ request.reviewer ? ` par ${request.reviewer}` : '' }}.</p>
      <BaseButton variant="primary" :to="next ? `/identites/${next.id}` : '/'">{{ next ? 'Voir la demande suivante' : 'Revenir à la liste' }}</BaseButton>
    </div>
    <p v-else-if="taken" ref="told" class="notice" role="alert" tabindex="-1">Ce numéro de document appartient déjà à un autre compte vérifié. Vous ne pouvez pas approuver cette demande.</p>
    <p v-if="request.status === 'pending' && request.isLastAttempt" class="notice"><span><b>{{ attemptLabel(request.attempt) }} demande sur {{ request.maxAttempts }}.</b> Si vous refusez, cette personne ne pourra plus envoyer de documents.</span></p>
    <div class="check">
      <div :class="['docs', { 'docs--single': !request.files.includes('verso') }]">
        <IdentityDocument v-for="file in request.files" :key="file" :seen="seen[file] ?? false" :request="request.id" :file="file" :title="fileLabel(request, file)" :person="name" @update:seen="seen[file] = $event" />
      </div>
      <div class="facts">
        <BaseCard as="section" class="fact">
          <h2>À comparer</h2>
          <ul>
            <li>Le document porte le nom {{ name }}.</li>
            <li>Le visage est le même sur la photo et le document.</li>
            <li>Le document est lisible et n’a pas expiré.</li>
          </ul>
        </BaseCard>
        <BaseCard v-if="request.agent" as="section" class="fact">
          <h2>Compte agent</h2>
          <dl>
            <div><dt>Agence</dt><dd>{{ request.agent.agencyName || 'Non indiquée' }}</dd></div>
            <div v-if="request.agent.zones.length > 0"><dt>{{ request.agent.zones.length > 1 ? 'Quartiers' : 'Quartier' }}</dt><dd>{{ request.agent.zones.join(', ') }}</dd></div>
            <div v-if="request.agent.proposals.length > 0"><dt>{{ request.agent.proposals.length > 1 ? 'Quartiers proposés' : 'Quartier proposé' }}</dt><dd>{{ request.agent.proposals.join(', ') }}</dd></div>
            <div v-if="request.agent.years !== null"><dt>Expérience</dt><dd>{{ request.agent.years }} {{ request.agent.years > 1 ? 'ans' : 'an' }}</dd></div>
            <div v-if="request.agent.phone"><dt>Téléphone</dt><dd>{{ request.agent.phone }}</dd></div>
          </dl>
        </BaseCard>
      </div>
    </div>
    <div v-if="request.status === 'pending'" class="decide">
      <p id="decide-help" class="meta">{{ allSeen || taken ? `Nous préviendrons ${request.firstName} de votre décision.` : 'Vous pourrez approuver quand vous aurez vu tous les documents.' }}</p>
      <BaseButton variant="refuse" @click="rejecting = true">Refuser</BaseButton>
      <BaseButton v-if="!taken" variant="primary" :disabled="!allSeen" aria-describedby="decide-help" @click="approving = true">Approuver</BaseButton>
    </div>
    <IdentityApprove v-model:visible="approving" :request="request" :decide="() => decide({ decision: 'approve' })" @after-hide="told?.focus()" />
    <IdentityReject v-model:visible="rejecting" :request="request" :decide="reason => decide({ decision: 'reject', reason })" @after-hide="told?.focus()" />
  </template>
  <BaseCard v-else as="section" class="fact">
    <p role="alert">Cette demande ne s’ouvre pas. Réessayez dans un instant.</p>
    <div><BaseButton @click="refresh()">Réessayer</BaseButton></div>
  </BaseCard>
</template>

<style scoped>
.back {
  margin-right: var(--space-2);
  font-size: 0.8em;
}
.summary {
  margin: var(--space-1) 0 0;
}
.handled {
  display: grid;
  justify-items: start;
  gap: var(--space-3);
}
.check {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 280px;
  align-items: start;
  gap: var(--space-4);
}
.check :deep(button),
.check :deep(a) {
  scroll-margin-bottom: 96px;
}
.docs {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr);
  gap: var(--space-3);
}
.docs :deep(.doc--photo) {
  grid-column: 2;
  grid-row: 1 / span 2;
}
.docs--single :deep(.doc--photo) {
  grid-row: 1;
}
.facts {
  display: grid;
  gap: var(--space-3);
}
.fact {
  display: grid;
  gap: var(--space-3);
  padding: var(--space-4);
}
.fact h2 {
  font-family: var(--font-ui);
  font-size: var(--text-base);
  font-weight: 600;
}
.fact p {
  margin: 0;
}
.fact ul {
  display: grid;
  gap: var(--space-2);
  margin: 0;
  padding-left: 18px;
  list-style: disc;
}
.fact dl {
  display: grid;
  gap: var(--space-3);
  margin: 0;
}
.fact dt {
  color: var(--color-muted);
  font-size: var(--text-xs);
}
.fact dd {
  margin: 2px 0 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.decide {
  position: sticky;
  z-index: 1;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-3);
  margin: auto calc(-1 * var(--space-5)) calc(-1 * var(--space-5));
  padding: var(--space-3) var(--space-5);
  border-top: 1px solid var(--color-hairline);
  background: var(--color-surface);
}
.decide p {
  flex: 1;
  margin: 0;
}
@media (max-width: 1023.98px) {
  .check {
    grid-template-columns: minmax(0, 1fr);
  }
  .decide {
    margin: auto calc(-1 * var(--space-4)) calc(-1 * var(--space-4));
    padding: var(--space-3) var(--space-4);
  }
}
@media (max-width: 639.98px) {
  .docs {
    grid-template-columns: minmax(0, 1fr);
  }
  .docs :deep(.doc--photo) {
    grid-column: 1;
    grid-row: auto;
  }
  .decide {
    flex-wrap: wrap;
  }
  .decide p {
    flex-basis: 100%;
    font-size: var(--text-xs);
  }
  .decide .btn {
    flex: 1;
  }
}
</style>
