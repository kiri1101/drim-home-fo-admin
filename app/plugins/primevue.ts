import { FRENCH } from '~/utils/primevue-french'
import PrimeVue, { defaultOptions } from 'primevue/config'

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(PrimeVue, { unstyled: true, locale: { ...defaultOptions.locale, ...FRENCH } })
})
