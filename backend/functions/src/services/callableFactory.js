const { HttpsError, onCall } = require('firebase-functions/v2/https');

const DEFAULT_ALLOWED_ORIGINS = [
    'https://reidapelada.netlify.app',
    'https://localhost', // Capacitor Android WebView
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:5173',
];
const MAX_PAYLOAD_BYTES = 512 * 1024;

const getAllowedOrigins = () => {
    const configuredOrigins = String(process.env.FUNCTIONS_ALLOWED_ORIGINS || '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

    return Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...configuredOrigins]));
};

const shouldEnforceAppCheck = () => process.env.FUNCTIONS_ENFORCE_APP_CHECK === 'true';

const getPayloadSize = (data) => Buffer.byteLength(JSON.stringify(data || {}), 'utf8');

const callableOptions = {
    region: 'us-central1',
    cors: getAllowedOrigins(),
    enforceAppCheck: shouldEnforceAppCheck(),
    timeoutSeconds: 60,
    memory: '256MiB',
    maxInstances: 20,
};

const createProtectedCallable = (name, handler, options = {}) => onCall({...callableOptions,...options}, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', `${name} requires an authenticated user.`);
    }

    if (getPayloadSize(request.data) > MAX_PAYLOAD_BYTES) {
        throw new HttpsError('invalid-argument', `${name} payload is too large.`);
    }

    return handler({
        auth: request.auth,
        data: request.data || {},
        request,
    });
});

module.exports = {
    createProtectedCallable,
};
