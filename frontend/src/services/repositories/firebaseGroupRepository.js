import {
    addDoc,
    arrayRemove,
    arrayUnion,
    collection,
    doc,
    getDoc,
    onSnapshot,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';

import { db, storage } from '../firebase';

const groupCollection = collection(db, 'groups');
// Group progression starts at zero; never copy earned stats or administrative
// ratings from a different group/global player record into a new membership.
export const createMembershipProfile = (profile = {}) => ({
    ...Object.fromEntries(['name','age','position','detailedPosition','preferredFoot','preferredSide','selfOverall','photoURL'].filter(key=>profile[key]!==undefined).map(key=>[key,profile[key]])),
    progression:{matchesPlayed:0},
});

export const fetchGroupsByIds = async (groupIds = []) => {
    const uniqueIds = Array.from(new Set((groupIds || []).filter(Boolean)));
    if (uniqueIds.length === 0) return [];

    const snapshots = await Promise.all(uniqueIds.map((groupId) => getDoc(doc(db, 'groups', groupId))));
    return snapshots
        .filter((snapshot) => snapshot.exists())
        .map((snapshot) => ({ id: snapshot.id, ...snapshot.data() }));
};

export const subscribeToUserGroups = (userId, onChange, onError) => {
    if (!userId) {
        onChange?.({ groupIds: [], groups: [] });
        return () => {};
    }

    let active = true;
    let revision = 0;
    const unsubscribe = onSnapshot(doc(db, 'users', userId), { includeMetadataChanges: true }, async (userDocSnap) => {
        const ticket = ++revision;
        try {
            const groupIds = userDocSnap.exists() ? userDocSnap.data().groupIds || [] : [];
            if (!groupIds.length && userDocSnap.metadata.fromCache) return;
            const groups = await fetchGroupsByIds(groupIds);
            if (active && ticket === revision) onChange?.({ groupIds, groups });
        } catch (error) {
            if (active && ticket === revision) onError?.(error);
        }
    }, error => { if (active) onError?.(error); });
    return () => { active = false; unsubscribe(); };
};

export const subscribeToGroup = (groupId, onChange, onError) => {
    if (!groupId) {
        onChange?.(null);
        return () => {};
    }

    return onSnapshot(doc(db, 'groups', groupId), (snapshot) => {
        onChange?.(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null);
    }, onError);
};

export const subscribeToGroupPlayers = (groupId, onChange, onError) => {
    if (!groupId) {
        onChange?.([]);
        return () => {};
    }

    return onSnapshot(query(collection(db, `groups/${groupId}/players`)), (snapshot) => {
        onChange?.(snapshot.docs.map((playerDoc) => ({ id: playerDoc.id, ...playerDoc.data() })));
    }, onError);
};

export const createGroup = async ({ user, playerProfile, groupName }) => {
    const groupDoc = await addDoc(groupCollection, {
        name: groupName,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        members: [user.uid],
        crestURL: null,
        crestUpdatedAt: null,
    });

    const userDocRef = doc(db, 'users', user.uid);
    await setDoc(userDocRef, { groupIds: arrayUnion(groupDoc.id) }, { merge: true });
    await setDoc(doc(db, `groups/${groupDoc.id}/players`, user.uid), createMembershipProfile(playerProfile));

    const updatedUserDoc = await getDoc(userDocRef);
    return {
        groupId: groupDoc.id,
        groupIds: updatedUserDoc.exists() ? updatedUserDoc.data().groupIds || [groupDoc.id] : [groupDoc.id],
    };
};

export const joinGroup = async ({ user, playerProfile, groupId }) => {
    const groupDocRef = doc(db, 'groups', groupId);
    const groupSnapshot = await getDoc(groupDocRef);

    if (!groupSnapshot.exists()) {
        return { groupExists: false, groupIds: [] };
    }

    const groupData=groupSnapshot.data();
    if (!(groupData.members||[]).includes(user.uid)) {
        if(groupData.requireApproval===true){
            const requestRef=doc(groupDocRef,'joinRequests',user.uid),request=await getDoc(requestRef);
            if(!request.exists()){
                await setDoc(requestRef,{name:String(playerProfile.name||'Jogador').slice(0,100),status:'pending',createdAt:serverTimestamp()});
                return {groupExists:true,approvalPending:true};
            }
            if(request.data().status!=='approved')return {groupExists:true,approvalPending:request.data().status==='pending',approvalRejected:request.data().status==='rejected'};
        }
        await updateDoc(groupDocRef, {members:arrayUnion(user.uid)});
    }

    const userDocRef = doc(db, 'users', user.uid);
    await setDoc(userDocRef, {
        groupIds: arrayUnion(groupId),
    }, { merge: true });

    // Rejoining must not overwrite a previous group's statistics or admin ratings.
    const existingPlayerRef=doc(db, `groups/${groupId}/players`, user.uid);
    if (!(await getDoc(existingPlayerRef)).exists()) await setDoc(existingPlayerRef, createMembershipProfile(playerProfile));

    const updatedUserDoc = await getDoc(userDocRef);
    return {
        groupExists: true,
        groupIds: updatedUserDoc.exists() ? updatedUserDoc.data().groupIds || [groupId] : [groupId],
    };
};

export const updateGroupCrest = async ({ userId, groupId, file }) => {
    const storageRef = ref(storage, `user_uploads/${userId}/group_crests/${groupId}`);
    const snapshot = await uploadBytes(storageRef, file, { contentType: file.type || 'image/jpeg' });
    const crestURL = await getDownloadURL(snapshot.ref);

    await updateDoc(doc(db, 'groups', groupId), {
        crestURL,
        crestUpdatedAt: serverTimestamp(),
    });

    return crestURL;
};

export const removeGroupCrest = async ({ groupId }) => {
    await updateDoc(doc(db, 'groups', groupId), {
        crestURL: null,
        crestUpdatedAt: serverTimestamp(),
    });
};

export const setGroupAdminStatus = async ({ actingUserId, groupId, targetUserId, makeAdmin }) => {
    const groupDocRef = doc(db, 'groups', groupId);
    const snapshot = await getDoc(groupDocRef);
    if (!snapshot.exists()) return { updated: false, notFound: true };

    const groupData = snapshot.data();
    if (groupData.createdBy !== actingUserId) {
        return { updated: false, unauthorized: true };
    }

    await updateDoc(groupDocRef, makeAdmin
        ? { admins: arrayUnion(targetUserId) }
        : { admins: arrayRemove(targetUserId) });

    return { updated: true };
};

export const leaveGroup = async ({ userId, groupId }) => {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', userId), { groupIds: arrayRemove(groupId) });
    batch.update(doc(db, 'groups', groupId), { members: arrayRemove(userId) });
    await batch.commit();
};

