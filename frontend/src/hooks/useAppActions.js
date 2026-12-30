import {showAppAlert} from '../components/AppNoticeHost';
import {useEffect} from 'react';
import {rememberProgression,pendingProgressionIds,retryProgression} from '../features/matches/services/progressionRetry';
import { buildResultsPerPlayer } from '../features/matches/utils/matchTransformers';
import { APP_VIEWS } from '../app/views';
import * as authApi from '../services/api/authApi';
import * as groupApi from '../services/api/groupApi';
import * as matchApi from '../services/api/matchApi';
import * as playerApi from '../services/api/playerApi';
import * as sessionApi from '../services/api/sessionApi';
import * as statsApi from '../services/api/statsApi';

const STAT_KEYS = ['goals', 'ownGoals', 'assists', 'dribbles', 'tackles', 'saves', 'failures', 'yellowCards', 'redCards'];

const recalculateSessionStats = (matches) => {
    const stats = {};
    const ensure = (id, name) => {
        if (!stats[id]) stats[id] = { name: name || 'Desconhecido', wins: 0, draws: 0, losses: 0, goals: 0, ownGoals: 0, assists: 0, dribbles: 0, tackles: 0, saves: 0, failures: 0, yellowCards: 0, redCards: 0 };
        return stats[id];
    };
    (matches || []).forEach(match => {
        const { score, teams, playerStats, resultsPerPlayer } = match || {};
        if (!score || !teams) return;
        const { teamA = [], teamB = [] } = teams;
        Object.entries(playerStats || {}).forEach(([pid, ps]) => {
            const entry = ensure(pid, ps?.name);
            STAT_KEYS.forEach(k => { entry[k] = (entry[k] || 0) + Number(ps?.[k] || 0); });
        });
        if (resultsPerPlayer && typeof resultsPerPlayer === 'object') {
            Object.entries(resultsPerPlayer).forEach(([pid, result]) => {
                const name = [...teamA, ...teamB].find(p => p?.id === pid)?.name;
                const entry = ensure(pid, name);
                if (result === 'win') entry.wins++;
                else if (result === 'loss') entry.losses++;
                else if (result === 'draw') entry.draws++;
            });
        } else {
            const isDraw = score.teamA === score.teamB;
            const winners = isDraw ? [] : (score.teamA > score.teamB ? teamA : teamB);
            const losers = isDraw ? [] : (score.teamA > score.teamB ? teamB : teamA);
            if (isDraw) {
                [...teamA, ...teamB].forEach(p => { if (p?.id) ensure(p.id, p.name).draws++; });
            } else {
                winners.forEach(p => { if (p?.id) ensure(p.id, p.name).wins++; });
                losers.forEach(p => { if (p?.id) ensure(p.id, p.name).losses++; });
            }
        }
    });
    return stats;
};

export const useAppActions = ({ state, setters, t }) => {
    useEffect(()=>{
        if(!state.activeGroupId||!state.isAdminOfActiveGroup)return;
        const groupId=state.activeGroupId;
        const retry=()=>Promise.allSettled(pendingProgressionIds(groupId).map(id=>retryProgression(groupId,id,statsApi.applyMatchProgression)));
        void retry();window.addEventListener('online',retry);window.addEventListener('focus',retry);
        return()=>{window.removeEventListener('online',retry);window.removeEventListener('focus',retry);};
    },[state.activeGroupId,state.isAdminOfActiveGroup]);
    const navigateToView = (view) => {
        if (view === state.currentView) return;
        setters.setPreviousView(state.currentView);
        setters.setCurrentView(view);
    };

    const handleGroupAssociated = (groupIds = []) => {
        const nextActiveGroupId = groupIds[groupIds.length - 1] || null;
        setters.setActiveGroupId(nextActiveGroupId);
        navigateToView(APP_VIEWS.AGENDA);
    };

    const handleGroupCrestUpdated = (groupId, crestURL) => {
        if (!groupId) return;
        setters.setUserGroups((groups) => groups.map((group) => (
            group.id === groupId
                ? { ...group, crestURL }
                : group
        )));
    };

    const handleSavePlayer = async (playerData, imageFile = null) => {
        try {
            const result = await playerApi.savePlayer({
                playerData,
                imageFile,
                userId: state.user?.uid,
                activeGroupId: state.activeGroupId,
                isAdminOfActiveGroup: state.isAdminOfActiveGroup,
                hasPlayerProfile: Boolean(state.playerProfile),
            });

            if (result?.scope === 'global' && result.player) {
                setters.setPlayerProfile(result.player);
            }

            if (result?.scope === 'group' && result?.mode === 'update' && result.player) {
                setters.setPlayers((players) => players.map((player) => (
                    player.id === result.player.id
                        ? { ...player, ...result.player }
                        : player
                )));
            }

            // Creating a player here only adds them to the group roster; it does NOT
            // insert them into a night already in progress. Make that explicit so the
            // user doesn't assume the player is now available for the current match.
            if (result?.scope === 'group' && result?.mode === 'create') {
                showAppAlert(t('Jogador criado! Se há uma pelada em andamento, use o botão "Adicionar Jogador" na tela da partida para incluí-lo agora.'));
            }
        } catch (error) {
            console.error('Erro ao salvar jogador:', error);
            showAppAlert(t('Falha ao salvar o jogador. Verifique sua conexão e tente novamente.'));
        } finally {
            setters.setIsPlayerModalOpen(false);
        }
    };

    const openMyProfileModal = () => {
        setters.setEditingPlayer(state.playerProfile);
        setters.setIsPlayerModalOpen(true);
    };

    const openEditModal = (player) => {
        setters.setEditingPlayer(player);
        setters.setIsPlayerModalOpen(true);
    };

    const openAddModal = () => {
        setters.setEditingPlayer(null);
        setters.setIsPlayerModalOpen(true);
    };

    const confirmDeletePlayer = async () => {
        if (!state.activeGroupId || !state.playerToDelete || !state.isAdminOfActiveGroup) return;
        try {
            await playerApi.removeGroupPlayer({
                groupId: state.activeGroupId,
                playerId: state.playerToDelete.id,
            });
        } catch (error) {
            console.error('Erro ao apagar jogador:', error);
        } finally {
            setters.setPlayerToDelete(null);
        }
    };

    const confirmDeleteMatch = async () => {
        if (!state.activeGroupId || !state.matchToDelete || !state.isAdminOfActiveGroup) return;

        const matchesToDelete = Array.isArray(state.matchToDelete) ? state.matchToDelete : [state.matchToDelete];
        const matchIdsToDelete = new Set(matchesToDelete.map(m => m.id).filter(Boolean));

        try {
            await matchApi.removeMatches({
                groupId: state.activeGroupId,
                matches: state.matchToDelete,
            });

            // Update any sessions that contained the deleted match(es)
            const affectedSessions = (state.savedSessions || []).filter(session => {
                const ids = new Set([
                    ...(session.matchIds || []).filter(Boolean),
                    ...(session.matches || []).map(m => m?.id).filter(Boolean),
                ]);
                return [...matchIdsToDelete].some(id => ids.has(id));
            });

            if (affectedSessions.length > 0) {
                await Promise.all(affectedSessions.map(async session => {
                    const remainingMatches = (session.matches || []).filter(m => m?.id && !matchIdsToDelete.has(m.id));
                    const remainingMatchIds = (session.matchIds || []).filter(id => id && !matchIdsToDelete.has(id));
                    const newStats = recalculateSessionStats(remainingMatches);
                    await sessionApi.updateSession({
                        groupId: state.activeGroupId,
                        sessionId: session.id,
                        updates: { matches: remainingMatches, matchIds: remainingMatchIds, stats: newStats },
                    });
                }));
            }
        } catch (error) {
            console.error('Erro ao apagar partida:', error);
        } finally {
            setters.setMatchToDelete(null);
        }
    };

    const confirmDeleteSession = async () => {
        if (!state.activeGroupId || !state.sessionToDelete || !state.isAdminOfActiveGroup) return;
        try {
            await sessionApi.removeSessions({
                groupId: state.activeGroupId,
                sessions: state.sessionToDelete,
            });
        } catch (error) {
            console.error('Erro ao apagar sessão:', error);
        } finally {
            setters.setSessionToDelete(null);
        }
    };

    const handleLeaveGroup = async () => {
        if (!state.user || !state.groupToLeave) return;
        try {
            await groupApi.leaveCurrentGroup({
                userId: state.user.uid,
                groupId: state.groupToLeave.id,
            });
        } catch (error) {
            console.error('Erro ao sair do grupo:', error);
            showAppAlert(t('Não foi possível sair do grupo.'));
        } finally {
            setters.setGroupToLeave(null);
        }
    };

    const handleUpdateMatch = async ({ matchId, playerStats, score, cards }) => {
        if (!state.activeGroupId || !state.isAdminOfActiveGroup) throw new Error("Sem acesso ao grupo.");
        try {
            await matchApi.editMatchStats({
                groupId: state.activeGroupId,
                matchId,
                expectedRevision: state.editingMatch?.revision ?? 0,
                playerStats,
                score,
                cards,
                resultsPerPlayer: buildResultsPerPlayer({ ...(state.editingMatch?.teams || {}), score }),
                editedBy: state.user?.uid,
            });
            setters.setEditingMatch(null);
            setters.setViewingSession(previous=>previous?{...previous,statsRevision:(previous.statsRevision||0)+1}:previous);
        } catch (error) {
            console.error('Erro ao atualizar a partida:', error);
            throw error;
        }
    };

    const handleSavePeerReview = async (playerToReview, newSkills) => {
        if (!state.activeGroupId || !state.user) return;
        try {
            await playerApi.submitPeerReview({
                groupId: state.activeGroupId,
                playerId: playerToReview.id,
                newSkills,
            });
            showAppAlert(t('Avaliação salva com sucesso!'));
        } catch (error) {
            console.error('Erro ao salvar avaliação:', error);
            showAppAlert(t('Falha ao salvar avaliação.'));
        } finally {
            setters.setPeerReviewPlayer(null);
        }
    };

    const handleMatchEnd = async (matchData, liveMatchId) => {
        if (!state.activeGroupId) throw new Error('Nenhum grupo ativo.');
        const result = liveMatchId ? await matchApi.finishLiveMatch({
            groupId: state.activeGroupId, matchId: liveMatchId, matchData,
        }) : null;
        if (liveMatchId && !result?.match) throw new Error("Partida não confirmada pelo servidor.");
        const savedMatch = result?.match || await matchApi.createMatch({
            groupId: state.activeGroupId, matchId: liveMatchId, matchData,
        });
        // Progression is only applied to a persisted match, with an idempotency key.
        const queued=rememberProgression(state.activeGroupId,savedMatch.id);
        try {
            await retryProgression(state.activeGroupId,savedMatch.id,statsApi.applyMatchProgression);
        } catch (error) {
            console.error('Falha ao aplicar evolução dos jogadores:', error);
            showAppAlert(t(queued?'Partida salva. A evolução dos jogadores será sincronizada ao reconectar.':'Partida salva, mas a evolução dos jogadores não foi sincronizada.'));
        }
        return savedMatch;
    };
    const handleSessionEnd = async (sessionData) => {
        if (!state.activeGroupId) {
            showAppAlert(t('Nenhum grupo ativo para salvar a sessão.'));
            return;
        }

        try {
            const savedSession = await sessionApi.createSession({
                groupId: state.activeGroupId,
                sessionData,
            });
            setters.setViewingSession(savedSession);
            navigateToView(APP_VIEWS.SESSIONS);
            return savedSession;
        } catch (error) {
            console.error('Erro detalhado ao salvar sessão:', error);
            throw error;
        }
    };

    const handleLogout = () => authApi.logout();

    const handleEnterGroup = (groupId, targetView=APP_VIEWS.AGENDA) => {
        if (!state.userGroups.some(group=>group.id===groupId)) return;
        setters.setActiveGroupId(groupId);
        setters.setViewingSession(null);
        navigateToView(targetView);
    };

    const openSessionsView = () => {
        setters.setViewingSession(null);
        navigateToView(APP_VIEWS.SESSIONS);
    };

    return {
        navigateToView,
        handleGroupAssociated,
        handleGroupCrestUpdated,
        handleSavePlayer,
        openMyProfileModal,
        openEditModal,
        openAddModal,
        confirmDeletePlayer,
        confirmDeleteMatch,
        confirmDeleteSession,
        handleLeaveGroup,
        handleUpdateMatch,
        handleSavePeerReview,
        handleMatchEnd,
        handleSessionEnd,
        handleLogout,
        handleEnterGroup,
        openSessionsView,
    };
};

