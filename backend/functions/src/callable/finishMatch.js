const { createProtectedCallable } = require('../services/callableFactory');
const matchService = require('../modules/matches/match.service');

const finishMatch = createProtectedCallable('finishMatch', async ({ data, auth }) => (
    matchService.finishMatch({ data, auth })
));

module.exports = finishMatch;
