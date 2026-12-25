export default defineNuxtRouteMiddleware((to) => {
  const instead = pageInstead(to.path, useAccount().account.value?.step ?? null)
  if (instead !== null) {
    return navigateTo(instead)
  }
})
