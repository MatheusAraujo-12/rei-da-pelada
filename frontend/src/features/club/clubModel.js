export const money = cents => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100);
export const toCents = value => {
    const raw=String(value).trim().replace(',','.');
    if(!/^\d+(\.\d{1,2})?$/.test(raw)) throw Error('Informe um valor válido, com até duas casas decimais.');
    const cents=Math.round(Number(raw)*100);
    if(!Number.isSafeInteger(cents)||cents<1||cents>100000000)throw Error('Valor fora do limite.');
    return cents;
};
export const splitCents=(amount,ids)=>{
    const unique=[...new Set(ids)].sort();
    if(!unique.length||unique.length>200||amount<unique.length)throw Error('Selecione jogadores e um valor suficiente para o rateio.');
    const base=Math.floor(amount/unique.length),rest=amount%unique.length;
    return unique.map((playerId,i)=>({playerId,amountCents:base+(i<rest?1:0)}));
};
export const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
export const financeSummary=(charges,entries,day=today())=>{
    const sum=(rows)=>rows.reduce((n,r)=>n+r.amountCents,0);
    const received=sum(charges.filter(r=>r.status==='paid'))+sum(entries.filter(r=>r.type==='income'));
    const expenses=sum(entries.filter(r=>r.type==='expense'));
    const open=charges.filter(r=>r.status==='open');
    return {received,expenses,balance:received-expenses,pending:sum(open),overdue:sum(open.filter(r=>r.dueDate<day))};
};
export const scoped=(group,uid,field)=>!!group&&(group.createdBy===uid||((group.members||[]).includes(uid)&&(group.admins||[]).includes(uid)&&(!Array.isArray(group[field])||group[field].includes(uid))));
