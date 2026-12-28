const { admin, db } = require('../../utils/firebase');

const getGroupRef = (groupId) => db.collection('groups').doc(groupId);
const getGroupPlayerRef = (groupId, playerId) => db.collection('groups').doc(groupId).collection('players').doc(playerId);
const getGlobalPlayerRef = (playerId) => db.collection('players').doc(playerId);
const getSessionFeedbackRef = (groupId, sessionId, userId) => (
    getGroupRef(groupId).collection('sessions').doc(sessionId).collection('feedback').doc(userId)
);

const getGroup = async (groupId) => {
    const snapshot = await getGroupRef(groupId).get();
    return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null;
};

const getGroupPlayer = async ({ groupId, playerId }) => {
    const snapshot = await getGroupPlayerRef(groupId, playerId).get();
    return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null;
};

const getGlobalPlayer = async ({ playerId }) => {
    const snapshot = await getGlobalPlayerRef(playerId).get();
    return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null;
};

const getSessionFeedback = async ({ groupId, sessionId, userId }) => {
    const snapshot = await getSessionFeedbackRef(groupId, sessionId, userId).get();
    return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null;
};

const updateGroupPlayer = async ({ groupId, playerId, payload }) => {
    await getGroupPlayerRef(groupId, playerId).set(payload, { merge: true });
};

const updateGlobalPlayer = async ({ playerId, payload }) => {
    await getGlobalPlayerRef(playerId).set(payload, { merge: true });
};

const markSessionFeedbackPenaltiesApplied = async ({ groupId, sessionId, userId }) => {
    await getSessionFeedbackRef(groupId, sessionId, userId).set({
        penaltiesAppliedAt: admin.firestore.FieldValue.serverTimestamp(),
        penaltiesAppliedBy: userId,
    }, { merge: true });
};

module.exports = {
    getGroup,
    getGroupPlayer,
    getGlobalPlayer,
    getSessionFeedback,
    markSessionFeedbackPenaltiesApplied,
    updateGroupPlayer,
    updateGlobalPlayer,
};
