import {useTranslation as useUiTranslation} from '../utils/useTranslation';
import React, { lazy, Suspense, useState } from 'react';


import AgendaScreen from '../features/agenda/AgendaScreen';
import AgendaEvaluation from '../features/agenda/AgendaEvaluation';
import AuthScreen from '../features/auth/AuthScreen';
const CreatePlayerProfile = lazy(() => import('../features/players/CreatePlayerProfile'));
const GroupGate = lazy(() => import('../features/group/GroupGate'));
const GroupDashboard = lazy(() => import('../features/group/GroupDashboard'));
const MatchHistory = lazy(() => import('../features/history/MatchHistory'));
const SessionHistoryList = lazy(() => import('../features/history/SessionHistoryList'));
const SessionReportDetail = lazy(() => import('../features/history/SessionReportDetail'));
const HallOfFame = lazy(() => import('../features/history/HallOfFame'));
const UserDashboard = lazy(() => import('../features/dashboard/UserDashboard'));
const MatchFlow = lazy(() => import('../features/matches/MatchFlow'));
const ClubScreen = lazy(() => import('../features/club/ClubScreen'));
const PlayersView = lazy(() => import('../features/players/PlayersView'));
import AppNavigation from './AppNavigation';
import RetainedMatchView from './RetainedMatchView';
import {hasResumableSession} from '../features/matches/services/matchLocalStorage';
import * as sessionApi from '../services/api/sessionApi';
import { APP_VIEWS } from './views';

const AppContent = ({ state, actions, t }) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [gateMode,setGateMode]=useState("select");
    if (state.isLoading || state.bootstrapError) {
        return <main className="mx-auto min-h-[65dvh] max-w-sm flex flex-col items-center justify-center px-6 text-center" aria-busy={state.isLoading}>
            <img src="/logo192.png" alt="Rei da Pelada" className="w-24 h-24 object-contain rounded-2xl mb-7"/>
            {state.bootstrapError ? <><h2 className="text-xl font-bold text-white">{tr("Não foi possível abrir o aplicativo")}</h2><p role="alert" className="text-sm text-gray-400 mt-2">{tr("Confira sua conexão. Seu perfil e suas partidas não foram apagados.")}</p><button type="button" onClick={state.retryBootstrap} className="w-full rounded-xl bg-yellow-400 text-black py-3 mt-6 font-bold focus-visible:ring-2 focus-visible:ring-white">{tr("Tentar novamente")}</button><button type="button" onClick={actions.handleLogout} className="mt-3 text-sm text-gray-300 p-3 underline">{tr("Sair da conta")}</button></> : <><p role="status" className="font-semibold text-gray-200">{tr("Preparando o jogo...")}</p><div className="mt-4 h-1 w-24 rounded-full bg-gray-800 overflow-hidden" aria-hidden="true"><div className="h-full w-1/2 bg-yellow-400 rounded-full motion-safe:animate-pulse"/></div></>}
        </main>;
    }

    if (!state.user) {
        return <AuthScreen t={t} />;
    }

    if (!state.playerProfile) {
        return <CreatePlayerProfile user={state.user} onSave={actions.handleSavePlayer} t={t} />;
    }

    const view=(!state.activeGroupId && state.currentView!==APP_VIEWS.GROUP_GATE)?APP_VIEWS.DASHBOARD:state.currentView;
    const showNavBar = view !== APP_VIEWS.DASHBOARD && view !== APP_VIEWS.GROUP_GATE;
    let mainComponent;

    switch (view) {
        case APP_VIEWS.GROUP_GATE:
            mainComponent = (
                <GroupGate
                    user={state.user}
                    playerProfile={state.playerProfile}
                    onGroupAssociated={actions.handleGroupAssociated}
                    initialMode={gateMode}
                    onBackToDashboard={() => actions.navigateToView(APP_VIEWS.DASHBOARD)}
                    t={t}
                />
            );
            break;
        case APP_VIEWS.AGENDA:
            mainComponent = <AgendaScreen key={state.activeGroupId} groupId={state.activeGroupId} userId={state.user.uid}
                groupSettings={state.activeGroup} groupName={state.userGroups.find(g=>g.id===state.activeGroupId)?.name} players={state.players} isAdmin={state.isAdminOfActiveGroup}
                onStartMatch={()=>actions.navigateToView(APP_VIEWS.MATCH)} onManageSession={async id=>{const session=await sessionApi.getSessionById({groupId:state.activeGroupId,sessionId:id});state.setViewingSession(session);actions.navigateToView(APP_VIEWS.SESSIONS);}} evaluation={<AgendaEvaluation key={state.activeGroupId+state.user.uid} groupId={state.activeGroupId} userId={state.user.uid} onEvaluate={session=>{state.setViewingSession({...session,openVoting:true});actions.navigateToView(APP_VIEWS.SESSIONS);}}/>}/>;
            break;
        case APP_VIEWS.FINANCE:
        case APP_VIEWS.CAREER:
        case APP_VIEWS.MURAL:
        case APP_VIEWS.NOTIFICATIONS:
        case APP_VIEWS.ADMIN:
            mainComponent=<ClubScreen key={state.activeGroupId+state.currentView} view={state.currentView} groupId={state.activeGroupId} groupSettings={state.activeGroup} uid={state.user.uid} players={state.players} matches={state.matches} navigate={actions.navigateToView} evaluation={state.currentView===APP_VIEWS.NOTIFICATIONS?<AgendaEvaluation groupId={state.activeGroupId} userId={state.user.uid} onEvaluate={session=>{state.setViewingSession({...session,openVoting:true});actions.navigateToView(APP_VIEWS.SESSIONS);}}/>:null}/>;
            break;
        case APP_VIEWS.PLAYERS:
            mainComponent = <PlayersView key={state.activeGroupId} {...{
                players: state.players,
                isAdminOfActiveGroup: state.isAdminOfActiveGroup,
                onAddPlayer: actions.openAddModal,
                onEditPlayer: actions.openEditModal,
                onDeletePlayer: state.setPlayerToDelete,
                onOpenPeerReview: state.setPeerReviewPlayer,
                t,
            }}/>;
            break;
        case APP_VIEWS.MATCH:
            mainComponent = state.isAdminOfActiveGroup ? null : <div>{t('Apenas administradores podem iniciar uma partida.')}</div>;
            break;
        case APP_VIEWS.SESSIONS:
            mainComponent = state.viewingSession
                ? (
                    <SessionReportDetail
                        key={state.viewingSession.id} session={{ ...state.viewingSession, groupId: state.activeGroupId }} initialVoting={Boolean(state.viewingSession.openVoting)}
                        onBack={() => state.setViewingSession(null)} isAdmin={state.isAdminOfActiveGroup} onEditMatch={state.setEditingMatch} players={state.players} onSaveAdmin={async patch=>{if(!state.isAdminOfActiveGroup)throw Error("Sem permissão.");const id=state.viewingSession.id;const saved=await sessionApi.updateSessionAdmin({groupId:state.activeGroupId,sessionId:id,patch});state.setViewingSession(prev=>prev?.id===id?{...prev,...saved}:prev);}}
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
            mainComponent = <HallOfFame players={state.players} matches={state.matches} sessions={state.savedSessions} groupName={state.userGroups.find(g=>g.id===state.activeGroupId)?.name} t={t} />;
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
            mainComponent = (
                <Suspense fallback={<div className="rdp-loading" role="status">{tr("Carregando início.")}</div>}><UserDashboard key={state.user.uid}
                    playerProfile={state.playerProfile}
                    uid={state.user.uid}
                    groups={state.userGroups}
                    activeGroupId={state.activeGroupId}
                    onEnterGroup={actions.handleEnterGroup}
                    onNavigate={actions.navigateToView}
                    onGoToGroupGate={mode => {setGateMode(mode);actions.navigateToView(APP_VIEWS.GROUP_GATE);}}
                    onLogout={actions.handleLogout}
                    onLeaveGroup={state.setGroupToLeave}
                    onEditProfile={actions.openMyProfileModal}
                    t={t}
                /></Suspense>
            );
            break;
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

            <div role={view===APP_VIEWS.DASHBOARD?undefined:"main"} className={showNavBar ? 'rdp-main-with-dock' : undefined}>
                <Suspense fallback={<div className="rdp-loading" role="status">{tr("Carregando tela…")}</div>}>{mainComponent}</Suspense>
                {state.isAdminOfActiveGroup && state.activeGroupId && <RetainedMatchView key={state.user.uid+":"+state.activeGroupId} visible={view===APP_VIEWS.MATCH} resumable={hasResumableSession(state.activeGroupId)}><Suspense fallback={view===APP_VIEWS.MATCH?<div className="rdp-loading" role="status">{tr("Carregando tela…")}</div>:null}><MatchFlow players={state.players} groupId={state.activeGroupId} currentUserId={state.user.uid} onMatchEnd={actions.handleMatchEnd} onSessionEnd={actions.handleSessionEnd} visible={view===APP_VIEWS.MATCH} t={t}/></Suspense></RetainedMatchView>}
            </div>
        </>
    );
};

export default AppContent;


