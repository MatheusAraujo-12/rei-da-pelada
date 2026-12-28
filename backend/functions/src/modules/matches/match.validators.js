const { validateFirestoreMatchPayload } = require('./match.live-state');
const { isPlainObject, isSafeDocumentId } = require('../../utils/validators');

const validateMatchPayload = (payload) => Boolean(
    isPlainObject(payload)
    && isSafeDocumentId(payload.groupId)
);

const validateEditMatchPayload = (payload) => Boolean(
    validateMatchPayload(payload)
    && isSafeDocumentId(payload.matchId)
);

module.exports = {
    validateMatchPayload,
    validateEditMatchPayload,
    validateFirestoreMatchPayload,
};
