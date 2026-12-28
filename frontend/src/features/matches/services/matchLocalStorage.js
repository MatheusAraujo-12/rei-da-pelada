const safeParse = (value) => {
    if (!value) return null;
    try {
        return JSON.parse(value);
    } catch (error) {
        console.error('Falha ao ler estado salvo da partida:', error);
        return null;
    }
};

export const getMatchConfigKey = (groupId) => `reiDaPeladaConfig-${groupId}`;

export const getMatchSessionKey = (groupId) => `sessionState-${groupId}`;

export const getLiveMatchStateKey = (groupId) => `liveMatchState-${groupId || 'default'}`;

export const loadMatchFlowState = (groupId) => ({
    config: safeParse(localStorage.getItem(getMatchConfigKey(groupId))),
    session: safeParse(localStorage.getItem(getMatchSessionKey(groupId))),
});

export const saveMatchFlowConfig = (groupId, config) => {
    localStorage.setItem(getMatchConfigKey(groupId), JSON.stringify(config));
};

export const saveMatchFlowSession = (groupId, session) => {
    localStorage.setItem(getMatchSessionKey(groupId), JSON.stringify(session));
};

export const clearMatchFlowStorage = (groupId) => {
    localStorage.removeItem(getMatchSessionKey(groupId));
    localStorage.removeItem(getMatchConfigKey(groupId));
};

export const loadLiveMatchState = (groupId) => safeParse(localStorage.getItem(getLiveMatchStateKey(groupId)));

export const saveLiveMatchState = (groupId, state) => {
    localStorage.setItem(getLiveMatchStateKey(groupId), JSON.stringify(state));
};

export const clearLiveMatchState = (groupId) => {
    localStorage.removeItem(getLiveMatchStateKey(groupId));
};

export const hasResumableSession = groupId => {
    const session = loadMatchFlowState(groupId).session;
    return Boolean(session && ['pre_game','in_game','post_game'].includes(session.step)
        && Array.isArray(session.allTeams) && session.allTeams.length >= 2);
};
export const findResumableGroup = (groups, userId) => (groups || []).find(group =>
    (group.createdBy === userId || group.admins?.includes(userId)) && hasResumableSession(group.id)
)?.id || null;
