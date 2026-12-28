export const APP_VIEWS = {
    DASHBOARD: 'dashboard',
    AGENDA: 'agenda',
    GROUP_GATE: 'groupGate',
    PLAYERS: 'players',
    MATCH: 'match',
    SESSIONS: 'sessions',
    HISTORY: 'history',
    HALL_OF_FAME: 'hall_of_fame',
    GROUP: 'group',
};

export const MATCH_DATA_VIEWS = new Set([
    APP_VIEWS.HISTORY,
    APP_VIEWS.HALL_OF_FAME,
    APP_VIEWS.MATCH,
]);
