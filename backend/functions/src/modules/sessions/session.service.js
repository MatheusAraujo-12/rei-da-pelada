const { buildStubResponse } = require('../../services/domainStub.service');

const archiveSession = async ({ data, auth }) => buildStubResponse('sessions', 'archiveSession', {
    groupId: data?.groupId || null,
    uid: auth?.uid || null,
});

module.exports = {
    archiveSession,
};
