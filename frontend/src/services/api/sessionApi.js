import {
    deleteSessions,
    getSessionMatches,
    saveSession,
    submitSessionFeedback,
    subscribeToSessionFeedback,
    subscribeToSessions,
    updateSession,
} from '../repositories/firebaseSessionRepository';

export { subscribeToSessions, subscribeToSessionFeedback, getSessionMatches, updateSession };

export const createSession = saveSession;
export const removeSessions = deleteSessions;
export const submitFeedback = submitSessionFeedback;
