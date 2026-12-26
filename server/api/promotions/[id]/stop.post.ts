export default defineEventHandler(event => changePromotion(event, `/${routeId(event)}/stop`, 'POST'))
