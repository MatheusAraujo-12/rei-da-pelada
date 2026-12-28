const { isPlainObject, isSafeDocumentId } = require('../../utils/validators');

const validateStatsPayload = (payload) => Boolean(
    isPlainObject(payload)
    && isSafeDocumentId(payload.groupId)
    && isSafeDocumentId(payload.playerId)
);

const validateMatchProgressionPayload = (payload) => Boolean(
    isPlainObject(payload)
    && isSafeDocumentId(payload.groupId)
    && payload.matchData
    && typeof payload.matchData === 'object'
);

const validateRatingPenaltiesPayload = (payload) => Boolean(
    isPlainObject(payload)
    && isSafeDocumentId(payload.groupId)
    && isSafeDocumentId(payload.sessionId)
);

module.exports = {
    validateMatchProgressionPayload,
    validateRatingPenaltiesPayload,
    validateStatsPayload,
};
