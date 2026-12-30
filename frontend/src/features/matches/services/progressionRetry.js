const keyFor = (groupId) => `rdp-pending-progression-${groupId}`;
const active = new Map();
const read = groupId => {
    try {const data=JSON.parse(localStorage.getItem(keyFor(groupId))||'[]');return Array.isArray(data)?data.filter(id=>typeof id==='string'):[];}
    catch {return [];}
};
const write = (groupId, ids) => {
    try {localStorage.setItem(keyFor(groupId),JSON.stringify(ids));return true;}catch{return false;}
};
export const rememberProgression = (groupId,matchId) => write(groupId,[...new Set([...read(groupId),matchId])]);
export const pendingProgressionIds = read;
export const retryProgression = async (groupId, matchId, apply) => {
    const key=JSON.stringify([groupId,matchId]);
    if(active.has(key))return active.get(key);
    const attempt=Promise.resolve().then(()=>apply({groupId,matchId})).then(result=>{
        if(!result?.ok)throw Error('Progression not confirmed');
        write(groupId,read(groupId).filter(id=>id!==matchId));
        return result;
    }).finally(()=>active.delete(key));
    active.set(key,attempt);return attempt;
};
