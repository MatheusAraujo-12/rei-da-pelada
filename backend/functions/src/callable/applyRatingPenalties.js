const { createProtectedCallable } = require('../services/callableFactory');
const statsService = require('../modules/stats/stats.service');

const applyRatingPenalties = createProtectedCallable('applyRatingPenalties', async ({ data, auth }) => (
    statsService.applyRatingPenalties({ data, auth })
));

module.exports = applyRatingPenalties;
