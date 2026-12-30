const { HttpsError } = require('firebase-functions/v2/https');

const matchRepository = require('./match.repository');
const {correctMatch}=require('../stats/stats.service');
const { denormalizeLiveMatchFromFirestore } = require('./match.live-state');
const { validateEditMatchPayload, validateMatchPayload } = require('./match.validators');

const LINE_SKILLS = { finalizacao: 50, drible: 50, velocidade: 50, folego: 50, passe: 50, desarme: 50 };
const GK_SKILLS = { reflexo: 50, posicionamento: 50, lancamento: 50, folego: 50, reposicao: 50, habilidade: 50, impulsao: 50 };

const getPlayerId = (player) => {
    const value = player?.id ?? player?.playerId ?? null;
    return value == null ? null : String(value);
};

const sanitizePlayer = (player) => {
    const playerId = getPlayerId(player);
    if (!player || !playerId) return null;
    return { ...player, id: playerId };
};

const sanitizeTeams = (teams = []) => (
    (Array.isArray(teams) ? teams : []).map((team) => {
        const seen = new Set();
        return (Array.isArray(team) ? team : []).reduce((accumulator, player) => {
            const normalizedPlayer = sanitizePlayer(player);
            if (!normalizedPlayer?.id || seen.has(normalizedPlayer.id)) return accumulator;
            seen.add(normalizedPlayer.id);
            return [...accumulator, normalizedPlayer];
        }, []);
    })
);

const getBenchIndex = (numberOfTeams = 2) => Math.max(2, Number(numberOfTeams) || 2);
const normalizeActiveTeamIds = (activeTeamIds, numberOfTeams = 2) => {
    const totalTeams = Math.max(2, Number(numberOfTeams) || 2);
    const normalized = (Array.isArray(activeTeamIds) ? activeTeamIds : [])
        .map((teamIndex) => Number(teamIndex))
        .filter((teamIndex, index, source) => (
            Number.isInteger(teamIndex)
            && teamIndex >= 0
            && teamIndex < totalTeams
            && source.indexOf(teamIndex) === index
        ));

    if (normalized.length >= 2) return normalized.slice(0, 2);
    return [0, 1].filter((teamIndex) => teamIndex < totalTeams);
};

const cloneTeams = (teams = []) => sanitizeTeams(teams).map((team) => [...team]);

const exchangePlayerSlots = (teams, first, second) => {
    const nextTeams = cloneTeams(teams);
    nextTeams[first.teamIndex][first.playerIndex] = second.player;
    nextTeams[second.teamIndex][second.playerIndex] = first.player;
    return nextTeams;
};

const findPlayerLocation = (teams = [], playerId) => {
    const normalizedPlayerId = String(playerId);

    for (let teamIndex = 0; teamIndex < teams.length; teamIndex += 1) {
        const team = Array.isArray(teams[teamIndex]) ? teams[teamIndex] : [];
        for (let playerIndex = 0; playerIndex < team.length; playerIndex += 1) {
            const player = team[playerIndex];
            if (player?.id === normalizedPlayerId) {
                return { teamIndex, playerIndex, player };
            }
        }
    }

    return null;
};

const removePlayerFromTeams = (teams = [], playerId) => (
    cloneTeams(teams).map((team) => team.filter((player) => player.id !== String(playerId)))
);

const normalizeLatePlayerTarget = (numberOfTeams, targetIndex) => {
    const benchIndex = getBenchIndex(numberOfTeams);
    if (Number.isInteger(targetIndex) && targetIndex >= 0 && (targetIndex < numberOfTeams || targetIndex === benchIndex)) {
        return targetIndex;
    }
    return benchIndex;
};

const buildTargetLabel = (index, numberOfTeams) => {
    const benchIndex = getBenchIndex(numberOfTeams);
    if (index === 0) return 'Time A';
    if (index === 1) return 'Time B';
    if (index === benchIndex) return 'Reservas';
    if (index < benchIndex) return `Time ${String.fromCharCode(65 + index)}`;
    return `Fila ${index - benchIndex}`;
};

const appendEvent = (timeline = [], event) => ([
    ...(Array.isArray(timeline) ? timeline : []),
    {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        ...event,
    },
]);

const countParticipants = (teams = []) => {
    const ids = new Set();
    sanitizeTeams(teams).forEach((team) => {
        team.forEach((player) => {
            if (player?.id) ids.add(player.id);
        });
    });
    return ids.size;
};

const ensureGroupAdmin = async ({ groupId, uid }) => {
    const group = await matchRepository.getGroup(groupId);
    if (!group) {
        throw new HttpsError('not-found', 'Group not found.');
    }

    const isOwner = group.createdBy === uid;
    const isAdmin = Array.isArray(group.members) && group.members.includes(uid) && Array.isArray(group.admins) && group.admins.includes(uid);
    if (!isOwner && !isAdmin) {
        throw new HttpsError('permission-denied', 'Only organizers can change this match.');
    }

    return group;
};

// Used only as a seed for the very first write of a live match (before it has ever
// been persisted to Firestore). Once a document exists, the transaction always reads
// the committed Firestore copy instead, so this client-supplied snapshot can never
// clobber changes another concurrent call already committed.
const resolveFallbackLiveState = ({ liveMatchState }) => {
    if (liveMatchState && typeof liveMatchState === 'object') {
        return denormalizeLiveMatchFromFirestore(liveMatchState);
    }
    return null;
};

const resolveLiveStateForUpdate = (currentLiveMatch, data) => {
    const liveState = currentLiveMatch || resolveFallbackLiveState(data);
    if (!liveState) {
        throw new HttpsError('not-found', 'Live match not found.');
    }
    return liveState;
};

// Stats and scores are counts of things that happened in a match: they can never be
// negative, no matter what a (possibly buggy or malicious) client sends.
const nonNegativeInt = (value) => Math.max(0, Math.round(Number(value) || 0));

const participantIds = (match = {}) => {
    const ids = new Set(['teamA','teamB'].flatMap(team => (match.teams?.[team] || []).map(getPlayerId)).filter(Boolean));
    for (const event of match.events || []) {
        if (event.type === 'substitution' && ['teamA','teamB'].includes(event.teamKey)) {
            [event.playerInId,event.playerOutId].filter(Boolean).forEach(id => ids.add(String(id)));
        } else if (event.type === 'teamSwap') {
            [event.playerAId,event.playerBId].filter(Boolean).forEach(id => ids.add(String(id)));
        }
    }
    return ids;
};
const normalizePlayerStats = (playerStats = {}, match = {}) => Object.fromEntries(
    Object.entries(playerStats || {}).filter(([id]) => { const allowed = participantIds(match); return allowed.size === 0 || allowed.has(String(id)); }).map(([playerId, stats]) => ([
        String(playerId),
        {
            goals: nonNegativeInt(stats?.goals),
            ownGoals: nonNegativeInt(stats?.ownGoals),
            assists: nonNegativeInt(stats?.assists),
            dribbles: nonNegativeInt(stats?.dribbles),
            tackles: nonNegativeInt(stats?.tackles),
            saves: nonNegativeInt(stats?.saves),
            failures: nonNegativeInt(stats?.failures),
            yellowCards: nonNegativeInt(stats?.yellowCards),
            redCards: nonNegativeInt(stats?.redCards),
        },
    ])),
);

const deriveScoreFromStats = ({ teams = {}, playerStats = {} }) => {
    const score = { teamA: 0, teamB: 0 };
    (teams.teamA || []).forEach((player) => {
        const stats = playerStats[player.id] || {};
        score.teamA += Number(stats.goals || 0);
        score.teamB += Number(stats.ownGoals || 0);
    });
    (teams.teamB || []).forEach((player) => {
        const stats = playerStats[player.id] || {};
        score.teamB += Number(stats.goals || 0);
        score.teamA += Number(stats.ownGoals || 0);
    });
    return { teamA: nonNegativeInt(score.teamA), teamB: nonNegativeInt(score.teamB) };
};

const deriveResultsPerPlayer = (teams = {}, score = {}) => {
    const winner = score.teamA === score.teamB ? null : (score.teamA > score.teamB ? 'teamA' : 'teamB');
    return Object.fromEntries(['teamA','teamB'].flatMap(team => (teams[team] || []).filter(player => player?.id != null).map(player => [String(player.id), winner ? (winner === team ? 'win' : 'loss') : 'draw'])));
};
const buildQuickPlayerPayload = (playerData = {}) => {
    const isGoalkeeper = playerData.position === 'Goleiro';
    return {
        age: Number(playerData.age || 18),
        position: isGoalkeeper ? 'Goleiro' : 'Linha',
        detailedPosition: isGoalkeeper ? null : (playerData.detailedPosition || 'Meio-Campo'),
        preferredFoot: playerData.preferredFoot || 'Direita',
        preferredSide: playerData.preferredSide || 'Qualquer',
        name: String(playerData.name || '').trim(),
        selfOverall: playerData.selfOverall || (isGoalkeeper ? GK_SKILLS : LINE_SKILLS),
        progression: playerData.progression || { matchesPlayed: 0 },
    };
};

const getActiveSlotKey = (activeTeamIds = [], teamIndex) => (
    activeTeamIds[0] === teamIndex ? 'teamA' : 'teamB'
);

const substitutePlayer = async ({ data, auth }) => {
    if (!validateMatchPayload(data) || !data.matchId || !data.fromPlayerId || !data.toPlayerId) {
        throw new HttpsError('invalid-argument', 'Missing substitution payload.');
    }

    await ensureGroupAdmin({ groupId: data.groupId, uid: auth.uid });

    const transactionResult = await matchRepository.runLiveMatchTransaction({
        groupId: data.groupId,
        matchId: data.matchId,
        expectedRevision: data.liveMatchState?.revision ?? null,
        updater: async (currentLiveMatch) => {
            const liveState = resolveLiveStateForUpdate(currentLiveMatch, data);
            const teams = cloneTeams(liveState.allTeams || liveState.teams || []);
            const activeTeamIds = normalizeActiveTeamIds(liveState.activeTeamIds, liveState.numberOfTeams);
            const fromLocation = findPlayerLocation(teams, data.fromPlayerId);
            const toLocation = findPlayerLocation(teams, data.toPlayerId);
            const availableOutsideIds = new Set(
                teams
                    .flatMap((team, teamIndex) => (activeTeamIds.includes(teamIndex) ? [] : (team || [])))
                    .map((player) => player?.id)
                    .filter(Boolean)
            );

            if (!fromLocation || !activeTeamIds.includes(fromLocation.teamIndex)) {
                throw new HttpsError('failed-precondition', 'The outgoing player must be in an active team.');
            }

            if (!toLocation || activeTeamIds.includes(toLocation.teamIndex) || !availableOutsideIds.has(String(data.toPlayerId))) {
                throw new HttpsError('failed-precondition', 'The incoming player must come from the outside queue.');
            }

            const nextTeams = exchangePlayerSlots(teams, fromLocation, toLocation);

            const nextLiveState = {
                ...liveState,
                activeTeamIds,
                allTeams: nextTeams,
                participantsCount: countParticipants(nextTeams),
                eventTimeline: appendEvent(liveState.eventTimeline, {
                    type: 'substitution',
                    minute: Number(data.minute || 0),
                    teamKey: getActiveSlotKey(activeTeamIds, fromLocation.teamIndex),
                    sourceTeamIndex: toLocation.teamIndex,
                    playerOutId: String(data.fromPlayerId),
                    playerInId: String(data.toPlayerId),
                    playerOutName: fromLocation.player.name || 'Jogador',
                    playerInName: toLocation.player.name || 'Jogador',
                }),
            };

            return { nextLiveState, result: { ok: true } };
        },
    });

    return transactionResult;
};

const swapPlayersBetweenTeams = async ({ data, auth }) => {
    if (!validateMatchPayload(data) || !data.matchId || !data.playerAId || !data.playerBId) {
        throw new HttpsError('invalid-argument', 'Missing team swap payload.');
    }

    await ensureGroupAdmin({ groupId: data.groupId, uid: auth.uid });

    const transactionResult = await matchRepository.runLiveMatchTransaction({
        groupId: data.groupId,
        matchId: data.matchId,
        expectedRevision: data.liveMatchState?.revision ?? null,
        updater: async (currentLiveMatch) => {
            const liveState = resolveLiveStateForUpdate(currentLiveMatch, data);
            const teams = cloneTeams(liveState.allTeams || liveState.teams || []);
            const activeTeamIds = normalizeActiveTeamIds(liveState.activeTeamIds, liveState.numberOfTeams);
            const playerALocation = findPlayerLocation(teams, data.playerAId);
            const playerBLocation = findPlayerLocation(teams, data.playerBId);

            if (!playerALocation || !playerBLocation) {
                throw new HttpsError('failed-precondition', 'Players not found in live match.');
            }

            if (!activeTeamIds.includes(playerALocation.teamIndex) || !activeTeamIds.includes(playerBLocation.teamIndex)) {
                throw new HttpsError('failed-precondition', 'Only active players can be swapped between teams.');
            }

            if (playerALocation.teamIndex === playerBLocation.teamIndex) {
                throw new HttpsError('failed-precondition', 'Players must belong to different teams to be swapped.');
            }

            const nextTeams = exchangePlayerSlots(teams, playerALocation, playerBLocation);

            const nextLiveState = {
                ...liveState,
                activeTeamIds,
                allTeams: nextTeams,
                participantsCount: countParticipants(nextTeams),
                eventTimeline: appendEvent(liveState.eventTimeline, {
                    type: 'teamSwap',
                    minute: Number(data.minute || 0),
                    playerAId: String(data.playerAId),
                    playerBId: String(data.playerBId),
                    playerAName: playerALocation.player.name || 'Jogador',
                    playerBName: playerBLocation.player.name || 'Jogador',
                    teamAKey: getActiveSlotKey(activeTeamIds, playerALocation.teamIndex),
                    teamBKey: getActiveSlotKey(activeTeamIds, playerBLocation.teamIndex),
                }),
            };

            return { nextLiveState, result: { ok: true } };
        },
    });

    return transactionResult;
};

const addLatePlayer = async ({ data, auth }) => {
    if (!validateMatchPayload(data) || !data.matchId) {
        throw new HttpsError('invalid-argument', 'Missing late player payload.');
    }

    await ensureGroupAdmin({ groupId: data.groupId, uid: auth.uid });

    let player = null;
    if (data.playerId) {
        player = await matchRepository.getGroupPlayer({ groupId: data.groupId, playerId: String(data.playerId) });
    } else if (data.playerData?.id) {
        player = await matchRepository.getGroupPlayer({groupId:data.groupId,playerId:String(data.playerData.id)});
    } else if (data.playerData?.name) {
        player = await matchRepository.createGroupPlayer({
            groupId: data.groupId,
            userId: auth.uid,
            playerData: buildQuickPlayerPayload(data.playerData),
        });
    }

    if (!player?.id) {
        throw new HttpsError('failed-precondition', 'Player could not be resolved.');
    }

    const transactionResult = await matchRepository.runLiveMatchTransaction({
        groupId: data.groupId,
        matchId: data.matchId,
        expectedRevision: data.liveMatchState?.revision ?? null,
        updater: async (currentLiveMatch) => {
            const liveState = resolveLiveStateForUpdate(currentLiveMatch, data);
            const activeTeamIds = normalizeActiveTeamIds(liveState.activeTeamIds, liveState.numberOfTeams);
            const targetIndex = normalizeLatePlayerTarget(liveState.numberOfTeams, data.targetIndex);
            const teams = removePlayerFromTeams(liveState.allTeams || liveState.teams || [], player.id);
            const benchIndex = getBenchIndex(liveState.numberOfTeams);
            while (teams.length <= benchIndex) teams.push([]);

            const nextTeams = cloneTeams(teams);
            if (!(nextTeams[targetIndex] || []).some((teamPlayer) => teamPlayer.id === player.id)) {
                nextTeams[targetIndex] = [...(nextTeams[targetIndex] || []), player];
            }

            const nextLiveState = {
                ...liveState,
                activeTeamIds,
                allTeams: nextTeams,
                participantsCount: countParticipants(nextTeams),
                playerStats: {
                    ...(liveState.playerStats || {}),
                    [player.id]: {
                        ...(liveState.playerStats?.[player.id] || {}),
                        goals: Number(liveState.playerStats?.[player.id]?.goals || 0),
                        assists: Number(liveState.playerStats?.[player.id]?.assists || 0),
                        dribbles: Number(liveState.playerStats?.[player.id]?.dribbles || 0),
                        tackles: Number(liveState.playerStats?.[player.id]?.tackles || 0),
                        saves: Number(liveState.playerStats?.[player.id]?.saves || 0),
                        failures: Number(liveState.playerStats?.[player.id]?.failures || 0),
                        yellowCards: Number(liveState.playerStats?.[player.id]?.yellowCards || 0),
                        redCards: Number(liveState.playerStats?.[player.id]?.redCards || 0),
                    },
                },
                eventTimeline: appendEvent(liveState.eventTimeline, {
                    type: 'latePlayer',
                    minute: Number(data.minute || 0),
                    targetIndex,
                    playerId: player.id,
                    playerName: player.name || 'Jogador',
                    targetLabel: buildTargetLabel(targetIndex, liveState.numberOfTeams),
                }),
            };

            return { nextLiveState, result: { ok: true, player } };
        },
    });

    return transactionResult;
};

const finishMatch = async ({ data, auth }) => {
    if (!validateMatchPayload(data) || !data.matchId) {
        throw new HttpsError('invalid-argument', 'Missing finish payload.');
    }

    await ensureGroupAdmin({ groupId: data.groupId, uid: auth.uid });
    const matchData = data.matchData || data.liveMatchState;
    if (!matchData) {
        throw new HttpsError('invalid-argument', 'Missing match data to finish.');
    }

    const {expectedLiveRevision,...finalData}=matchData;
    const savedMatch = await matchRepository.finishMatchAtomic({
        expectedLiveRevision,
        groupId: data.groupId,
        matchId: data.matchId,
        payload: {
            ...finalData,
            playerStats: normalizePlayerStats(matchData.playerStats, matchData),
            editedBy: auth.uid,
            finishedAt: matchData.endedAt || new Date().toISOString(),
        },
    });

    return {
        ok: true,
        matchId: savedMatch.id,
        match: savedMatch,
    };
};

const editMatchStats = async ({ data, auth }) => {
    if (!validateEditMatchPayload(data)) {
        throw new HttpsError('invalid-argument', 'Missing edit payload.');
    }

    await ensureGroupAdmin({ groupId: data.groupId, uid: auth.uid });
    if(!Number.isInteger(data.expectedRevision)||data.expectedRevision<0)throw new HttpsError('invalid-argument','Revision required.');
    return correctMatch({data,auth,patch:existingMatch=>{
    const playerStats = normalizePlayerStats(data.playerStats || existingMatch.playerStats, existingMatch);
    const score = data.score
        ? { teamA: nonNegativeInt(data.score.teamA), teamB: nonNegativeInt(data.score.teamB) }
        : deriveScoreFromStats({ teams: existingMatch.teams || {}, playerStats });

    const payload = {
        playerStats,
        score,
        resultsPerPlayer: deriveResultsPerPlayer(existingMatch.teams || {}, score),
        cards: data.cards || existingMatch.cards || null,
        editedBy: auth.uid,
        updatedAt: new Date().toISOString(),
    };

    return payload;
    }});
};

const deleteMatch=async({data,auth})=>{
    if(!validateEditMatchPayload(data)||!Number.isInteger(data.expectedRevision)||data.expectedRevision<0)throw new HttpsError('invalid-argument','Invalid deletion.');
    await ensureGroupAdmin({groupId:data.groupId,uid:auth.uid});
    return correctMatch({data,auth,deleted:true});
};

module.exports = {
    substitutePlayer,
    swapPlayersBetweenTeams,
    addLatePlayer,
    finishMatch,
    editMatchStats,
    deleteMatch,
    // Exported for unit testing pure logic only; not part of the callable surface.
    _internal: {
        normalizePlayerStats,
        deriveScoreFromStats,
        deriveResultsPerPlayer,
        resolveLiveStateForUpdate,
        exchangePlayerSlots,
        findPlayerLocation,
    },
};
