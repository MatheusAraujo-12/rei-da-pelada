import { useEffect, useLayoutEffect, useState } from 'react';
import { hasResumableSession } from '../features/matches/services/matchLocalStorage';
import { APP_VIEWS } from '../app/views';
import { useAuthState } from './useAuthState';
import { useGroupData } from './useGroupData';
import { useGroupMatches } from './useGroupMatches';
import { useGroupSessions } from './useGroupSessions';
import { useModalState } from './useModalState';
import { useUserData } from './useUserData';

export const useAppBootstrap = () => {
    const [selectedView, setCurrentView] = useState(null);
    const [previousView, setPreviousView] = useState(APP_VIEWS.DASHBOARD);
    const { user, setUser, authReady } = useAuthState({setCurrentView});
    const {playerProfile,setPlayerProfile,userGroups,setUserGroups,activeGroupId,setActiveGroupId,userDataReady,bootstrapError,retry}=useUserData({user});
    const isLoading=!authReady || Boolean(user && !userDataReady && !bootstrapError);
    const group=userGroups.find(item=>item.id===activeGroupId);
    const initialAdmin=Boolean(group && user && (group.createdBy===user.uid || (group.members?.includes(user.uid) && group.admins?.includes(user.uid))));
    const initialView=activeGroupId ? (initialAdmin && hasResumableSession(activeGroupId) ? APP_VIEWS.MATCH : APP_VIEWS.AGENDA) : APP_VIEWS.DASHBOARD;
    const currentView=selectedView || initialView;
    // Commit the initial route without a visible intermediate view. Explicit
    // navigation wins from then on; auth refresh of the same uid can't reset it.
    useLayoutEffect(()=>{
        if (user && userDataReady && playerProfile && activeGroupId && !selectedView) setCurrentView(initialView);
    },[user,userDataReady,playerProfile,activeGroupId,selectedView,initialView]);
    const groupData=useGroupData({user,activeGroupId});
    const {players,setPlayers,setIsAdminOfActiveGroup}=groupData;
    const isAdminOfActiveGroup=groupData.groupReady === false ? initialAdmin : groupData.isAdminOfActiveGroup;
    const {matches,setMatches}=useGroupMatches({user,activeGroupId,currentView});
    const {savedSessions,setSavedSessions}=useGroupSessions({user,activeGroupId,currentView});
    const {state:modalState,setters:modalSetters,resetModals}=useModalState();
    useEffect(()=>{resetModals();},[activeGroupId,user?.uid,resetModals]);
    return {
        state:{user,isLoading,bootstrapError,currentView,previousView,playerProfile,userGroups,activeGroupId,activeGroup:groupData.activeGroup,isAdminOfActiveGroup,players,matches,savedSessions,...modalState},
        setters:{setUser,retryBootstrap:retry,setCurrentView,setPreviousView,setPlayerProfile,setUserGroups,setActiveGroupId,setIsAdminOfActiveGroup,setPlayers,setMatches,setSavedSessions,...modalSetters},
    };
};

