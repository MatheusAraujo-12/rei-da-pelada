const buildStubResponse = (domain, action, extra = {}) => ({
    ok: true,
    status: 'stub',
    domain,
    action,
    message: `The ${domain}.${action} backend flow is scaffolded but not implemented yet.`,
    nextStep: 'Move critical business rules from the frontend into this callable/service.',
    ...extra,
});

module.exports = {
    buildStubResponse,
};
