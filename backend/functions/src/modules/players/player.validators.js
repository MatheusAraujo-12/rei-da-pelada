const validatePlayerPayload = (payload) => Boolean(payload && typeof payload === 'object');

module.exports = {
    validatePlayerPayload,
};
