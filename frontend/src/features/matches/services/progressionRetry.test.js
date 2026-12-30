import {rememberProgression,pendingProgressionIds,retryProgression,startPersistedMatchProgression} from './progressionRetry';
beforeEach(()=>localStorage.clear());
test('keeps a failed progression in the durable queue and retries by canonical ID',async()=>{
 rememberProgression('g','m');rememberProgression('g','m');
 await expect(retryProgression('g','m',async()=>{throw Error('offline');})).rejects.toThrow('offline');
 expect(pendingProgressionIds('g')).toEqual(['m']);
 const apply=vi.fn(async()=>({ok:true}));
 await Promise.all([retryProgression('g','m',apply),retryProgression('g','m',apply)]);
 expect(apply).toHaveBeenCalledTimes(1);expect(apply).toHaveBeenCalledWith({groupId:'g',matchId:'m'});
 expect(pendingProgressionIds('g')).toEqual([]);
});

test('returns after durable enqueue even when progression is waiting on the server, preserving order',async()=>{
 let release; const slow=new Promise(resolve=>{release=resolve;});
 const apply=vi.fn(({matchId})=>matchId==='first'?slow:Promise.resolve({ok:true}));
 const error=vi.fn();
 await startPersistedMatchProgression('speed','first',apply,error);
 await startPersistedMatchProgression('speed','second',apply,error);
 expect(pendingProgressionIds('speed')).toEqual(['first','second']);
 expect(apply.mock.calls.map(([arg])=>arg.matchId)).toEqual(['first']);
 release({ok:true});
 await retryProgression('speed','second',apply);
 expect(apply.mock.calls.map(([arg])=>arg.matchId)).toEqual(['first','second']);
 expect(pendingProgressionIds('speed')).toEqual([]);
 expect(error).not.toHaveBeenCalled();
});
