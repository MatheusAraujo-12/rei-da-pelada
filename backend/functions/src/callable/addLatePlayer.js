const { createProtectedCallable } = require('../services/callableFactory');
const matchService = require('../modules/matches/match.service');

const addLatePlayer = createProtectedCallable('addLatePlayer', async ({ data, auth }) => (
    matchService.addLatePlayer({ data, auth })
));

module.exports = addLatePlayer;
