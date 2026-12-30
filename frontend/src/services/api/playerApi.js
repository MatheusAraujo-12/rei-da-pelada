import {
    createGroupPlayer,
    createOwnPlayerProfile,
    deleteGroupPlayer,
    fetchGroupPlayer,
    subscribeToGlobalPlayerDocument,
    subscribeToPlayerProfile,
    syncPlayerProfileToAdminGroups,
    updateGroupPlayer,
    updateOwnPlayerProfile,
} from '../repositories/firebasePlayerRepository';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';

export { subscribeToPlayerProfile, subscribeToGlobalPlayerDocument, syncPlayerProfileToAdminGroups };
export const getGroupPlayer = fetchGroupPlayer;
export const createQuickGroupPlayer = async ({ userId, groupId, playerData }) => createGroupPlayer({
    userId,
    groupId,
    playerData,
    imageFile: null,
});

export const savePlayer = async ({
    playerData,
    imageFile,
    userId,
    activeGroupId,
    isAdminOfActiveGroup,
    hasPlayerProfile,
}) => {
    if (!playerData || !userId) return null;

    if (playerData.id) {
        if (playerData.id === userId) {
            const player = await updateOwnPlayerProfile({ userId, playerData, imageFile });
            return { scope: 'global', mode: 'update', player };
        }

        if (!activeGroupId || !isAdminOfActiveGroup) return null;
        const player = await updateGroupPlayer({ userId, groupId: activeGroupId, playerData, imageFile });
        return { scope: 'group', mode: 'update', player };
    }

    if (hasPlayerProfile && isAdminOfActiveGroup && activeGroupId) {
        const player = await createGroupPlayer({ userId, groupId: activeGroupId, playerData, imageFile });
        return { scope: 'group', mode: 'create', player };
    }

    if (!hasPlayerProfile) {
        const player = await createOwnPlayerProfile({ userId, playerData, imageFile });
        return { scope: 'global', mode: 'create', player };
    }

    return null;
};

export const removeGroupPlayer = deleteGroupPlayer;
export const submitPeerReview = async payload => (await httpsCallable(functions,'submitPeerReview')(payload)).data;
