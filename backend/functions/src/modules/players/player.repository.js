const { buildGroupPath } = require('../../repositories/firestore.repository');

const getGroupPlayersPath = (groupId) => buildGroupPath(groupId, 'players');

module.exports = {
    getGroupPlayersPath,
};
