export default defineEventHandler(async event => changePromotion(event, '', 'POST', pickFields(await readBody(event), PROMOTION_FIELDS)))
