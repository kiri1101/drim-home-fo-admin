<script setup lang="ts">
import Checkbox from 'primevue/checkbox'
import type { DocumentFile } from '#shared/types/verification'

const props = defineProps<{ request: string, file: DocumentFile, title: string, person: string }>()
const seen = defineModel<boolean>('seen', { required: true })

const { refresh: checkAccount } = useAccount()
const address = ref<string | null>(null)
const isPdf = ref(false)
const failed = ref(false)
const enlarged = ref(false)
const framed = ref(true)
const description = computed(() => `${props.title} : ${props.person}`)
const readId = useId()
let left = false

const CHECK = { root: { class: 'doc__check' }, box: { class: 'visually-hidden' } }

function forget(): void {
  if (address.value !== null) {
    URL.revokeObjectURL(address.value)
    address.value = null
  }
}

async function load(): Promise<void> {
  failed.value = false
  seen.value = false
  forget()
  try {
    const document = await $fetch<Blob>(`/api/verifications/${props.request}/${props.file}`, { responseType: 'blob' })
    if (!left) {
      isPdf.value = document.type === 'application/pdf'
      address.value = URL.createObjectURL(document)
    }
  } catch {
    failed.value = true
    await checkAccount()
  }
}

function unreadable(): void {
  failed.value = true
  forget()
}

onMounted(() => {
  framed.value = navigator.pdfViewerEnabled
  void load()
})
onBeforeUnmount(() => {
  left = true
  forget()
})
</script>

<template>
  <figure :class="['doc', `doc--${file}`]">
    <figcaption>
      <span>{{ title }}</span>
      <button v-if="address && (framed || !isPdf)" type="button" class="link link--target" :aria-label="`Agrandir : ${title}`" @click="enlarged = true">Agrandir</button>
    </figcaption>
    <div v-if="failed" class="doc__failed" role="alert">
      <b>Ce document ne s’ouvre pas</b>
      <BaseButton :aria-label="`Réessayer : ${title}`" @click="load">Réessayer</BaseButton>
    </div>
    <div v-else-if="address === null" class="doc__frame" role="status"><span class="meta">Chargement…</span></div>
    <div v-else-if="isPdf && !framed" class="doc__frame">
      <a class="link link--target" :href="address" target="_blank">Ouvrir le document</a>
    </div>
    <iframe v-else-if="isPdf" class="doc__frame" :src="`${address}#toolbar=0&view=Fit`" :title="description" />
    <img v-else class="doc__frame" :src="address" :alt="description" @load="seen = true" @error="unreadable">
    <label v-if="address && isPdf" :for="readId" class="doc__read"><Checkbox v-model="seen" binary :input-id="readId" :pt="CHECK" />J’ai pu lire ce document</label>
    <BaseDialog v-if="address" v-model:visible="enlarged" wide :title="`${title}, ${person}`">
      <iframe v-if="isPdf" class="doc__large doc__large--pdf" :src="address" :title="description" />
      <img v-else class="doc__large" :src="address" :alt="description">
    </BaseDialog>
  </figure>
</template>

<style scoped>
.doc {
  display: grid;
  align-content: start;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-1);
  margin: 0;
}
.doc figcaption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: var(--tap-control);
  font-weight: 600;
}
.doc__frame {
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 1.586;
  border: 1px solid var(--color-hairline);
  border-radius: var(--radius-input);
  background: var(--color-surface);
  object-fit: contain;
}
.doc--photo {
  grid-template-rows: auto minmax(0, 1fr) auto;
  align-content: stretch;
}
.doc--photo .doc__frame {
  height: 100%;
  aspect-ratio: auto;
  min-height: 280px;
}
.doc__failed {
  display: grid;
  place-items: center;
  align-content: center;
  gap: var(--space-2);
  aspect-ratio: 1.9;
  padding: var(--space-4);
  border: 1px dashed var(--color-border-control);
  border-radius: var(--radius-input);
  text-align: center;
}
.doc__read {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--tap-control);
  cursor: pointer;
}
.doc__check :deep(input) {
  display: block;
  width: 20px;
  height: 20px;
  margin: 0;
  accent-color: var(--color-action);
}
.doc__large {
  display: block;
  max-width: 100%;
  margin: 0 auto;
}
.doc__large--pdf {
  width: 100%;
  height: 75vh;
  border: 0;
}
@media (max-width: 639.98px) {
  .doc--photo .doc__frame {
    height: auto;
    aspect-ratio: 0.93;
  }
}
</style>
