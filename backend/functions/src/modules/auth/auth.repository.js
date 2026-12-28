const { buildGroupPath } = require('../../repositories/firestore.repository');

const getAuthAuditPath = (groupId) => buildGroupPath(groupId, 'authAudit');

module.exports = {
    getAuthAuditPath,
};
