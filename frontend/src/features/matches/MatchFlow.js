import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import {showAppAlert} from '../../components/AppNoticeHost';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LucideX } from 'lucide-react';
import * as matchApi from '../../services/api/matchApi';
import useMatchFlowPersistence from './hooks/useMatchFlowPersistence';
import { clearLiveMatchState, clearMatchFlowSession, clearMatchFlowStorage, loadMatchFlowState } from './services/matchLocalStorage';
import rebuildTeamsIfNeeded from './utils/rebuildTeamsIfNeeded';
import { getActiveTeamOptions, getBenchQueue, getFixedTeamOptions, getOutsideTeamEntries, getPlayingTeams, getWaitingTeams, reorderWaitingTeams, updateReservePriority } from './utils/matchStateSelectors';
import { subscribeAttendance } from '../agenda/agendaRepository';
import { getArrivalPlayerIds } from '../agenda/agendaModel';
import { movePlayerIntoActiveTeam, movePlayerToBench, movePlayerToTeam } from './services/preMatchLineup';
import { deepClone } from './utils/matchTransformers';
import { createLiveMatchId } from './utils/liveMatchState';
import { buildTeamsForMatch } from './utils/teamBuilder';
import ActiveMatch from './ActiveMatch';
import MatchConfigView from './components/MatchConfigView';
import ManualSetupView from './components/ManualSetupView';
import PrePostGameView from './components/PrePostGameView';
import BenchConfigModal from './components/BenchConfigModal';

// Deep clone helper (usa structuredClone quando disponível)
const MatchFlow = ({ players, groupId, currentUserId, onMatchEnd, onSessionEnd, t, visible=true }) => {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const savedConfig=useRef(loadMatchFlowState(groupId).config);
    const scheduledEventId = useRef(savedConfig.current?.scheduledEventId || null);
    const agendaDraftRevision=useRef(savedConfig.current?.scheduledDraftRevision || 0);
    const [step, setStep] = useState('config');
    const [selectedPlayerIds, setSelectedPlayerIds] = useState(new Set());
    const [arrivalPlayerIds, setArrivalPlayerIds] = useState([]);
    const [reservePriorityIds,setReservePriorityIds]=useState([]);
    const [arrivalSnapshot,setArrivalSnapshot]=useState(null);
    const [benchPreferenceIds, setBenchPreferenceIds] = useState(new Set());
    const [allTeams, setAllTeams] = useState([]);
    const [matchHistory, setMatchHistory] = useState([]);
    const [sessionPlayerStats, setSessionPlayerStats] = useState({});
    const [numberOfTeams, setNumberOfTeams] = useState(2);
    const [drawType, setDrawType] = useState('self');
    const [isEditModeActive, setIsEditModeActive] = useState(false);
    const [showBenchPanel, setShowBenchPanel] = useState(false);
    const [isBenchConfigOpen, setIsBenchConfigOpen] = useState(false);
    const endingMatchRef = useRef(false);
    const [streakLimit, setStreakLimit] = useState(2);
    const [tieBreakerRule, setTieBreakerRule] = useState('winnerStays');
    const [winnerStreak, setWinnerStreak] = useState({ teamId: null, count: 0 });
    const [setupMode, setSetupMode] = useState('auto');
    const [availablePlayersForSetup, setAvailablePlayersForSetup] = useState([]);
    const [matchDurationMin, setMatchDurationMin] = useState(10);
    const [playersPerTeam, setPlayersPerTeam] = useState(0);
    const [liveMatchId, setLiveMatchId] = useState(null);
    const [activeTeamIds, setActiveTeamIds] = useState([0, 1]);
    const [sessionNotes, setSessionNotes] = useState('');

    useMatchFlowPersistence({
        groupId,
        step,
        allTeams,
        activeTeamIds,
        matchHistory,
        sessionPlayerStats,
        sessionNotes,
        winnerStreak,
        selectedPlayerIds,
        arrivalPlayerIds,
        reservePriorityIds,
        benchPreferenceIds,
        numberOfTeams,
        drawType,
        streakLimit,
        tieBreakerRule,
        setupMode,
        matchDurationMin,
        playersPerTeam,
        liveMatchId,
        setStep,
        setAllTeams,
        setActiveTeamIds,
        setMatchHistory,
        setSessionPlayerStats,
        setSessionNotes,
        setWinnerStreak,
        setSelectedPlayerIds,
        setArrivalPlayerIds,
        setReservePriorityIds,
        setBenchPreferenceIds,
        setNumberOfTeams,
        setDrawType,
        setStreakLimit,
        setTieBreakerRule,
        setSetupMode,
        setMatchDurationMin,
        setPlayersPerTeam,
        setLiveMatchId,
    });

    // The agenda may prepare a new draft while this workspace is retained.
    useLayoutEffect(()=>{
        if(!visible||!["config","manual_setup"].includes(step))return;
        const config=loadMatchFlowState(groupId).config;
        if(!config?.scheduledDraftRevision||config.scheduledDraftRevision===agendaDraftRevision.current)return;
        agendaDraftRevision.current=config.scheduledDraftRevision;
        scheduledEventId.current=config.scheduledEventId||null;
        setSelectedPlayerIds(new Set(config.selectedPlayerIds||[]));
        setArrivalPlayerIds(config.arrivalPlayerIds||[]);
        setReservePriorityIds([]);
        setSetupMode(config.setupMode||'auto');
        setBenchPreferenceIds(new Set(config.benchPreferenceIds||[]));
        setAllTeams([]);setAvailablePlayersForSetup([]);setStep("config");
    },[visible,step,groupId]);

    const eventId=scheduledEventId.current;
    useEffect(()=>{
        setArrivalSnapshot(null);
        if(!eventId||setupMode!=='arrival')return;
        let subscribed=true;
        const unsubscribe=subscribeAttendance(groupId,eventId,rows=>{
            if(subscribed)setArrivalSnapshot({eventId,ids:getArrivalPlayerIds({confirmed:rows.filter(r=>r.status==='confirmed'),waiting:[]})});
        },error=>console.error('Falha ao sincronizar chegadas:',error));
        return()=>{subscribed=false;unsubscribe?.();};
    },[groupId,eventId,setupMode]);
    useEffect(()=>{
        if(setupMode!=='arrival'||!eventId||arrivalSnapshot?.eventId!==eventId)return;
        const ids=arrivalSnapshot.ids.filter(id=>players.some(p=>p.id===id));
        setArrivalPlayerIds(previous=>JSON.stringify(previous)===JSON.stringify(ids)?previous:ids);
        if(!['pre_game','in_game','post_game'].includes(step)||!allTeams.length)return;
        const rosterIds=new Set(allTeams.flat().map(p=>p.id));
        const newcomers=ids.filter(id=>!rosterIds.has(id));
        if(!newcomers.length)return;
        const additions=newcomers.map(id=>players.find(p=>p.id===id)).filter(Boolean);
        setAllTeams(previous=>{
            const seen=new Set(previous.flat().map(p=>p.id));
            const next=previous.map(team=>[...team]);
            const bench=Math.max(2,Number(numberOfTeams)||2);
            next[bench]=[...(next[bench]||[]),...additions.filter(p=>!seen.has(p.id))];
            return next;
        });
        setSelectedPlayerIds(previous=>new Set([...previous,...newcomers]));
    },[arrivalSnapshot,eventId,setupMode,step,allTeams,players,selectedPlayerIds,numberOfTeams]);
    useEffect(()=>{
        if(setupMode!=='arrival'||!['pre_game','in_game','post_game'].includes(step)||!allTeams.length)return;
        setReservePriorityIds(previous=>updateReservePriority(previous,getBenchQueue({allTeams,numberOfTeams,activeTeamIds}),arrivalPlayerIds));
    },[setupMode,step,allTeams,numberOfTeams,activeTeamIds,arrivalPlayerIds]);

    useEffect(() => {
        if (!Array.isArray(allTeams) || allTeams.length === 0) return;
        const rebuiltState = rebuildTeamsIfNeeded({ teams: allTeams, numberOfTeams });
        if (rebuiltState.changed) {
            setAllTeams(rebuiltState.allTeams);
        }
    }, [allTeams, numberOfTeams]);

    // Keep setup lists in sync when new players are added mid-flow
    useEffect(() => {
        if (!Array.isArray(players) || players.length === 0) return;
        if (step === 'manual_setup') {
            const eligiblePlayers = players.filter(p => p && selectedPlayerIds.has(p.id));
            const assignedIds = new Set((allTeams || []).flat().map(p => p?.id).filter(Boolean));
            const availableIds = new Set((availablePlayersForSetup || []).map(p => p?.id).filter(Boolean));
            const knownIds = new Set([...assignedIds, ...availableIds]);
            const newcomers = eligiblePlayers.filter(p => !knownIds.has(p.id));
            if (newcomers.length > 0) {
                setAvailablePlayersForSetup(prev => ([...(prev || []), ...newcomers].sort((a, b) => a.name.localeCompare(b.name))));
            }
        }
    }, [players, step, allTeams, availablePlayersForSetup, selectedPlayerIds]);

    // Live lineups are authoritative; a late arrival or a player substituted
    // from the bench must survive both the next match and restoration.
    const updateLiveTeams = useCallback(nextTeams => {
        setAllTeams(nextTeams);
        setSelectedPlayerIds(previous => {
            const next = new Set(previous);
            nextTeams.flat().forEach(player => { if (player?.id) next.add(player.id); });
            return next.size === previous.size ? previous : next;
        });
    }, []);
    const handlePlayerToggle = (playerId) => {
        if (setupMode === 'arrival') {
            if (scheduledEventId.current) return;
            setArrivalPlayerIds(prev => prev.includes(playerId) ? prev.filter(id => id !== playerId) : [...prev,playerId]);
            return;
        }
        setSelectedPlayerIds(prev => {
            const newSet = new Set(prev);
            if (newSet.has(playerId)) newSet.delete(playerId);
            else newSet.add(playerId);
            return newSet;
        });
    };

    const handleProceedToSetup = () => {
        const available = Array.from(setupMode === 'arrival' ? new Set(arrivalPlayerIds) : selectedPlayerIds).map(id => players.find(p => p.id === id)).filter(Boolean);
        if (available.length < 2) {
            showAppAlert(`Você precisa de pelo menos 2 jogadores selecionados.`);
            return;
        }
        const totalTeams = Math.max(2, Number(numberOfTeams) || 2);
        if (setupMode === 'arrival' && (available.length < totalTeams || (playersPerTeam > 0 && available.length <= Math.floor(playersPerTeam) * (totalTeams - 1)))) {
            showAppAlert(tr('Aguardando mais jogadores para formar os times por ordem de chegada.'));
            return;
        }
        setNumberOfTeams(totalTeams);
        if (setupMode === 'arrival') {
            setSelectedPlayerIds(new Set(available.map(p => p.id)));
            setBenchPreferenceIds(new Set());
        } else setBenchPreferenceIds(prev => new Set(Array.from(prev).filter(id => selectedPlayerIds.has(id))));
        if (setupMode !== 'manual') {
            handleAutoDrawTeams(available, totalTeams);
        } else {
            setAvailablePlayersForSetup([...available].sort((a,b) => a.name.localeCompare(b.name)));
            setAllTeams(Array.from({ length: totalTeams }, () => []));
            setStep('manual_setup');
        }
    };

    const handleAutoDrawTeams = (availablePlayers, totalTeams = numberOfTeams) => {
        const targetTeams = Math.max(2, Number(totalTeams) || 2);
        const preparedMatch = buildTeamsForMatch({
            players: availablePlayers,
            numberOfTeams: targetTeams,
            playersPerTeam,
            drawType,
            setupMode,
        });
        finishSessionSetup(preparedMatch.teams, availablePlayers);
    };

    const handleCancelManualSetup=()=>{
        clearMatchFlowSession(groupId);
        setAllTeams([]);setAvailablePlayersForSetup([]);setStep("config");
    };

    const handleConfirmManualTeams = () => {
        if (allTeams.slice(0, numberOfTeams).some(team => team.length === 0)) {
            showAppAlert("Todos os times precisam ter pelo menos um jogador.");
            return;
        }
        const available = Array.from(selectedPlayerIds).map(id => players.find(p => p.id === id)).filter(Boolean);
        finishSessionSetup(allTeams.slice(0, numberOfTeams), available);
    };

    const handleAddFromBenchToTeam = (player, teamKey) => {
        if (!player || !teamKey) return;
        setAllTeams(prevTeams => {
            const nextState = movePlayerIntoActiveTeam({
                matchState: {
                    allTeams: prevTeams,
                    numberOfTeams,
                    activeTeamIds,
                },
                playerId: player.id,
                targetTeamId: teamKey,
            });
            return nextState.allTeams;
        });
    };

    const handleToggleEditMode = (value) => setIsEditModeActive(value);
    const handleToggleBenchPanel = () => setShowBenchPanel(v => !v);
    const handleBenchPreferenceSave = (idsSet) => {
        setBenchPreferenceIds(new Set(idsSet || []));
    };
    const handleBackToConfig = () => {
        clearMatchFlowStorage(groupId);
        clearLiveMatchState(groupId);
        scheduledEventId.current=null;
        setArrivalPlayerIds([]);
        setReservePriorityIds([]);
        setIsEditModeActive(false);
        setAllTeams([]);
        setMatchHistory([]);
        setSessionPlayerStats({});
        setSessionNotes("");
        setWinnerStreak({ teamId: null, count: 0 });
        if (liveMatchId) {
            matchApi.removeLiveMatch({ groupId, matchId: liveMatchId }).catch(() => {});
        }
        setLiveMatchId(null);
        setActiveTeamIds([0, 1]);
        setStep('config');
    };

    const finishSessionSetup = (finalTeams, availablePlayers) => {
        if (finalTeams.length < 2) {
            showAppAlert("Não foi possível formar pelo menos 2 times completos.");
            return;
        }
        const preparedMatch = buildTeamsForMatch({
            players: availablePlayers,
            existingTeams: finalTeams,
            numberOfTeams,
            playersPerTeam,
            drawType,
        });
        const initialStats = {};
        availablePlayers.forEach(p => {
            initialStats[p.id] = {
                name: p.name,
                wins: 0,
                draws: 0,
                losses: 0,
                goals: 0,
                ownGoals: 0,
                assists: 0,
                dribbles: 0,
                tackles: 0,
                saves: 0,
                failures: 0,
                yellowCards: 0,
                redCards: 0,
            };
        });
        setSessionPlayerStats(initialStats);
        setSessionNotes("");
        const formation = preparedMatch.allTeams.map(team => [...team]);
        const benchIndex = Math.max(2, Number(numberOfTeams) || 2);
        for (let i = 0; i < formation.length; i++) {
            if (i === benchIndex) continue;
            const preferred = formation[i].filter(player => setupMode !== 'arrival' && benchPreferenceIds.has(player.id));
            formation[i] = formation[i].filter(player => setupMode === 'arrival' || !benchPreferenceIds.has(player.id));
            formation[benchIndex] = [...(formation[benchIndex] || []), ...preferred];
        }
        if (formation.slice(0, numberOfTeams).some(team => !team.length)) {
            showAppAlert('A escalação precisa manter pelo menos um jogador por time. Revise os reservas.');
            return;
        }
        setAllTeams(formation);
        setMatchHistory([]);
        setLiveMatchId(null);
        setActiveTeamIds(preparedMatch.activeTeamIds || [0, 1]);
        setStep('pre_game');
    };
    
    const handleSingleMatchEnd = async (matchResult) => {
        if (endingMatchRef.current || step !== 'in_game') return;
        endingMatchRef.current = true;
        setIsEditModeActive(false);
        if (typeof matchResult?.notes === 'string') setSessionNotes(matchResult.notes);
        if (!matchResult || !matchResult.teams) {
            console.error("Resultado da partida inválido recebido:", matchResult);
            endingMatchRef.current = false;
            return;
        }
        let savedMatch;
        try {
            savedMatch = await onMatchEnd(matchResult, liveMatchId);
            if (!savedMatch?.id) throw new Error('Partida não confirmada pelo servidor.');
        } catch (error) {
            endingMatchRef.current = false;
            throw error;
        }
        matchResult = savedMatch;
        const alreadyCounted = matchHistory.some(m => m.id === savedMatch.id);
        if (liveMatchId) setLiveMatchId(null);
        setMatchHistory(prev => prev.some(m => m.id === savedMatch.id) ? prev : [...prev, savedMatch]);
        if (!alreadyCounted) setSessionPlayerStats(prevStats => {
            const newStats = deepClone(prevStats);
            const baseEntry = (name) => ({
                name: name || 'Desconhecido',
                wins: 0,
                draws: 0,
                losses: 0,
                goals: 0,
                ownGoals: 0,
                assists: 0,
                dribbles: 0,
                tackles: 0,
                saves: 0,
                failures: 0,
                yellowCards: 0,
                redCards: 0,
            });
            const ensureEntry = (player) => {
                if (!player?.id) return null;
                if (!newStats[player.id]) {
                    newStats[player.id] = baseEntry(player.name);
                } else if (player.name && (!newStats[player.id].name || newStats[player.id].name === 'Desconhecido')) {
                    newStats[player.id].name = player.name;
                }
                return newStats[player.id];
            };
            const { teamA = [], teamB = [] } = matchResult.teams;
            [...teamA, ...teamB].forEach(ensureEntry);

            const findPlayerName = (playerId) => {
                const found = [...teamA, ...teamB].find(p => p?.id === playerId);
                return found?.name || 'Desconhecido';
            };

            if (matchResult.playerStats && typeof matchResult.playerStats === 'object') {
                Object.entries(matchResult.playerStats).forEach(([playerId, statMap]) => {
                    if (!playerId) return;
                    const resolvedName = statMap?.name || findPlayerName(playerId);
                    if (!newStats[playerId]) {
                        newStats[playerId] = baseEntry(resolvedName);
                    } else if (resolvedName && resolvedName !== 'Desconhecido' && (!newStats[playerId].name || newStats[playerId].name === 'Desconhecido')) {
                        newStats[playerId].name = resolvedName;
                    }
                    const target = newStats[playerId];
                    Object.entries(statMap || {}).forEach(([statKey, value]) => {
                        if (statKey === 'name') return;
                        const prevVal = Number(target[statKey] || 0);
                        const addVal = Number(value || 0);
                        target[statKey] = prevVal + addVal;
                    });
                });
            }

            if (matchResult.score.teamA === matchResult.score.teamB) {
                teamA.forEach(p => {
                    const entry = ensureEntry(p);
                    if (entry) entry.draws = Number(entry.draws || 0) + 1;
                });
                teamB.forEach(p => {
                    const entry = ensureEntry(p);
                    if (entry) entry.draws = Number(entry.draws || 0) + 1;
                });
            } else {
                const winnerTeam = matchResult.score.teamA > matchResult.score.teamB ? teamA : teamB;
                const loserTeam = winnerTeam === teamA ? teamB : teamA;
                winnerTeam.forEach(p => {
                    const entry = ensureEntry(p);
                    if (entry) entry.wins = Number(entry.wins || 0) + 1;
                });
                loserTeam.forEach(p => {
                    const entry = ensureEntry(p);
                    if (entry) entry.losses = Number(entry.losses || 0) + 1;
                });
            }
            return newStats;
        });
        
        const benchIndex = Math.max(2, Number(numberOfTeams) || 2);

        // A substitution exchanges positions permanently for this session. Rotate the
        // current lineups, not historical lineups or empty placeholder slots.
        const currentLineups = allTeams.map(team => Array.isArray(team) ? [...team] : []);
        const bench = currentLineups[benchIndex] || [];
        const queue = getWaitingTeams({ allTeams: currentLineups, numberOfTeams, activeTeamIds });
        const rotationTeamA = currentLineups[activeTeamIds[0] ?? 0]?.length
            ? currentLineups[activeTeamIds[0] ?? 0]
            : matchResult.teams.teamA;
        const rotationTeamB = currentLineups[activeTeamIds[1] ?? 1]?.length
            ? currentLineups[activeTeamIds[1] ?? 1]
            : matchResult.teams.teamB;
        const winnerTeam = matchResult.score.teamA >= matchResult.score.teamB ? rotationTeamA : rotationTeamB;
        const loserTeam = winnerTeam === rotationTeamA ? rotationTeamB : rotationTeamA;
        const getTeamId = (team) => team.map(p => p?.id).sort().join('-');
        const sanitizeQueue = (list, playingA, playingB) => {
            const playingKeys = new Set([getTeamId(playingA), getTeamId(playingB)]);
            const seen = new Set();
            return list.filter(team => {
                if (!Array.isArray(team) || team.length === 0) return false;
                const id = getTeamId(team);
                if (!id || playingKeys.has(id) || seen.has(id)) return false;
                seen.add(id);
                return true;
            });
        };
        const winnerId = getTeamId(winnerTeam);
        const currentStreak = (winnerId === winnerStreak.teamId) ? winnerStreak.count + 1 : 1;
        const hasWaitingTeams = queue.length > 0;

        const rebuildWithQueue = (newA, newB, updatedQueue) => {
            const fixedSlotsAfterAB = Math.max(0, benchIndex - 2);
            const front = updatedQueue.slice(0, fixedSlotsAfterAB);
            while (front.length < fixedSlotsAfterAB) front.push([]);
            const rest = updatedQueue.slice(fixedSlotsAfterAB);
            return [newA, newB, ...front, bench, ...rest].filter(Array.isArray);
        };

        setActiveTeamIds([0, 1]);
        if (!hasWaitingTeams) {
            setAllTeams(rebuildWithQueue(winnerTeam, loserTeam, []));
            setWinnerStreak(matchResult.score.teamA === matchResult.score.teamB ? { teamId: null, count: 0 } : { teamId: winnerId, count: currentStreak });
            setStep('post_game');
            endingMatchRef.current = false;
            return;
        }

        if (matchResult.score.teamA === matchResult.score.teamB) {
            if (tieBreakerRule === 'bothExit') {
                const nextTeams = queue.splice(0, 2);
                const nextA = nextTeams[0] || rotationTeamA;
                const nextB = nextTeams[1] || rotationTeamB;
                const updatedQueue = sanitizeQueue([...queue, rotationTeamA, rotationTeamB], nextA, nextB);
                setAllTeams(rebuildWithQueue(nextA, nextB, updatedQueue));
                setWinnerStreak({ teamId: null, count: 0 });
            } else if (tieBreakerRule === 'challengerStaysOnDraw') {
                const nextChallenger = queue.shift();
                const nextA = rotationTeamB;
                const nextB = nextChallenger || rotationTeamA;
                const updatedQueue = sanitizeQueue([...queue, rotationTeamA], nextA, nextB);
                setAllTeams(rebuildWithQueue(nextA, nextB, updatedQueue));
                setWinnerStreak({ teamId: getTeamId(rotationTeamB), count: 1 });
            } else {
                const nextChallenger = queue.shift();
                const nextA = rotationTeamA;
                const nextB = nextChallenger || rotationTeamB;
                const updatedQueue = sanitizeQueue([...queue, rotationTeamB], nextA, nextB);
                setAllTeams(rebuildWithQueue(nextA, nextB, updatedQueue));
            }
        } else if (streakLimit > 0 && currentStreak >= streakLimit) {
            const nextTeams = queue.splice(0, 2);
            const nextA = nextTeams[0] || winnerTeam;
            const nextB = nextTeams[1] || loserTeam;
            const updatedQueue = sanitizeQueue([...queue, winnerTeam, loserTeam], nextA, nextB);
            setAllTeams(rebuildWithQueue(nextA, nextB, updatedQueue));
            setWinnerStreak({ teamId: null, count: 0 });
        } else {
            const nextChallenger = queue.length > 0 ? queue.shift() : null;
            const nextA = winnerTeam;
            const nextB = nextChallenger || loserTeam;
            const updatedQueue = sanitizeQueue([...queue, loserTeam], nextA, nextB);
            setAllTeams(rebuildWithQueue(nextA, nextB, updatedQueue));
            setWinnerStreak({ teamId: winnerId, count: currentStreak });
        }
        setStep('post_game');
        endingMatchRef.current = false;
    };

    const handleForceEndSession = async () => {
        if (endingMatchRef.current || step!=="post_game" || !matchHistory.length) return;
        endingMatchRef.current = true;
        const sessionData = {
            groupId,
            players: [...new Set(matchHistory.flatMap(match => [...(match.teams?.teamA || []),...(match.teams?.teamB || [])].map(p=>p.id).filter(Boolean)))],
            ...(scheduledEventId.current ? {scheduledEventId: scheduledEventId.current} : {}),
            matches: matchHistory,
            matchIds: matchHistory.map(m => m.id).filter(Boolean),
            stats: sessionPlayerStats,
            notes: sessionNotes,
            endedAt: new Date().toISOString(),
        };
        try {
            const saved = await onSessionEnd(sessionData);
            if (!saved?.id) throw new Error('Noite não confirmada.');
        } catch (error) {
            console.error('Falha ao encerrar noite de pelada:', error);
            showAppAlert('Não foi possível salvar a noite. Os dados continuam disponíveis para tentar novamente.');
            endingMatchRef.current = false;
            return;
        }
        endingMatchRef.current = false;
        setSessionNotes("");
        setAllTeams([]);
        setMatchHistory([]);
        setSessionPlayerStats({});
        setWinnerStreak({teamId:null,count:0});
        scheduledEventId.current=null;
        setArrivalPlayerIds([]);
        setReservePriorityIds([]);
        clearMatchFlowStorage(groupId);
        clearLiveMatchState(groupId);
        if (liveMatchId) {
            matchApi.removeLiveMatch({ groupId, matchId: liveMatchId }).catch(() => {});
        }
        setLiveMatchId(null);
        setActiveTeamIds([0, 1]);
        setStep('config');
    };

    const handleStartNextMatch = () => {
        if(endingMatchRef.current||!["pre_game","post_game"].includes(step))return;
        const {teamA,teamB}=getPlayingTeams({allTeams,numberOfTeams,activeTeamIds});
        if(!teamA.length||!teamB.length)return;
        clearLiveMatchState(groupId);
        setLiveMatchId(createLiveMatchId(groupId));
        setActiveTeamIds([0, 1]);
        setStep('in_game');
    };
    
    const handleMovePlayer = (playerToMove, fromTeamIndex, toTeamIndex) => {
        setAllTeams(currentTeams => {
            const nextState = movePlayerToTeam({
                matchState: {
                    allTeams: currentTeams,
                    numberOfTeams,
                    activeTeamIds,
                },
                playerId: playerToMove.id,
                targetTeamId: toTeamIndex,
            });
            return nextState.allTeams;
        });
    };

    const handleRemovePlayer = (playerToRemove) => {
        setAllTeams(currentTeams => {
            const nextState = movePlayerToBench({
                matchState: {
                    allTeams: currentTeams,
                    numberOfTeams,
                    activeTeamIds,
                },
                playerId: playerToRemove.id,
            });
            return nextState.allTeams;
        });
    };

    const handleSetPlayingTeam = (teamRole, indexToSet) => {
        setAllTeams(currentTeams => {
            const newTeams = [...currentTeams];
            const targetIndex = teamRole === 'A' ? 0 : 1;
            [newTeams[targetIndex], newTeams[indexToSet]] = [newTeams[indexToSet], newTeams[targetIndex]];
            return newTeams;
        });
    };

    const handleReorderQueue = (indexInWaitingQueue, direction) => {
        setAllTeams(currentTeams => reorderWaitingTeams({ allTeams: currentTeams, numberOfTeams, activeTeamIds }, indexInWaitingQueue, direction));
    };
    const renderTeamCard = (team, teamIndex) => {
        const teamLetter = String.fromCharCode(65 + teamIndex);
        const fixedTeamOptions = getFixedTeamOptions({ allTeams, numberOfTeams });
        const teamLabel = fixedTeamOptions.find((option) => option.index === teamIndex)?.label || `Time ${teamLetter}`;
        return (
            <div className="rdp-team-card">
                <h3 className="rdp-team-card-title"><span>{teamLetter}</span>{tr(teamLabel)}<small>{team.filter(Boolean).length}</small></h3>
                <ul className="space-y-2">
                    {team.filter(p => p).map(p => {
                        const avatar = p.photoURL || p.avatarURL || null;
                        const initials = p.name ? p.name.split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase() : '?';
                        return (
                            <li key={p.id} className="rdp-team-player flex justify-between items-center gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                    <div className="h-8 w-8 rounded-full overflow-hidden bg-gray-700 flex items-center justify-center text-xs font-bold">
                                        {avatar ? (
                                            <img src={avatar} alt={p.name} className="h-full w-full object-cover" />
                                        ) : (
                                            <span>{initials}</span>
                                        )}
                                    </div>
                                    <span className="truncate">{p.name}</span>
                                </div>
                                {isEditModeActive && (
                                    <div className="flex items-center gap-2">
                                        <select value={teamIndex} onChange={(e) => handleMovePlayer(p, teamIndex, parseInt(e.target.value))} className="bg-gray-700 text-white text-xs rounded p-1 border-0">
                                            {fixedTeamOptions.map((option) => (
                                                <option key={option.index} value={option.index}>{tr(option.label)}</option>
                                            ))}
                                        </select>
                                        <button onClick={() => handleRemovePlayer(p, teamIndex)} className="text-red-500 hover:text-red-400 p-1"><LucideX size={14} /></button>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
                {isEditModeActive && teamIndex > 1 && (
                    <div className="flex justify-center gap-2 mt-3">
                        <button onClick={() => handleSetPlayingTeam('A', teamIndex)} className="text-xs bg-gray-700 hover:bg-yellow-400 hover:text-black py-1 px-2 rounded">{tr("Definir como Time A")}</button>
                        <button onClick={() => handleSetPlayingTeam('B', teamIndex)} className="text-xs bg-gray-700 hover:bg-yellow-400 hover:text-black py-1 px-2 rounded">{tr("Definir como Time B")}</button>
                    </div>
                )}
            </div>
        );
    };
    
    if (step === 'in_game') {
        return <ActiveMatch key={liveMatchId || "live-default"} visible={visible} 
            teams={allTeams}
            reservePriorityIds={setupMode==='arrival'?reservePriorityIds:undefined}
            numberOfTeams={numberOfTeams}
            activeTeamIds={activeTeamIds}
            onMatchEnd={handleSingleMatchEnd}
            onTeamsChange={updateLiveTeams}
            onActiveTeamIdsChange={setActiveTeamIds}
            groupId={groupId}
            matchId={liveMatchId || 'live-default'}
            currentUserId={currentUserId}
            availablePlayers={players}
            initialDurationSec={Math.max(1, Number(matchDurationMin) || 10) * 60}
            notes={sessionNotes} onNotesChange={setSessionNotes}
            t={t}
        />
    }

    if (step === 'manual_setup') {
        return (
            <ManualSetupView
                availablePlayersForSetup={availablePlayersForSetup}
                numberOfTeams={numberOfTeams}
                playersPerTeam={playersPerTeam}
                teams={allTeams}
                onChangeTeams={setAllTeams}
                onConfirm={handleConfirmManualTeams}
                onBack={handleCancelManualSetup}
                t={t}
            />
        );
    }

    if (step === 'pre_game' || step === 'post_game') {
        const activeTeamOptions = getActiveTeamOptions({ allTeams, numberOfTeams, activeTeamIds });
        const { teamA, teamB } = getPlayingTeams({ allTeams, numberOfTeams, activeTeamIds });
        const benchIndex = Math.max(2, Number(numberOfTeams) || 2);
        const waitingTeamEntries = getOutsideTeamEntries({ allTeams, numberOfTeams, activeTeamIds });
        const benchPlayers = getBenchQueue({ allTeams, numberOfTeams, activeTeamIds, reservePriorityIds:setupMode==='arrival'?reservePriorityIds:undefined });

        const sessionPlayers = (players || []).filter(p => p && selectedPlayerIds.has(p.id));
        return (
            <>
                <PrePostGameView
                    step={step}
                    teamA={teamA}
                    teamB={teamB}
                    allTeams={allTeams}
                    benchIndex={benchIndex}
                    benchPlayers={benchPlayers}
                    prioritizeArrival={setupMode==='arrival'}
                    benchPreferenceIds={benchPreferenceIds}
                    waitingTeamEntries={waitingTeamEntries}
                    activeTeamOptions={activeTeamOptions}
                    matchHistory={matchHistory}
                    isEditModeActive={isEditModeActive}
                    showBenchPanel={showBenchPanel}
                    notes={sessionNotes}
                    onNotesChange={setSessionNotes}
                    onToggleEditMode={handleToggleEditMode}
                    onToggleBenchPanel={handleToggleBenchPanel}
                    onOpenBenchConfig={() => setIsBenchConfigOpen(true)}
                    onAddFromBenchToTeam={handleAddFromBenchToTeam}
                    onReorderQueue={handleReorderQueue}
                    onStartNextMatch={handleStartNextMatch}
                    onForceEndSession={handleForceEndSession}
                    onBackToConfig={handleBackToConfig}
                    renderTeamCard={renderTeamCard}
                    t={t}
                />
                <BenchConfigModal
                    isOpen={isBenchConfigOpen}
                    onClose={() => setIsBenchConfigOpen(false)}
                    players={sessionPlayers}
                    benchIds={benchPreferenceIds}
                    onSave={handleBenchPreferenceSave}
                    t={t}
                />
            </>
        );
    }
    return (
        <MatchConfigView
            players={players}
            selectedPlayerIds={selectedPlayerIds}
            arrivalPlayerIds={arrivalPlayerIds}
            scheduledArrival={Boolean(scheduledEventId.current)}
            setupMode={setupMode}
            onSetupModeChange={setSetupMode}
            numberOfTeams={numberOfTeams}
            onChangeNumberOfTeams={setNumberOfTeams}
            drawType={drawType}
            onChangeDrawType={setDrawType}
            matchDurationMin={matchDurationMin}
            onChangeMatchDuration={setMatchDurationMin}
            playersPerTeam={playersPerTeam}
            onChangePlayersPerTeam={setPlayersPerTeam}
            onTogglePlayer={handlePlayerToggle}
            onProceed={handleProceedToSetup}
            t={t}
        />
    );
}

export default MatchFlow;
