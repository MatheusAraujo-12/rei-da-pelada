const { buildStubResponse } = require('../../services/domainStub.service');

const upsertPlayerProjection = async ({ data, auth }) => buildStubResponse('players', 'upsertPlayerProjection', {
    groupId: data?.groupId || null,
    uid: auth?.uid || null,
});

module.exports = {
    upsertPlayerProjection,
};
