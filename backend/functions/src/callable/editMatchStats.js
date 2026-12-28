const { createProtectedCallable } = require('../services/callableFactory');
const matchService = require('../modules/matches/match.service');

const editMatchStats = createProtectedCallable('editMatchStats', async ({ data, auth }) => (
    matchService.editMatchStats({ data, auth })
));

module.exports = editMatchStats;
