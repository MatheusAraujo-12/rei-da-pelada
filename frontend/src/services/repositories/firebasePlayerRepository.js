import {
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    onSnapshot,
    query,
    runTransaction,
    serverTimestamp,
    setDoc,
    updateDoc,
    where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';

import { db, storage } from '../firebase';

const normalizePlayerWithId = (playerId, payload) => ({ id: playerId, ...payload });

const uploadPlayerImage = async ({ path, imageFile }) => {
    if (!imageFile) return null;
    const storageRef = ref(storage, path);
    const snapshot = await uploadBytes(storageRef, imageFile, { contentType: imageFile.type || 'image/jpeg' });
    return getDownloadURL(snapshot.ref);
};

export const subscribeToPlayerProfile = (playerId, onChange, onError) => {
    if (!playerId) {
        onChange?.(null);
        return () => {};
    }

    return onSnapshot(doc(db, 'players', playerId), { includeMetadataChanges: true }, (snapshot) => {
        if (!snapshot.exists() && snapshot.metadata.fromCache) return;
        onChange?.(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null);
    }, onError);
};

export const subscribeToGlobalPlayerDocument = (playerId, onChange, onError) => {
    if (!playerId) {
        onChange?.(null);
        return () => {};
    }

    return onSnapshot(doc(db, 'players', playerId), (snapshot) => {
        onChange?.(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null);
    }, onError);
};

export const fetchGroupPlayer = async ({ groupId, playerId }) => {
    if (!groupId || !playerId) return null;
    const snapshot = await getDoc(doc(db, `groups/${groupId}/players`, playerId));
    return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
};

export const syncPlayerProfileToAdminGroups = async (playerId, payload) => {
    const [createdBySnap, adminSnap] = await Promise.all([
        getDocs(query(collection(db, 'groups'), where('createdBy', '==', playerId))),
        getDocs(query(collection(db, 'groups'), where('admins', 'array-contains', playerId))).catch(() => null),
    ]);

    const groupIds = new Set();
    createdBySnap?.forEach((groupDoc) => groupIds.add(groupDoc.id));
    adminSnap?.forEach((groupDoc) => groupIds.add(groupDoc.id));

    await Promise.all(Array.from(groupIds).map(async (groupId) => {
        const playersCollection = collection(db, `groups/${groupId}/players`);
        const directRef = doc(playersCollection, playerId);
        const directSnapshot = await getDoc(directRef);
        const updateTargets = [];

        if (directSnapshot.exists()) {
            updateTargets.push(directRef);
        } else {
            const [createdByCandidates, idCandidates] = await Promise.all([
                getDocs(query(playersCollection, where('createdBy', '==', playerId))).catch(() => null),
                getDocs(query(playersCollection, where('id', '==', playerId))).catch(() => null),
            ]);
            createdByCandidates?.forEach((candidate) => updateTargets.push(candidate.ref));
            idCandidates?.forEach((candidate) => updateTargets.push(candidate.ref));
        }

        if (updateTargets.length === 0) {
            updateTargets.push(directRef);
        }

        await Promise.all(updateTargets.map((targetRef) => setDoc(targetRef, payload, { merge: true })));
    }));
};

export const updateOwnPlayerProfile = async ({ userId, playerData, imageFile }) => {
    const nextPlayerData = { ...playerData };
    const uploadedPhotoUrl = await uploadPlayerImage({
        path: `user_uploads/${userId}/profile_pictures/${userId}`,
        imageFile,
    });

    if (uploadedPhotoUrl) {
        nextPlayerData.photoURL = uploadedPhotoUrl;
    }

    const { id, progression, adminOverall, peerOverall, ...dataToSave } = nextPlayerData;
    await updateDoc(doc(db, 'players', id), dataToSave);
    return normalizePlayerWithId(id, dataToSave);
};

export const createOwnPlayerProfile = async ({ userId, playerData, imageFile }) => {
    const nextPlayerData = { ...playerData };
    const uploadedPhotoUrl = await uploadPlayerImage({
        path: `user_uploads/${userId}/profile_pictures/${userId}`,
        imageFile,
    });

    if (uploadedPhotoUrl) {
        nextPlayerData.photoURL = uploadedPhotoUrl;
    }

    const baseProgression = (nextPlayerData.progression && typeof nextPlayerData.progression === 'object')
        ? nextPlayerData.progression
        : { matchesPlayed: 0 };

    const payload = {
        ...nextPlayerData,
        progression: baseProgression,
        createdAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'players', userId), payload);
    return normalizePlayerWithId(userId, nextPlayerData);
};

export const updateGroupPlayer = async ({ userId, groupId, playerData, imageFile }) => {
    const nextPlayerData = { ...playerData };
    const uploadedPhotoUrl = await uploadPlayerImage({
        path: `user_uploads/${userId}/group_players/${groupId}/${playerData.id}`,
        imageFile,
    });

    if (uploadedPhotoUrl) {
        nextPlayerData.photoURL = uploadedPhotoUrl;
    }

    const { id, ...dataToSave } = nextPlayerData;
    await updateDoc(doc(db, `groups/${groupId}/players`, id), dataToSave);
    return normalizePlayerWithId(id, dataToSave);
};

export const createGroupPlayer = async ({ userId, groupId, playerData, imageFile }) => {
    const playersCollection = collection(db, `groups/${groupId}/players`);
    const playerDocRef = doc(playersCollection);
    const uploadedPhotoUrl = await uploadPlayerImage({
        path: `user_uploads/${userId}/group_players/${groupId}/${playerDocRef.id}`,
        imageFile,
    });

    const baseProgression = (playerData.progression && typeof playerData.progression === 'object')
        ? playerData.progression
        : { matchesPlayed: 0 };

    const payload = {
        ...playerData,
        progression: baseProgression,
        photoURL: uploadedPhotoUrl || null,
        createdBy: userId,
        createdAt: serverTimestamp(),
    };

    await setDoc(playerDocRef, payload);
    return normalizePlayerWithId(playerDocRef.id, payload);
};

export const deleteGroupPlayer = async ({ groupId, playerId }) => {
    await deleteDoc(doc(db, `groups/${groupId}/players`, playerId));
};

export const savePeerReview = async ({ groupId, playerId, newSkills }) => {
    const playerRef = doc(db, `groups/${groupId}/players`, playerId);
    await runTransaction(db, async (transaction) => {
        const playerDoc = await transaction.get(playerRef);
        if (!playerDoc.exists()) {
            throw new Error('Documento não existe.');
        }

        const currentData = playerDoc.data();
        const currentPeerOverall = currentData.peerOverall || { ratingsCount: 0, skillsSum: {}, skillsRatingsCount: {} };
        const newRatingsCount = currentPeerOverall.ratingsCount + 1;
        const newSkillsSum = { ...currentPeerOverall.skillsSum };
        // Per-skill count: a review may not rate every skill (e.g. player switched
        // Goleiro <-> Linha), so each skill's average must divide by how many reviews
        // actually rated it, not by the total review count (`ratingsCount`).
        const newSkillsRatingsCount = { ...(currentPeerOverall.skillsRatingsCount || {}) };

        Object.keys(newSkills || {}).forEach((skill) => {
            newSkillsSum[skill] = (newSkillsSum[skill] || 0) + newSkills[skill];
            newSkillsRatingsCount[skill] = (newSkillsRatingsCount[skill] || 0) + 1;
        });

        const newAvgSkills = {};
        Object.keys(newSkillsSum).forEach((skill) => {
            const skillRatingsCount = newSkillsRatingsCount[skill] || 1;
            newAvgSkills[skill] = Math.round(newSkillsSum[skill] / skillRatingsCount);
        });

        transaction.update(playerRef, {
            peerOverall: {
                ratingsCount: newRatingsCount,
                skillsSum: newSkillsSum,
                skillsRatingsCount: newSkillsRatingsCount,
                avgSkills: newAvgSkills,
            },
        });
    });
};


