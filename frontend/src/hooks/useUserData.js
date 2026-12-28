import { useCallback, useEffect, useState } from 'react';
import { findResumableGroup } from '../features/matches/services/matchLocalStorage';
import * as groupApi from '../services/api/groupApi';
import * as playerApi from '../services/api/playerApi';

const empty = (uid, attempt) => ({uid, attempt, playerProfile:null, userGroups:[], activeGroupId:null, profileReady:false, groupsReady:false, profileError:null, groupsError:null});
const lastGroup = uid => `reiDaPelada:lastGroup:${uid}`;
function preferredGroup(groups, uid, current) {
    const has = id => groups.some(group => group.id === id);
    if (current && has(current)) return current;
    const resumed = findResumableGroup(groups, uid);
    if (resumed) return resumed;
    try { const previous = localStorage.getItem(lastGroup(uid)); if (has(previous)) return previous; } catch { /* storage unavailable */ }
    return groups[0]?.id || null;
}
export const useUserData = ({user}) => {
    const uid = user?.uid || null;
    const [attempt,setAttempt] = useState(0);
    const [data,setData] = useState(()=>empty(null,0));
    const sameScope = data.uid === uid && data.attempt === attempt;
    const current = sameScope ? data : empty(uid,attempt);
    // Invalidate the old snapshot on every committed account/retry transition,
    // even when the next account hasn't returned any documents yet.
    if (!sameScope) setData(current);
    const retry = useCallback(()=>setAttempt(value=>value+1),[]);
    useEffect(()=>{
        if (!uid) return;
        let active=true;
        const patch = updater => {
            if (!active) return;
            setData(previous => updater(previous.uid === uid && previous.attempt === attempt ? previous : empty(uid,attempt)));
        };
        const fail = (key,error) => {
            console.error('Falha ao carregar '+key+':',error);
            patch(previous=>({...previous,[key+'Error']:true}));
        };
        const unsubscribePlayer = playerApi.subscribeToPlayerProfile(uid,playerProfile=>{
            patch(previous=>({...previous,playerProfile,profileReady:true,profileError:null}));
        },error=>fail('profile',error));
        const unsubscribeGroups = groupApi.subscribeToUserGroups(uid,({groups})=>{
            patch(previous=>({...previous,userGroups:groups,activeGroupId:preferredGroup(groups,uid,previous.activeGroupId),groupsReady:true,groupsError:null}));
        },error=>fail('groups',error));
        const timeout = setTimeout(()=>patch(previous=>({...previous,
            profileError:previous.profileReady?previous.profileError:true,
            groupsError:previous.groupsReady?previous.groupsError:true,
        })),15000);
        return ()=>{active=false;clearTimeout(timeout);unsubscribePlayer();unsubscribeGroups();};
    },[uid,attempt]);
    const setField = useCallback((key,value)=>setData(previous=>{
        if (previous.uid!==uid || previous.attempt!==attempt) return previous;
        return {...previous,[key]:typeof value==='function'?value(previous[key]):value};
    }),[uid,attempt]);
    const setPlayerProfile=useCallback(value=>setField('playerProfile',value),[setField]);
    const setUserGroups=useCallback(value=>setField('userGroups',value),[setField]);
    const setActiveGroupId=useCallback(value=>setField('activeGroupId',value),[setField]);
    useEffect(()=>{
        if (!uid||!current.activeGroupId||!current.groupsReady) return;
        try {localStorage.setItem(lastGroup(uid),current.activeGroupId);} catch { /* storage unavailable */ }
    },[uid,current.activeGroupId,current.groupsReady]);
    return {
        playerProfile:current.playerProfile,setPlayerProfile,userGroups:current.userGroups,setUserGroups,
        activeGroupId:current.activeGroupId,setActiveGroupId,
        userDataReady:current.profileReady&&current.groupsReady,
        bootstrapError:(!current.profileReady&&current.profileError)||(!current.groupsReady&&current.groupsError),retry,
    };
};
