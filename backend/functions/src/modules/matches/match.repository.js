const { HttpsError } = require('firebase-functions/v2/https');
const { admin, db } = require('../../utils/firebase');
const {
    denormalizeLiveMatchFromFirestore,
    normalizeLiveMatchForFirestore,
    validateFirestoreMatchPayload,
} = require('./match.live-state');

const getGroupRef = (groupId) => db.collection('groups').doc(groupId);
const getMatchesCollectionRef = (groupId) => getGroupRef(groupId).collection('matches');
const getMatchRef = (groupId, matchId) => getMatchesCollectionRef(groupId).doc(matchId);
const getLiveMatchesCollectionRef = (groupId) => getGroupRef(groupId).collection('liveMatches');
const getLiveMatchRef = (groupId, matchId) => getLiveMatchesCollectionRef(groupId).doc(matchId);
const getGroupPlayersCollectionRef = (groupId) => getGroupRef(groupId).collection('players');
const getGroupPlayerRef = (groupId, playerId) => getGroupPlayersCollectionRef(groupId).doc(playerId);

const getGroup = async (groupId) => {
    const snapshot = await getGroupRef(groupId).get();
    return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null;
};

const getMatch = async (groupId, matchId) => {
    const snapshot = await getMatchRef(groupId, matchId).get();
    return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null;
};

// Read-modify-write of the liveMatch document inside a Firestore transaction, so two
// near-simultaneous calls (two admins, a double click, a retry) can never silently
// overwrite each other's changes to `allTeams` (the root cause of teams "disappearing").
// `updater` receives the CURRENT committed live match (denormalized) or null if it has
// never been persisted yet, and must return the next live state to write.
const runLiveMatchTransaction = async ({ groupId, matchId, expectedRevision, updater }) => {
    const ref = getLiveMatchRef(groupId, matchId);

    return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        const finished = await transaction.get(getMatchRef(groupId, matchId));
        if (finished.exists) throw new HttpsError("failed-precondition", "Match already finished.");
        const currentLiveMatch = snapshot.exists
            ? denormalizeLiveMatchFromFirestore({ id: snapshot.id, ...snapshot.data() })
            : null;

        if ((snapshot.exists ? (snapshot.data().revision ?? 0) : null)!==expectedRevision) throw new HttpsError('failed-precondition','Live match changed. Synchronize and try again.');
        const { nextLiveState, result } = await updater(currentLiveMatch);

        const normalizedPayload = normalizeLiveMatchForFirestore({
            ...nextLiveState,
            snapshotUpdatedAt: Date.now(),
            revision: (currentLiveMatch?.revision ?? 0)+1,
            groupId,
            matchId,
        });
        const validation = validateFirestoreMatchPayload(normalizedPayload);
        if (!validation.isValid) {
            throw new Error(`Invalid live match payload: ${JSON.stringify(validation)}`);
        }

        transaction.set(ref, {
            ...normalizedPayload,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        return { ...result, liveMatch: normalizedPayload };
    });
};

// Atomically create the final match record and remove the liveMatch doc, so a crash
// between the two steps can never leave a match both "finished" and still "live".
// Uses matchId (the client-generated live match id) as the final match's doc id too,
// so a retried/duplicate finishMatch call for the same match is idempotent instead of
// creating a second match record.
const finishMatchAtomic = async ({ groupId, matchId, payload, expectedLiveRevision }) => {
    const finalMatchRef = getMatchesCollectionRef(groupId).doc(matchId);
    const liveMatchRef = getLiveMatchRef(groupId, matchId);

    return db.runTransaction(async (transaction) => {
        const [existing,live] = await Promise.all([transaction.get(finalMatchRef),transaction.get(liveMatchRef)]);
        if (existing.exists) return { ...existing.data(), id: matchId };
        if(!live.exists || (live.data().revision ?? 0)!==expectedLiveRevision) throw new HttpsError('failed-precondition','Live match changed. Synchronize before finishing.');
        transaction.set(finalMatchRef, {
            ...payload,
            revision: 0,
            date: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });
        transaction.delete(liveMatchRef);

        return { id: finalMatchRef.id, ...payload };
    });
};

const updateMatch = async ({ groupId, matchId, payload }) => {
    await getMatchRef(groupId, matchId).update({
        ...payload,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { id: matchId, ...payload };
};

const getGroupPlayer = async ({ groupId, playerId }) => {
    const snapshot = await getGroupPlayerRef(groupId, playerId).get();
    return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null;
};

const createGroupPlayer = async ({ groupId, userId, playerData }) => {
    const playerRef = getGroupPlayersCollectionRef(groupId).doc();
    const payload = {
        ...playerData,
        createdBy: userId,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        progression: playerData.progression || { matchesPlayed: 0 },
    };

    await playerRef.set(payload, { merge: true });
    return { id: playerRef.id, ...payload };
};

module.exports = {
    getGroup,
    getGroupPlayer,
    getMatch,
    runLiveMatchTransaction,
    finishMatchAtomic,
    updateMatch,
    createGroupPlayer,
};
