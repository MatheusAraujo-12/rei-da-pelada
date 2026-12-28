const { createProtectedCallable } = require('../services/callableFactory');
const statsService = require('../modules/stats/stats.service');

const applyMatchProgression = createProtectedCallable('applyMatchProgression', async ({ data, auth }) => (
    statsService.applyMatchProgression({ data, auth })
));

module.exports = applyMatchProgression;
