const { HttpsError } = require('firebase-functions/v2/https');

const statsRepository = require('./stats.repository');
const {
    validateMatchProgressionPayload,
    validateRatingPenaltiesPayload,
    validateStatsPayload,
} = require('./stats.validators');
const { calculateOverall } = require('../../utils/calculateOverall');

const ROLE_MAP = {
    atacante: 'attacker',
    ponta: 'attacker',
    'meio-campo': 'midfielder',
    meiodocampo: 'midfielder',
    meiodo: 'midfielder',
    meio: 'midfielder',
    volante: 'midfielder',
    zagueiro: 'defender',
    lateral: 'defender',
};

const clamp = (value) => {
    if (!Number.isFinite(value)) return 1;
    const next = Math.round(value * 100) / 100;
    if (next < 1) return 1;
    if (next > 99) return 99;
    return next;
};

const normalize = (value) => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const ensureGroupAccess = async ({ groupId, uid, requireAdmin = false }) => {
    const group = await statsRepository.getGroup(groupId);
    if (!group) {
        throw new HttpsError('not-found', 'Group not found.');
    }

    const isOwner = group.createdBy === uid;
    const isAdmin = Array.isArray(group.members) && group.members.includes(uid) && Array.isArray(group.admins) && group.admins.includes(uid);
    const isMember = Array.isArray(group.members) && group.members.includes(uid);

    if (requireAdmin && !isOwner && !isAdmin) {
        throw new HttpsError('permission-denied', 'Only organizers can apply this change.');
    }

    if (!requireAdmin && !isOwner && !isAdmin && !isMember) {
        throw new HttpsError('permission-denied', 'Only group members can apply this change.');
    }

    return group;
};

const ensureSkill = (target, key) => {
    if (typeof target[key] !== 'number') target[key] = 0;
};

const applyDelta = (skills, key, delta) => {
    if (!delta) return;
    ensureSkill(skills, key);
    skills[key] = clamp(skills[key] + delta);
};

const determineRole = (player) => {
    if (normalize(player?.position) === 'goleiro') return 'goalkeeper';
    const detailed = normalize(player?.detailedPosition);
    return ROLE_MAP[detailed] || 'midfielder';
};

const getMatchStats = (stats = {}) => ({
    goals: Number(stats.goals || 0),
    assists: Number(stats.assists || 0),
    tackles: Number(stats.tackles || 0),
    saves: Number(stats.saves || 0),
    dribbles: Number(stats.dribbles || 0),
    failures: Number(stats.failures || 0),
});

const getRandomStatKey = (selfOverall) => {
    const candidates = Object.keys(selfOverall || {}).filter((key) => typeof selfOverall[key] === 'number');
    if (candidates.length === 0) return null;
    const index = Math.floor(Math.random() * candidates.length);
    return candidates[index];
};

const applyRoleGains = (role, matchStats, skills) => {
    const { goals = 0, assists = 0, tackles = 0, saves = 0, dribbles = 0 } = matchStats || {};

    if (role === 'goalkeeper') {
        if (saves > 0) {
            applyDelta(skills, 'impulsao', saves * 1);
            applyDelta(skills, 'reflexo', saves * 1);
        }
        if (assists > 0) {
            applyDelta(skills, 'lancamento', assists * 1);
            applyDelta(skills, 'reposicao', assists * 1);
        }
        if (goals > 0) applyDelta(skills, 'habilidade', goals * 1);
        if (tackles > 0) applyDelta(skills, 'posicionamento', tackles * 1);
        return;
    }

    if (goals > 0) applyDelta(skills, 'finalizacao', goals * 2);
    if (assists > 0) applyDelta(skills, 'passe', assists * 2);
    if (tackles > 0) applyDelta(skills, 'desarme', tackles * 2);
    if (dribbles > 0) {
        applyDelta(skills, 'drible', dribbles * 1);
        applyDelta(skills, 'velocidade', dribbles * 1);
    }
};

const applyRoleFailures = (role, failures, skills) => {
    if (!failures) return;
    if (role === 'goalkeeper') {
        applyDelta(skills, 'folego', -1 * failures);
        return;
    }
    applyDelta(skills, 'passe', -1 * failures);
};

const applyLossPenalty = (role, skills) => {
    if (role === 'goalkeeper') {
        applyDelta(skills, 'posicionamento', -1);
        applyDelta(skills, 'reflexo', -1);
        applyDelta(skills, 'impulsao', -1);
        return;
    }
    applyDelta(skills, 'finalizacao', -1);
    applyDelta(skills, 'passe', -1);
    applyDelta(skills, 'desarme', -1);
};

const applyMilestoneBonuses = (role, skills, winEarned, drawEarned) => {
    if (winEarned) {
        if (role === 'goalkeeper') {
            applyDelta(skills, 'posicionamento', 1);
            applyDelta(skills, 'reflexo', 1);
        } else {
            applyDelta(skills, 'passe', 0.5);
        }
    }
    if (drawEarned && role === 'goalkeeper') {
        applyDelta(skills, 'reposicao', 0.5);
    }
};

const applyRandomPenalty = (skills, count, amount = 1) => {
    const applied = [];
    for (let index = 0; index < count; index += 1) {
        const key = getRandomStatKey(skills);
        if (!key) break;
        applyDelta(skills, key, -amount);
        applied.push({ key, amount });
    }
    return applied;
};

const cloneSkills = (selfOverall = {}) => {
    const clone = {};
    Object.keys(selfOverall || {}).forEach((key) => {
        const value = Number(selfOverall[key]);
        clone[key] = Number.isFinite(value) ? value : 0;
    });
    return clone;
};

const needsUpdate = (original, updated) => {
    const originalKeys = Object.keys(original || {});
    const updatedKeys = Object.keys(updated || {});
    if (originalKeys.length !== updatedKeys.length) return true;
    return updatedKeys.some((key) => clamp(original[key]) !== clamp(updated[key]));
};

const processMatchPlayerRecord = ({ playerRecord, role, teamKey, matchStats, scoreA, scoreB }) => {
    if (!playerRecord) return null;
    const selfSkills = cloneSkills(playerRecord.selfOverall);
    const previousMatches = Number(playerRecord.progression?.matchesPlayed || 0);
    const newMatches = previousMatches + 1;

    applyRoleGains(role, matchStats, selfSkills);
    applyRoleFailures(role, matchStats.failures, selfSkills);

    const teamWon = (teamKey === 'teamA' && scoreA > scoreB) || (teamKey === 'teamB' && scoreB > scoreA);
    const teamLost = (teamKey === 'teamA' && scoreA < scoreB) || (teamKey === 'teamB' && scoreB < scoreA);
    const teamDraw = !teamLost && !teamWon;

    applyMilestoneBonuses(role, selfSkills, teamWon, teamDraw);
    if (teamLost) applyLossPenalty(role, selfSkills);

    const progression = { ...(playerRecord.progression || {}), matchesPlayed: newMatches };
    const changed = needsUpdate(playerRecord.selfOverall || {}, selfSkills) || newMatches !== previousMatches;

    return { skills: selfSkills, progression, changed };
};

// Cloud Function retries and accidental repeat calls must never apply the same
// match's skill deltas twice. We keep a bounded tail of matchIds already processed
// per player and skip re-applying a match whose id is already in it.
const MAX_TRACKED_MATCH_IDS = 200;

const hasProcessedMatch = (playerRecord, matchId) => (
    Boolean(matchId) && Array.isArray(playerRecord?.progression?.processedMatchIds)
    && playerRecord.progression.processedMatchIds.includes(matchId)
);

const markMatchProcessed = (progression, matchId) => {
    if (!matchId) return progression;
    const processedMatchIds = Array.isArray(progression.processedMatchIds) ? progression.processedMatchIds : [];
    return {
        ...progression,
        processedMatchIds: [...processedMatchIds, matchId].slice(-MAX_TRACKED_MATCH_IDS),
    };
};

const getRandomPenaltyInstructions = (overall, rating) => {
    const instructions = [];
    if (overall >= 60 && rating < 3) instructions.push({ count: 1, amount: 2 });
    if (overall >= 70 && rating < 4) instructions.push({ count: 1, amount: 2 });
    if (overall >= 80 && rating < 5) instructions.push({ count: 1, amount: 2 });
    return instructions;
};

const applyMatchProgression = async ({ data, auth }) => {
    if (!validateMatchProgressionPayload(data)) {
        throw new HttpsError('invalid-argument', 'Missing match progression payload.');
    }

    await ensureGroupAccess({ groupId: data.groupId, uid: auth.uid, requireAdmin: true });

    const { matchData } = data;
    const matchId = data.matchId || matchData?.id || null;
    if (!matchData?.teams) {
        return { ok: true, updatedPlayers: 0 };
    }

    const playerMap = new Map();
    const collectPlayers = (list = [], teamKey) => {
        (Array.isArray(list) ? list : []).forEach((player) => {
            if (player?.id) playerMap.set(player.id, { teamKey });
        });
    };

    collectPlayers(matchData.teams.teamA, 'teamA');
    collectPlayers(matchData.teams.teamB, 'teamB');
    if (playerMap.size === 0) return { ok: true, updatedPlayers: 0 };

    const scoreA = Number(matchData.score?.teamA || 0);
    const scoreB = Number(matchData.score?.teamB || 0);
    let updatedPlayers = 0;

    await Promise.all(Array.from(playerMap.entries()).map(async ([playerId, info]) => {
        const groupPlayer = await statsRepository.getGroupPlayer({ groupId: data.groupId, playerId });
        if (!groupPlayer) return;

        // A retried/duplicated call for a match already processed for this player must
        // be a no-op, otherwise the same goals/assists would inflate skills twice.
        if (hasProcessedMatch(groupPlayer, matchId)) return;

        const matchStats = getMatchStats(matchData.playerStats?.[playerId]);
        const groupRole = determineRole(groupPlayer);
        const groupResult = processMatchPlayerRecord({
            playerRecord: groupPlayer,
            role: groupRole,
            teamKey: info.teamKey,
            matchStats,
            scoreA,
            scoreB,
        });

        if (groupResult) {
            groupResult.progression = markMatchProcessed(groupResult.progression, matchId);
            if (matchId && groupResult.changed) {
                const history = Array.isArray(groupPlayer.progression?.overallHistory) ? groupPlayer.progression.overallHistory : [];
                groupResult.progression.overallHistory = [...history.filter(record => record.matchId !== matchId), {
                    matchId, recordedAt: new Date().toISOString(),
                    before: calculateOverall(groupPlayer.selfOverall || {}),
                    after: calculateOverall(groupResult.skills),
                }].slice(-100);
            }
        }

        if (groupResult?.changed) {
            await statsRepository.updateGroupPlayer({
                groupId: data.groupId,
                playerId,
                payload: {
                    selfOverall: groupResult.skills,
                    progression: groupResult.progression,
                },
            });
            updatedPlayers += 1;
        }

        const globalPlayer = await statsRepository.getGlobalPlayer({ playerId });
        if (!globalPlayer || hasProcessedMatch(globalPlayer, matchId)) return;

        const globalRole = determineRole(globalPlayer);
        const globalResult = processMatchPlayerRecord({
            playerRecord: globalPlayer,
            role: globalRole,
            teamKey: info.teamKey,
            matchStats,
            scoreA,
            scoreB,
        });

        if (globalResult?.changed) {
            await statsRepository.updateGlobalPlayer({
                playerId,
                payload: {
                    selfOverall: globalResult.skills,
                    progression: markMatchProcessed(globalResult.progression, matchId),
                },
            });
        }
    }));

    return { ok: true, updatedPlayers };
};

const applyRatingPenalties = async ({ data, auth }) => {
    if (!validateRatingPenaltiesPayload(data)) {
        throw new HttpsError('invalid-argument', 'Missing rating penalties payload.');
    }

    await ensureGroupAccess({ groupId: data.groupId, uid: auth.uid });

    const feedback = await statsRepository.getSessionFeedback({
        groupId: data.groupId,
        sessionId: data.sessionId,
        userId: auth.uid,
    });

    if (!feedback) {
        throw new HttpsError('failed-precondition', 'Feedback must be submitted before applying penalties.');
    }

    if (feedback.penaltiesAppliedAt) {
        return { ok: true, alreadyApplied: true, updatedPlayers: 0 };
    }

    const entries = Object.entries(feedback.ratings || {}).filter(([, value]) => Number.isFinite(Number(value)));
    if (entries.length === 0) {
        await statsRepository.markSessionFeedbackPenaltiesApplied({
            groupId: data.groupId,
            sessionId: data.sessionId,
            userId: auth.uid,
        });
        return { ok: true, updatedPlayers: 0 };
    }

    let updatedPlayers = 0;

    await Promise.all(entries.map(async ([playerId, ratingValue]) => {
        const rating = Number(ratingValue);
        const groupPlayer = await statsRepository.getGroupPlayer({ groupId: data.groupId, playerId });
        if (!groupPlayer) return;

        const role = determineRole(groupPlayer);
        const overall = calculateOverall(groupPlayer.selfOverall || {});
        const randomInstructions = getRandomPenaltyInstructions(overall, rating);
        const applyLowRatingPenalty = rating < 2 && overall >= 50;
        if (!applyLowRatingPenalty && randomInstructions.length === 0) return;

        const groupSkills = cloneSkills(groupPlayer.selfOverall);
        const deterministicAdjustments = [];
        const applyDeterministicPenalty = (key, amount) => {
            applyDelta(groupSkills, key, -amount);
            deterministicAdjustments.push({ key, amount });
        };

        if (applyLowRatingPenalty) {
            if (role === 'goalkeeper') {
                applyDeterministicPenalty('reposicao', 1);
                applyDeterministicPenalty('habilidade', 1);
                applyDeterministicPenalty('folego', 1);
            } else {
                applyDeterministicPenalty('drible', 1);
                applyDeterministicPenalty('velocidade', 1);
                applyDeterministicPenalty('folego', 1);
            }
        }

        const randomAdjustments = [];
        randomInstructions.forEach(({ count, amount }) => {
            randomAdjustments.push(...applyRandomPenalty(groupSkills, count, amount));
        });

        if (deterministicAdjustments.length === 0 && randomAdjustments.length === 0) return;

        await statsRepository.updateGroupPlayer({
            groupId: data.groupId,
            playerId,
            payload: { selfOverall: groupSkills },
        });
        updatedPlayers += 1;

        const globalPlayer = await statsRepository.getGlobalPlayer({ playerId });
        if (!globalPlayer) return;

        const globalSkills = cloneSkills(globalPlayer.selfOverall);
        deterministicAdjustments.forEach(({ key, amount }) => applyDelta(globalSkills, key, -amount));
        randomAdjustments.forEach(({ key, amount }) => applyDelta(globalSkills, key, -amount));
        await statsRepository.updateGlobalPlayer({
            playerId,
            payload: { selfOverall: globalSkills },
        });
    }));

    await statsRepository.markSessionFeedbackPenaltiesApplied({
        groupId: data.groupId,
        sessionId: data.sessionId,
        userId: auth.uid,
    });

    return { ok: true, updatedPlayers };
};

const recalculatePlayerOverall = async ({ data, auth }) => {
    if (!validateStatsPayload(data)) {
        throw new HttpsError('invalid-argument', 'Missing overall recalculation payload.');
    }

    await ensureGroupAccess({ groupId: data.groupId, uid: auth.uid, requireAdmin: true });

    const groupPlayer = await statsRepository.getGroupPlayer({
        groupId: data.groupId,
        playerId: data.playerId,
    });

    if (!groupPlayer) {
        throw new HttpsError('not-found', 'Player not found in group.');
    }

    const overallValue = calculateOverall(groupPlayer.selfOverall || {});
    const payload = {
        overallValue,
        overallUpdatedAt: new Date().toISOString(),
        overallUpdatedBy: auth.uid,
    };

    await statsRepository.updateGroupPlayer({
        groupId: data.groupId,
        playerId: data.playerId,
        payload,
    });

    const globalPlayer = await statsRepository.getGlobalPlayer({ playerId: data.playerId });
    if (globalPlayer) {
        await statsRepository.updateGlobalPlayer({
            playerId: data.playerId,
            payload,
        });
    }

    return {
        ok: true,
        groupId: data.groupId,
        playerId: data.playerId,
        overallValue,
    };
};

module.exports = {
    applyMatchProgression,
    applyRatingPenalties,
    recalculatePlayerOverall,
    // Exported for unit testing pure logic only; not part of the callable surface.
    _internal: {
        hasProcessedMatch,
        markMatchProcessed,
        processMatchPlayerRecord,
        determineRole,
    },
};
