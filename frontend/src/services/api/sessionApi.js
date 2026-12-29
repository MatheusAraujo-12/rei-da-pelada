import {
    deleteSessions,
    getSessionMatches,
    saveSession,
    submitSessionFeedback,
    subscribeToSessionFeedback,
    subscribeToSessions,
    subscribeToRecentSessions,
    subscribeToOwnSessionFeedback,
    updateSession,
} from '../repositories/firebaseSessionRepository';

export { subscribeToSessions, subscribeToRecentSessions, subscribeToOwnSessionFeedback, subscribeToSessionFeedback, getSessionMatches, updateSession };

export const createSession = saveSession;
export const removeSessions = deleteSessions;
export const submitFeedback = submitSessionFeedback;
