export const attendanceMillis = value => typeof value === 'number' ? value : typeof value?.toMillis === 'function' ? value.toMillis() : value?.seconds != null ? value.seconds * 1000 + (value.nanoseconds||0)/1e6 : Infinity;
const millis = attendanceMillis;
export const canSelfCheckIn = (event, now=Date.now()) => event?.status==='scheduled' && now>=event.startsAt-3600000 && now<=event.startsAt+86400000;
export const validateEvent = ({startsAt,location,capacity,googlePlaceId}, now=Date.now()) => {
    if (!Number.isFinite(startsAt) || startsAt <= now) return 'Escolha um horário futuro.';
    if (!location?.trim() || location.trim().length > 120) return 'Informe o local (até 120 caracteres).';
    if (!Number.isInteger(capacity) || capacity < 2 || capacity > 200) return 'Informe entre 2 e 200 vagas.';
    if(typeof googlePlaceId!=='string'||!googlePlaceId.trim())return 'Selecione um local válido no Google Maps antes do check-in.';
    return null;
};
export const buildAttendance = (event, rows, validIds, priority={}) => {
    const valid = new Set(validIds);
    const unique = new Map(rows.filter(row=>valid.has(row.playerId)).map(row=>[row.playerId,row]));
    const monthly = new Set(priority.monthlyPlayerIds||[]);
    const ordered = [...unique.values()].sort((a,b)=>(priority.priorityPolicy==='monthly'?Number(monthly.has(b.playerId))-Number(monthly.has(a.playerId)):0)||(millis(a.confirmedAt)-millis(b.confirmedAt)) || a.playerId.localeCompare(b.playerId));
    const yes = ordered.filter(row=>row.status==='confirmed');
    return {confirmed:yes.slice(0,event.capacity),waiting:yes.slice(event.capacity),declined:ordered.filter(row=>row.status==='declined')};
};
export const getArrivalPlayerIds = ({confirmed,waiting}) => {
    const rows=[...confirmed,...waiting];
    const checked=rows.filter(row=>row.checkedInAt).sort((a,b)=>(millis(a.checkedInAt)-millis(b.checkedInAt))||a.playerId.localeCompare(b.playerId));
    return [...new Set(checked.map(row=>row.playerId))];
};
export const getDraftPlayerIds = (attendance) => [...new Set([...getArrivalPlayerIds(attendance),...attendance.confirmed.map(row=>row.playerId)])];
