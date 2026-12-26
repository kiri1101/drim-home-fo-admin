export default defineEventHandler(async event => changePromotion(event, `/${routeId(event)}/last-day`, 'PUT', pickFields(await readBody(event), ['last_day'])))
