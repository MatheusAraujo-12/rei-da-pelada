import { autoBuildTeams, buildTeamsForMatch } from './teamBuilder';

const p = (id, position, detailedPosition) => ({id: String(id), position, detailedPosition, name: `P${id}`, selfOverall: {finalizacao: 50, drible: 50, velocidade: 50, folego: 50, passe: 50, desarme: 50}});
const players = [p(1, 'Goleiro'), p(2, 'Goleiro'), p(3, 'Linha', 'Defensor'), p(4, 'Linha', 'Defensor'), p(5, 'Linha', 'Atacante'), p(6, 'Linha', 'Atacante')];

test('distribui goleiros e posicoes entre times mesmo quando ha limite de vagas', () => {
    const teams = autoBuildTeams({players, numberOfTeams: 2, playersPerTeam: 3});
    expect(teams.map(team => team.length)).toEqual([3, 3]);
    for (const team of teams) {
        expect(team.filter(player => player.position === 'Goleiro')).toHaveLength(1);
        expect(team.filter(player => player.detailedPosition === 'Defensor')).toHaveLength(1);
        expect(team.filter(player => player.detailedPosition === 'Atacante')).toHaveLength(1);
    }
});

test('conserva todos os jogadores, deixa excedentes no banco e nao cria time adicional', () => {
    const extras = [p(7, 'Linha', 'Ponta'), p(8, 'Linha', 'Ponta')];
    const result = buildTeamsForMatch({players: [...players, ...extras], numberOfTeams: 2, playersPerTeam: 3});
    expect(result.teams).toHaveLength(2);
    expect(result.benchPlayers.map(player => player.id)).toEqual(['7','8']);
    expect(new Set(result.allTeams.flat().map(player => player.id)).size).toBe(8);
});

test('ordem de chegada forma blocos consecutivos sem usar posição ou overall',()=>{
    const order=[players[4],players[1],players[5],players[0],players[2],players[3]];
    const result=buildTeamsForMatch({players:order,numberOfTeams:2,playersPerTeam:2,setupMode:'arrival'});
    expect(result.teams.map(team=>team.map(p=>p.id))).toEqual([['5','2'],['6','1']]);
    expect(result.benchPlayers.map(p=>p.id)).toEqual(['3','4']);
    const free=buildTeamsForMatch({players:order.slice(0,5),numberOfTeams:4,setupMode:'arrival'});
    expect(free.teams.map(team=>team.map(p=>p.id))).toEqual([['5','2'],['6'],['1'],['3']]);
});
