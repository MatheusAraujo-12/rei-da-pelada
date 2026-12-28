const DOCUMENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

const isPlainObject = (value) => (
    Boolean(value)
    && typeof value === 'object'
    && !Array.isArray(value)
);

const isSafeDocumentId = (value) => (
    typeof value === 'string'
    && DOCUMENT_ID_PATTERN.test(value)
);

module.exports = {
    isPlainObject,
    isSafeDocumentId,
};
