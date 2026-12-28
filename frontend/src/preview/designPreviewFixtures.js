export const group = {id:'demo-design-only',name:'Clube da Quinta'};
const names=['Rafael Costa','João Pedro','Bruno Lima','Lucas Silva','Carlos Eduardo','Davi Santos','Thiago Martins','Felipe Rocha','Marcos Alves','André Souza','Gustavo Reis','Pedro Lima'];
const roles=['Atacante','Meia','Goleiro','Atacante','Zagueiro','Goleiro','Lateral','Meia','Zagueiro','Atacante','Meia','Lateral'];
export const players=names.map((name,i)=>({id:'demo-'+i,name,position:roles[i],selfOverall:{finalizacao:65+(i*9)%30,drible:60+(i*12)%35,velocidade:56+(i*7)%38,folego:66+(i*3)%25,passe:68+(i*5)%25,desarme:58+(i*11)%35}}));
const next = new Date(); next.setDate(next.getDate()+3); next.setHours(20,0,0,0);
export const initialEvent={id:'demo-event',startsAt:next.getTime(),location:'Arena do Clube • Campo 2',capacity:10,status:'scheduled'};
export const initialAttendance=players.slice(0,9).map((p,i)=>({playerId:p.id,status:i===8?'declined':'confirmed',confirmedAt:Date.now()-90000+i*1000,checkedInAt:i<3?Date.now()-6000:null}));
export const matches=[{id:'demo-match',date:{seconds:Math.floor((Date.now()-60000)/1000)},teams:{teamA:players.slice(0,4),teamB:players.slice(4,8)},score:{teamA:4,teamB:2},playerStats:{'demo-0':{goals:3,assists:1,dribbles:5},'demo-1':{goals:1,assists:2,tackles:2},'demo-2':{saves:6,tackles:1},'demo-4':{goals:2,dribbles:3},'demo-5':{saves:3,failures:1},'demo-6':{assists:2,tackles:4}}}];
