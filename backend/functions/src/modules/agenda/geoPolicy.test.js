const {test}=require('node:test');
const assert=require('node:assert/strict');
const {distanceMeters,geofenceProblem,positionProblem,canCheckIn}=require('./geoPolicy');
const now=1700000000000,venue={latitude:-15.8,longitude:-47.9};
const at=(meters,accuracy=3,timestamp=now)=>({latitude:venue.latitude+meters/6371008.8*180/Math.PI,longitude:venue.longitude,accuracy,timestamp});
test('accepts a fresh position whose distance and uncertainty fit within 30 metres',()=>{
    assert.equal(geofenceProblem(at(20,5),venue,now),null);
    assert.equal(geofenceProblem(at(0,30),venue,now),null);
    assert.ok(Math.abs(distanceMeters(at(30),venue)-30)<0.001);
});
test('rejects outside radius, uncertainty crossing the boundary and approximate GPS',()=>{
    assert.equal(geofenceProblem(at(30.1,1),venue,now),'outside-radius');
    assert.equal(geofenceProblem(at(27,4),venue,now),'imprecise-position');
    assert.equal(geofenceProblem(at(0,31),venue,now),'imprecise-position');
});
test('rejects invalid, missing, stale or future positions and unavailable venue',()=>{
    assert.equal(positionProblem(null,now),'invalid-position');
    assert.equal(positionProblem({...at(0),latitude:91},now),'invalid-position');
    assert.equal(positionProblem({...at(0),accuracy:0},now),'invalid-position');
    assert.equal(positionProblem(at(0,1,now-120001),now),'stale-position');
    assert.equal(positionProblem(at(0,1,now+10001),now),'stale-position');
    assert.equal(geofenceProblem(at(0),null,now),'venue-unavailable');
});
test('self check-in respects the event window and completed status',()=>{
    const event={startsAt:now,status:'scheduled'};
    assert.equal(canCheckIn(event,now-3600000),true);
    assert.equal(canCheckIn(event,now-3600001),false);
    assert.equal(canCheckIn(event,now+86400001),false);
    assert.equal(canCheckIn({...event,status:'completed'},now),false);
});
