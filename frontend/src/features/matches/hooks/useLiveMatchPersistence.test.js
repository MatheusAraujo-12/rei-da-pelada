import {renderHook, act} from '@testing-library/react';
import {useRef,useState} from 'react';
import {useLiveMatchPersistence} from './useLiveMatchPersistence';
import {loadLiveMatchState,saveLiveMatchState} from '../services/matchLocalStorage';
const remote = vi.hoisted(()=>({onChange:null,writes:[]}));
vi.mock('../../../services/api/matchApi',()=>({
  subscribeToLiveMatch: ({onChange})=>{remote.onChange=onChange;return ()=>{};},
  syncLiveMatch: async ({liveMatchState})=>{remote.writes.push(liveMatchState);return liveMatchState;},
}));
const roster=[[{id:'a',name:'Ana'}],[{id:'b',name:'Bia'}],[]];
const state=(overrides={})=>({groupId:'g',matchId:'m',allTeams:roster,numberOfTeams:2,activeTeamIds:[0,1],timeLeft:60,timeLeftUpdatedAt:10000,isPaused:true,score:{teamA:0,teamB:0},playerStats:{},history:[],eventTimeline:[],startedAt:10000,...overrides});
function useHarness(){
  const [teams,setAllTeams]=useState(roster), [ids,setActiveTeamIds]=useState([0,1]),[clock,restoreClock]=useState({timeLeft:60,timeLeftUpdatedAt:10000,isPaused:true}),[score,setScore]=useState({teamA:0,teamB:0}),[stats,setPlayerStats]=useState({}),[history,setHistory]=useState([]),[eventTimeline,setEventTimeline]=useState([]);
  const startedAtRef=useRef(10000); const suspendedRef=useRef(false);
  const persist=useLiveMatchPersistence({groupId:'g',matchId:'m',allTeams:teams,numberOfTeams:2,activeTeamIds:ids,timeLeft:clock.timeLeft,timeLeftUpdatedAt:clock.timeLeftUpdatedAt,isPaused:clock.isPaused,score,playerStats:stats,history,eventTimeline,startedAtRef,setAllTeams,setActiveTeamIds,restoreClock,setScore,setPlayerStats,setHistory,setEventTimeline,suspendedRef});
  return {score,setScore,persist,suspendedRef};
}
beforeEach(()=>{localStorage.clear();remote.writes=[];});
test('ultimo gol fica salvo imediatamente antes de desmontar a tela',()=>{
  const {result,unmount}=renderHook(useHarness);
  act(()=>result.current.setScore({teamA:1,teamB:0}));
  unmount();
  expect(loadLiveMatchState('g')?.score).toEqual({teamA:1,teamB:0});
});
test('cache remoto atrasado nao apaga gol local pendente',()=>{
  saveLiveMatchState('g',state({score:{teamA:2,teamB:0},localPending:true,snapshotUpdatedAt:20000}));
  const {result}=renderHook(useHarness);
  expect(result.current.score.teamA).toBe(2);
  act(()=>remote.onChange(state({snapshotUpdatedAt:10000})));
  expect(result.current.score.teamA).toBe(2);
});

test('encerramento sincroniza o gol mesmo antes do primeiro retorno remoto e com autosave suspenso',async()=>{
  const {result}=renderHook(useHarness);
  act(()=>result.current.setScore({teamA:3,teamB:0}));
  result.current.suspendedRef.current=true;
  await act(async()=>{await result.current.persist({strict:true});});
  expect(remote.writes.at(-1)?.score).toEqual({teamA:3,teamB:0});
  expect(loadLiveMatchState('g')?.localPending).toBe(false);
});
