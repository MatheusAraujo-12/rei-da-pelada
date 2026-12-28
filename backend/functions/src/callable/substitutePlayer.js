const { createProtectedCallable } = require('../services/callableFactory');
const matchService = require('../modules/matches/match.service');

const substitutePlayer = createProtectedCallable('substitutePlayer', async ({ data, auth }) => (
    matchService.substitutePlayer({ data, auth })
));

module.exports = substitutePlayer;
