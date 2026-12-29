import {financeSummary,splitCents,toCents,scoped} from './clubModel';
test('rateio preserva centavos e elimina duplicações',()=>{
    expect(splitCents(1000,['c','a','a','b'])).toEqual([{playerId:'a',amountCents:334},{playerId:'b',amountCents:333},{playerId:'c',amountCents:333}]);
    expect(toCents('12,30')).toBe(1230);
    expect(()=>toCents('3.005')).toThrow();
});
test('saldo utiliza apenas receitas pagas, parcelas canceladas não entram',()=>{
    expect(financeSummary([{status:'paid',amountCents:1000},{status:'open',amountCents:300,dueDate:'2026-12-01'},{status:'cancelled',amountCents:700}],[{type:'expense',amountCents:200},{type:'income',amountCents:100}],'2026-12-02')).toEqual({received:1100,expenses:200,balance:900,pending:300,overdue:300});
});
test('permissão por módulo só é concedida ao proprietário ou administrador membro',()=>{
    const g={createdBy:'owner',members:['a','b'],admins:['a','former'],financeAdmins:[]};
    expect(scoped(g,'owner','financeAdmins')).toBe(true);
    expect(scoped(g,'a','financeAdmins')).toBe(false);
    expect(scoped(g,'a','muralAdmins')).toBe(true);
    expect(scoped(g,'former','muralAdmins')).toBe(false);
    expect(scoped(g,'b','muralAdmins')).toBe(false);
});
