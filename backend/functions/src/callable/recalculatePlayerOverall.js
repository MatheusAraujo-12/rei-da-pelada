const { createProtectedCallable } = require('../services/callableFactory');
const statsService = require('../modules/stats/stats.service');

const recalculatePlayerOverall = createProtectedCallable('recalculatePlayerOverall', async ({ data, auth }) => (
    statsService.recalculatePlayerOverall({ data, auth })
));

module.exports = recalculatePlayerOverall;
