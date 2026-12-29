const RADIUS_METERS=30;
const isCoordinate=point=>Boolean(point&&Number.isFinite(point.latitude)&&point.latitude>=-90&&point.latitude<=90&&Number.isFinite(point.longitude)&&point.longitude>=-180&&point.longitude<=180);
const distanceMeters=(a,b)=>{
    if(!isCoordinate(a)||!isCoordinate(b))return Infinity;
    const rad=number=>number*Math.PI/180;
    const dLat=rad(b.latitude-a.latitude),dLon=rad(b.longitude-a.longitude);
    const h=Math.sin(dLat/2)**2+Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(dLon/2)**2;
    return 6371008.8*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
};
const positionProblem=(position,now=Date.now())=>{
    if(!position||!isCoordinate(position)||!Number.isFinite(position.accuracy)||position.accuracy<=0||!Number.isFinite(position.timestamp))return 'invalid-position';
    if(position.timestamp<now-120000||position.timestamp>now+10000)return 'stale-position';
    if(position.accuracy>RADIUS_METERS)return 'imprecise-position';
    return null;
};
const geofenceProblem=(position,venue,now=Date.now())=>{
    const problem=positionProblem(position,now);
    if(problem)return problem;
    if(!isCoordinate(venue))return 'venue-unavailable';
    const distance=distanceMeters(position,venue);
    if(distance>RADIUS_METERS)return 'outside-radius';
    // The GPS uncertainty must also fit inside the maximum permitted radius.
    return distance+position.accuracy>RADIUS_METERS?'imprecise-position':null;
};
const canCheckIn=(event,now)=>event?.status==='scheduled'&&Number.isFinite(event.startsAt)&&now>=event.startsAt-3600000&&now<=event.startsAt+86400000;
module.exports={RADIUS_METERS,isCoordinate,distanceMeters,positionProblem,geofenceProblem,canCheckIn};
