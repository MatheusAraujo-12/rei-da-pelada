const applyMatchProgression = require('./callable/applyMatchProgression');
const applyRatingPenalties = require('./callable/applyRatingPenalties');
const addLatePlayer = require('./callable/addLatePlayer');
const editMatchStats = require('./callable/editMatchStats');
const deleteMatch=require('./callable/deleteMatch');
const finishMatch = require('./callable/finishMatch');
const recalculatePlayerOverall = require('./callable/recalculatePlayerOverall');
const substitutePlayer = require('./callable/substitutePlayer');
const swapPlayersBetweenTeams = require('./callable/swapPlayersBetweenTeams');
const agendaGeo = require('./callable/agendaGeo');
const submitPeerReview = require('./callable/submitPeerReview');

module.exports = {
    addLatePlayer,
    applyMatchProgression,
    applyRatingPenalties,
    editMatchStats,
    deleteMatch,
    finishMatch,
    recalculatePlayerOverall,
    substitutePlayer,
    swapPlayersBetweenTeams,
    agendaGeo,
    submitPeerReview,
};
