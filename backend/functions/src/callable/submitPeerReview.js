const {HttpsError}=require('firebase-functions/v2/https');
const {createProtectedCallable}=require('../services/callableFactory');
const {isSafeDocumentId,isPlainObject}=require('../utils/validators');
const repo=require('../modules/stats/stats.repository');
const allowed=new Set(['finalizacao','drible','velocidade','folego','passe','desarme','reflexo','posicionamento','lancamento','reposicao','habilidade','impulsao']);
const submit=async({data,auth})=>{
    const {groupId,playerId,newSkills}=data;
    if(!isSafeDocumentId(groupId)||!isSafeDocumentId(playerId)||!isPlainObject(newSkills)||!Object.keys(newSkills).length||Object.entries(newSkills).some(([k,v])=>!allowed.has(k)||!Number.isInteger(v)||v<1||v>99))throw new HttpsError('invalid-argument','Invalid peer review.');
    return repo.runPeerReviewTransaction({groupId,playerId,uid:auth.uid,skills:newSkills});
};
module.exports=createProtectedCallable('submitPeerReview',submit);
