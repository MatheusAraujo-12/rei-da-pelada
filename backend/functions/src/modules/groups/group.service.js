const { buildStubResponse } = require('../../services/domainStub.service');

const syncGroupMembership = async ({ data, auth }) => buildStubResponse('groups', 'syncGroupMembership', {
    groupId: data?.groupId || null,
    uid: auth?.uid || null,
});

module.exports = {
    syncGroupMembership,
};
