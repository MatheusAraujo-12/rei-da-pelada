const { buildStubResponse } = require('../../services/domainStub.service');

const ensureAuthenticated = async ({ auth }) => buildStubResponse('auth', 'ensureAuthenticated', {
    uid: auth?.uid || null,
});

module.exports = {
    ensureAuthenticated,
};
