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

    return statsRepository.runMatchProgressionTransaction({
        groupId: data.groupId, matchId: data.matchId, uid: auth.uid,
        compute: (record, teamKey, match, playerId, local) => {
            if (hasProcessedMatch(record, data.matchId)) return null;
            const result = processMatchPlayerRecord({
                playerRecord: record, role: determineRole(record), teamKey,
                matchStats: getMatchStats(match.playerStats?.[playerId]),
                scoreA: Number(match.score?.teamA || 0), scoreB: Number(match.score?.teamB || 0),
            });
            if (!result?.changed) return null;
            result.progression = markMatchProcessed(result.progression, data.matchId);
            if (local) {
                const history = Array.isArray(record.progression?.overallHistory) ? record.progression.overallHistory : [];
                result.progression.overallHistory = [...history.filter(item => item.matchId !== data.matchId), {
                    matchId: data.matchId, recordedAt: new Date().toISOString(),
                    before: calculateOverall(record.selfOverall || {}), after: calculateOverall(result.skills),
                }].slice(-100);
            }
            return {selfOverall:result.skills, progression:result.progression};
        },
    });
};

const adjustMatchContribution=({record,entry,teamKey,playerId,match,matchId,deleted})=>{
    const corrected=deleted?entry.before:processMatchPlayerRecord({
        playerRecord:{selfOverall:entry.before,progression:{matchesPlayed:0}},
        role:determineRole(entry),teamKey,matchStats:getMatchStats(match.playerStats?.[playerId]),
        scoreA:Number(match.score?.teamA||0),scoreB:Number(match.score?.teamB||0),
    }).skills;
    // Adjust only this match's contribution, preserving later independent activity.
    const skills=cloneSkills(record.selfOverall);
    const effective={...(entry.effectiveContribution||{})};
    for(const key of new Set([...Object.keys(entry.before),...Object.keys(entry.after),...Object.keys(corrected)])){
        const previously=effective[key]??(Number(entry.after[key]??0)-Number(entry.before[key]??0));
        const desired=Number(corrected[key]??0)-Number(entry.before[key]??0);
        const current=Number(skills[key]??0);
        if(desired!==previously)applyDelta(skills,key,desired-previously);
        effective[key]=Math.round((previously+Number(skills[key]??0)-current)*100)/100;
    }
    const progression={...(record.progression||{})};
    if(deleted){
        progression.matchesPlayed=Math.max(0,Number(progression.matchesPlayed||0)-1);
        if(Array.isArray(progression.processedMatchIds))progression.processedMatchIds=progression.processedMatchIds.filter(id=>id!==matchId);
    }
    if(Array.isArray(progression.overallHistory))progression.overallHistory=deleted
        ?progression.overallHistory.filter(x=>x.matchId!==matchId)
        :progression.overallHistory.map(x=>x.matchId===matchId?{...x,after:calculateOverall(corrected)}:x);
    return {entry:{...entry,after:corrected,effectiveContribution:effective},update:{selfOverall:skills,progression}};
};
const correctMatch=({data,auth,patch,deleted=false})=>statsRepository.runMatchCorrectionTransaction({
    groupId:data.groupId,matchId:data.matchId,uid:auth.uid,expectedRevision:data.expectedRevision,
    patch,deleted,adjust:adjustMatchContribution,
});

const applyRatingPenalties = async ({ data, auth }) => {
    if (!validateRatingPenaltiesPayload(data)) {
        throw new HttpsError('invalid-argument', 'Missing rating penalties payload.');
    }

    await ensureGroupAccess({ groupId: data.groupId, uid: auth.uid });

    return statsRepository.runRatingPenaltiesTransaction({
        groupId:data.groupId,sessionId:data.sessionId,uid:auth.uid,
        compute:(groupPlayer,globalPlayer,rating)=>{
        const role = determineRole(groupPlayer);
        const overall = calculateOverall(groupPlayer.selfOverall || {});
        const randomInstructions = getRandomPenaltyInstructions(overall, rating);
        const applyLowRatingPenalty = rating < 2 && overall >= 50;
        if (!applyLowRatingPenalty && randomInstructions.length === 0) return null;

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

        if (deterministicAdjustments.length === 0 && randomAdjustments.length === 0) return null;


        let global=null;
        if(globalPlayer){
            const globalSkills=cloneSkills(globalPlayer.selfOverall);
            deterministicAdjustments.forEach(({key,amount})=>applyDelta(globalSkills,key,-amount));
            randomAdjustments.forEach(({key,amount})=>applyDelta(globalSkills,key,-amount));
            global={selfOverall:globalSkills};
        }
        return {local:{selfOverall:groupSkills},global};
        },
    });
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

    const globalPlayer = await statsRepository.getVerifiedGlobalPlayer({ groupId:data.groupId, playerId: data.playerId });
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
    correctMatch,
    // Exported for unit testing pure logic only; not part of the callable surface.
    _internal: {
        hasProcessedMatch,
        markMatchProcessed,
        processMatchPlayerRecord,
        determineRole,
        adjustMatchContribution,
    },
};
