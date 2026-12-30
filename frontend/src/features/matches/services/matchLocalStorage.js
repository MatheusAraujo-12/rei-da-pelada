const safeParse = (value) => {
    if (!value) return null;
    try {
        return JSON.parse(value);
    } catch (error) {
        console.error('Falha ao ler estado salvo da partida:', error);
        return null;
    }
};

const getStored=key=>{try{return safeParse(localStorage.getItem(key));}catch(error){console.error('Armazenamento local indisponível:',error);return null;}};
const setStored=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true;}catch(error){console.error('Não foi possível salvar o rascunho local:',error);return false;}};
const removeStored=key=>{try{localStorage.removeItem(key);}catch(error){console.error('Falha ao limpar rascunho:',error);}};
export const getMatchConfigKey = (groupId) => `reiDaPeladaConfig-${groupId}`;

export const getMatchSessionKey = (groupId) => `sessionState-${groupId}`;

export const getLiveMatchStateKey = (groupId) => `liveMatchState-${groupId || 'default'}`;

export const loadMatchFlowState = (groupId) => ({
    config: getStored(getMatchConfigKey(groupId)),
    session: getStored(getMatchSessionKey(groupId)),
});

export const saveMatchFlowConfig = (groupId, config) => {
    return setStored(getMatchConfigKey(groupId), config);
};

export const saveMatchFlowSession = (groupId, session) => {
    return setStored(getMatchSessionKey(groupId), session);
};

export const clearMatchFlowSession = groupId => removeStored(getMatchSessionKey(groupId));
export const clearMatchFlowStorage = (groupId) => {
    removeStored(getMatchSessionKey(groupId));
    removeStored(getMatchConfigKey(groupId));
};

export const loadLiveMatchState = (groupId) => getStored(getLiveMatchStateKey(groupId));

export const saveLiveMatchState = (groupId, state) => {
    return setStored(getLiveMatchStateKey(groupId), state);
};

export const archiveLiveMatchConflict = (groupId, matchId, state) => setStored(`liveMatchConflict-${groupId}-${matchId}-${Date.now()}`, state);
export const clearLiveMatchState = (groupId) => {
    removeStored(getLiveMatchStateKey(groupId));
};

export const hasResumableSession = groupId => {
    const session = loadMatchFlowState(groupId).session;
    return Boolean(session && ['manual_setup','pre_game','in_game','post_game'].includes(session.step)
        && Array.isArray(session.allTeams) && session.allTeams.length >= 2);
};
export const findResumableGroup = (groups, userId) => (groups || []).find(group =>
    (group.createdBy === userId || group.admins?.includes(userId)) && hasResumableSession(group.id)
)?.id || null;
