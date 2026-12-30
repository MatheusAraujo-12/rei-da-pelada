const {createProtectedCallable}=require('../services/callableFactory');
const {deleteMatch}=require('../modules/matches/match.service');
module.exports=createProtectedCallable('deleteMatch',deleteMatch);
