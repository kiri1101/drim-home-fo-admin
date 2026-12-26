export default defineEventHandler(async event => changePromotion(event, `/${routeId(event)}`, 'PUT', pickFields(await readBody(event), PROMOTION_FIELDS)))
