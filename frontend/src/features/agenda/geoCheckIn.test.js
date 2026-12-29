import {getFreshPosition,agendaErrorMessage} from './geoCheckIn';
test('requests fresh high precision GPS and sends only necessary values',async()=>{
    const getCurrentPosition=vi.fn(success=>success({coords:{latitude:-15.8,longitude:-47.9,accuracy:7,altitude:1000},timestamp:100}));
    await expect(getFreshPosition({getCurrentPosition})).resolves.toEqual({latitude:-15.8,longitude:-47.9,accuracy:7,timestamp:100});
    expect(getCurrentPosition).toHaveBeenCalledWith(expect.any(Function),expect.any(Function),{enableHighAccuracy:true,maximumAge:0,timeout:20000});
});
test('rejects permission denied and inaccurate location; no fallback',async()=>{
    await expect(getFreshPosition({getCurrentPosition:(_,reject)=>reject({code:1})})).rejects.toMatchObject({details:{reason:'permission-denied'}});
    await expect(getFreshPosition({getCurrentPosition:resolve=>resolve({coords:{latitude:0,longitude:0,accuracy:31},timestamp:100})})).rejects.toMatchObject({details:{reason:'imprecise-position'}});
    await expect(getFreshPosition(null)).rejects.toMatchObject({details:{reason:'position-unavailable'}});
    expect(agendaErrorMessage({details:{reason:'outside-radius'}})).toContain('30 m');
});
