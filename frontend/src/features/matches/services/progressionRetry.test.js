import {rememberProgression,pendingProgressionIds,retryProgression} from './progressionRetry';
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
