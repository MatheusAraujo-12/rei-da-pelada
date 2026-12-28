const validateSessionPayload = (payload) => Boolean(payload && typeof payload === 'object');

module.exports = {
    validateSessionPayload,
};
