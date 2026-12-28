const { buildGroupPath } = require('../../repositories/firestore.repository');

const getSessionsPath = (groupId) => buildGroupPath(groupId, 'sessions');

module.exports = {
    getSessionsPath,
};
