const { createProtectedCallable } = require('../services/callableFactory');
const matchService = require('../modules/matches/match.service');

const swapPlayersBetweenTeams = createProtectedCallable('swapPlayersBetweenTeams', async ({ data, auth }) => (
    matchService.swapPlayersBetweenTeams({ data, auth })
));

module.exports = swapPlayersBetweenTeams;
