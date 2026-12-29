import {players} from './designPreviewFixtures';

// These repositories exist only in the preview build. No Firebase writes.
const live=new Map(),listeners=new Map();
const key=({groupId,matchId})=>groupId+':'+matchId;
const copy=value=>value==null?null:JSON.parse(JSON.stringify(value));
export const subscribeToLiveMatch=({groupId,matchId,onChange})=>{
    const id=key({groupId,matchId}),set=listeners.get(id)||new Set();
    listeners.set(id,set);set.add(onChange);
    queueMicrotask(()=>{if(set.has(onChange))onChange(copy(live.get(id)));});
    return ()=>{set.delete(onChange);if(!set.size)listeners.delete(id);};
};
export const syncLiveMatch=async request=>{
    const id=key(request),state=copy(request.liveMatchState);
    live.set(id,state);
    queueMicrotask(()=>listeners.get(id)?.forEach(cb=>cb(copy(state))));
    return copy(state);
};
export const removeLiveMatch=async request=>{live.delete(key(request));};
// The real matchCommands service computes and persists its local fallback.
export const substitutePlayer=async()=>null;
export const swapPlayersBetweenTeams=async()=>null;
export const addLatePlayer=async()=>null;
const added=new Map();
export const getGroupPlayer=async({groupId,playerId})=>added.get(groupId+':'+playerId)||players.find(p=>p.id===playerId)||null;
export const createQuickGroupPlayer=async({groupId,playerData})=>{
    const player={...playerData,id:'demo-late-'+Date.now()+'-'+Math.random().toString(36).slice(2,7)};
    added.set(groupId+':'+player.id,player);return player;
};
