import {
    createGroup,
    fetchGroupsByIds,
    joinGroup,
    leaveGroup,
    removeGroupCrest,
    setGroupAdminStatus,
    subscribeToGroup,
    subscribeToGroupPlayers,
    subscribeToUserGroups,
    updateGroupCrest,
} from '../repositories/firebaseGroupRepository';

export {
    fetchGroupsByIds,
    subscribeToUserGroups,
    subscribeToGroup,
    subscribeToGroupPlayers,
};

export const createNewGroup = createGroup;
export const joinExistingGroup = joinGroup;
export const uploadGroupCrest = updateGroupCrest;
export const deleteGroupCrest = removeGroupCrest;
export const updateGroupAdminStatus = setGroupAdminStatus;
export const leaveCurrentGroup = leaveGroup;
