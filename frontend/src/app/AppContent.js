import React from 'react';
import { LucideUserPlus } from 'lucide-react';

import AgendaScreen from '../features/agenda/AgendaScreen';
import AuthScreen from '../features/auth/AuthScreen';
import CreatePlayerProfile from '../features/players/CreatePlayerProfile';
import GroupGate from '../features/group/GroupGate';
import GroupDashboard from '../features/group/GroupDashboard';
import MatchHistory from '../features/history/MatchHistory';
import SessionHistoryList from '../features/history/SessionHistoryList';
import SessionReportDetail from '../features/history/SessionReportDetail';
import HallOfFame from '../features/history/HallOfFame';
import UserDashboard from '../features/dashboard/UserDashboard';
import MatchFlow from '../features/matches/MatchFlow';
import PlayerCard from '../features/players/PlayerCard';
import AppNavigation from './AppNavigation';
import AppBottomNav from './AppBottomNav';
import { APP_VIEWS } from './views';

const renderPlayersView = ({ players, isAdminOfActiveGroup, onAddPlayer, onEditPlayer, onDeletePlayer, onOpenPeerReview, t }) => (
    <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-4">
        {isAdminOfActiveGroup && (
            <button
                onClick={onAddPlayer}
                className="w-full h-[280px] sm:h-[400px] bg-gray-800/20 border-4 border-dashed border-gray-700 rounded-2xl flex flex-col items-center justify-center text-gray-500 hover:border-yellow-400 hover:text-yellow-400 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-yellow-500"
            >
                <LucideUserPlus className="w-10 h-10 sm:w-20 sm:h-20" />
                <span className="mt-2 sm:mt-4 text-sm sm:text-lg font-semibold text-center px-2">{t('Adicionar Jogador')}</span>
            </button>
        )}
        {players.map((player) => (
            <PlayerCard
                key={player.id}
                player={player}
                onEdit={onEditPlayer}
                onDelete={onDeletePlayer}
                onOpenPeerReview={onOpenPeerReview}
                isAdmin={isAdminOfActiveGroup}
                t={t}
            />
        ))}
    </div>
);

const AppContent = ({ state, actions, t }) => {
    if (state.isLoading || state.bootstrapError) {
        return <main className="mx-auto min-h-[65dvh] max-w-sm flex flex-col items-center justify-center px-6 text-center" aria-busy={state.isLoading}>
            <img src="/logo192.png" alt="Rei da Pelada" className="w-24 h-24 object-contain rounded-2xl mb-7"/>
            {state.bootstrapError ? <><h2 className="text-xl font-bold text-white">Não foi possível abrir o aplicativo</h2><p role="alert" className="text-sm text-gray-400 mt-2">Confira sua conexão. Seu perfil e suas partidas não foram apagados.</p><button type="button" onClick={state.retryBootstrap} className="w-full rounded-xl bg-yellow-400 text-black py-3 mt-6 font-bold focus-visible:ring-2 focus-visible:ring-white">Tentar novamente</button><button type="button" onClick={actions.handleLogout} className="mt-3 text-sm text-gray-300 p-3 underline">Sair da conta</button></> : <><p role="status" className="font-semibold text-gray-200">Preparando o jogo...</p><div className="mt-4 h-1 w-24 rounded-full bg-gray-800 overflow-hidden" aria-hidden="true"><div className="h-full w-1/2 bg-yellow-400 rounded-full motion-safe:animate-pulse"/></div></>}
        </main>;
    }

    if (!state.user) {
        return <AuthScreen t={t} />;
    }

    if (!state.playerProfile) {
        return <CreatePlayerProfile user={state.user} onSave={actions.handleSavePlayer} t={t} />;
    }

    if (state.userGroups.length === 0) {
        return (
            <GroupGate
                user={state.user}
                playerProfile={state.playerProfile}
                onGroupAssociated={actions.handleGroupAssociated}
                t={t}
            />
        );
    }

    const showNavBar = state.currentView !== APP_VIEWS.DASHBOARD && state.currentView !== APP_VIEWS.GROUP_GATE;
    let mainComponent;

    switch (state.currentView) {
        case APP_VIEWS.GROUP_GATE:
            mainComponent = (
                <GroupGate
                    user={state.user}
                    playerProfile={state.playerProfile}
                    onGroupAssociated={actions.handleGroupAssociated}
                    onBackToDashboard={() => actions.navigateToView(APP_VIEWS.DASHBOARD)}
                    t={t}
                />
            );
            break;
        case APP_VIEWS.AGENDA:
            mainComponent = <AgendaScreen key={state.activeGroupId} groupId={state.activeGroupId} userId={state.user.uid}
                groupName={state.userGroups.find(g=>g.id===state.activeGroupId)?.name} players={state.players} isAdmin={state.isAdminOfActiveGroup}
                onStartMatch={()=>actions.navigateToView(APP_VIEWS.MATCH)}/>;
            break;
        case APP_VIEWS.PLAYERS:
            mainComponent = renderPlayersView({
                players: state.players,
                isAdminOfActiveGroup: state.isAdminOfActiveGroup,
                onAddPlayer: actions.openAddModal,
                onEditPlayer: actions.openEditModal,
                onDeletePlayer: state.setPlayerToDelete,
                onOpenPeerReview: state.setPeerReviewPlayer,
                t,
            });
            break;
        case APP_VIEWS.MATCH:
            mainComponent = state.isAdminOfActiveGroup
                ? (
                    <MatchFlow key={state.activeGroupId}
                        players={state.players}
                        groupId={state.activeGroupId}
                        currentUserId={state.user?.uid}
                        onMatchEnd={actions.handleMatchEnd}
                        onSessionEnd={actions.handleSessionEnd}
                        t={t}
                    />
                )
                : <div>{t('Apenas administradores podem iniciar uma partida.')}</div>;
            break;
        case APP_VIEWS.SESSIONS:
            mainComponent = state.viewingSession
                ? (
                    <SessionReportDetail
                        session={{ ...state.viewingSession, groupId: state.activeGroupId }}
                        onBack={() => state.setViewingSession(null)} isAdmin={state.isAdminOfActiveGroup} onEditMatch={state.setEditingMatch}
                        t={t}
                    />
                )
                : (
                    <SessionHistoryList
                        sessions={state.savedSessions}
                        onSelectSession={state.setViewingSession}
                        onDeleteSession={state.setSessionToDelete}
                        isAdmin={state.isAdminOfActiveGroup}
                        t={t}
                    />
                );
            break;
        case APP_VIEWS.HISTORY:
            mainComponent = state.isAdminOfActiveGroup
                ? <MatchHistory matches={state.matches} onEditMatch={state.setEditingMatch} onDeleteMatch={state.setMatchToDelete} t={t} />
                : null;
            break;
        case APP_VIEWS.HALL_OF_FAME:
            mainComponent = <HallOfFame players={state.players} matches={state.matches} t={t} />;
            break;
        case APP_VIEWS.GROUP:
            mainComponent = (
                <GroupDashboard
                    user={state.user}
                    groupId={state.activeGroupId}
                    isAdmin={state.isAdminOfActiveGroup}
                    onCrestUpdated={actions.handleGroupCrestUpdated}
                    t={t}
                />
            );
            break;
        case APP_VIEWS.DASHBOARD:
        default:
            return (
                <UserDashboard
                    playerProfile={state.playerProfile}
                    groups={state.userGroups}
                    activeGroupId={state.activeGroupId}
                    onEnterGroup={actions.handleEnterGroup}
                    onNavigate={actions.navigateToView}
                    onGoToGroupGate={() => actions.navigateToView(APP_VIEWS.GROUP_GATE)}
                    onLogout={actions.handleLogout}
                    onLeaveGroup={state.setGroupToLeave}
                    onEditProfile={actions.openMyProfileModal}
                    t={t}
                />
            );
    }

    return (
        <>
            {showNavBar && (
                <AppNavigation
                    currentView={state.currentView}
                    previousView={state.previousView}
                    isAdminOfActiveGroup={state.isAdminOfActiveGroup}
                    onBack={actions.navigateToView}
                    onNavigate={actions.navigateToView}
                    onOpenSessions={actions.openSessionsView}
                    t={t}
                />
            )}
            {showNavBar && <div className="flex sm:hidden justify-between mb-2 px-1"><button className="text-xs font-bold text-gray-400 p-2" onClick={()=>actions.navigateToView(APP_VIEWS.DASHBOARD)}>Meus grupos</button>{state.isAdminOfActiveGroup&&<button className="text-xs font-bold text-yellow-400 p-2" onClick={()=>actions.navigateToView(APP_VIEWS.HISTORY)}>Histórico de partidas</button>}</div>}
            <main className={showNavBar ? 'pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:pb-0' : undefined}>
                {mainComponent}
            </main>
            {showNavBar && (
                <AppBottomNav
                    currentView={state.currentView}
                    isAdminOfActiveGroup={state.isAdminOfActiveGroup}
                    onNavigate={actions.navigateToView}
                    onOpenSessions={actions.openSessionsView}
                    t={t}
                />
            )}
        </>
    );
};

export default AppContent;


