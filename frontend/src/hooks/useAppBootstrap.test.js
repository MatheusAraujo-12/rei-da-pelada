import {renderHook, act} from '@testing-library/react';
import {useAppBootstrap} from './useAppBootstrap';
import {APP_VIEWS} from '../app/views';
import {saveMatchFlowSession} from '../features/matches/services/matchLocalStorage';
const mock = vi.hoisted(()=>({auth:null,profile:null,groups:null,profileError:null,groupError:null}));
vi.mock('../services/api/authApi',()=>({subscribeToAuth:cb=>{mock.auth=cb;return ()=>{};}}));
vi.mock('react-router-dom',()=>({useNavigate:()=>()=>{}}));
vi.mock('../services/api/playerApi',()=>({subscribeToPlayerProfile:(_,cb,err)=>{mock.profile=cb;mock.profileError=err;return ()=>{};}}));
vi.mock('../services/api/groupApi',()=>({subscribeToUserGroups:(_,cb,err)=>{mock.groups=cb;mock.groupError=err;return ()=>{};}}));
vi.mock('./useGroupData',()=>({useGroupData:()=>({players:[],setPlayers:()=>{},isAdminOfActiveGroup:true,setIsAdminOfActiveGroup:()=>{}})}));
vi.mock('./useGroupMatches',()=>({useGroupMatches:()=>({matches:[],setMatches:()=>{}})}));
vi.mock('./useGroupSessions',()=>({useGroupSessions:()=>({savedSessions:[],setSavedSessions:()=>{}})}));
const group={id:'g1',name:'Pelada',createdBy:'u1'};
const signIn=()=>act(()=>mock.auth({uid:'u1'}));
const loadProfile=()=>act(()=>mock.profile({id:'u1',name:'Ana'}));
const loadGroups=()=>act(()=>mock.groups({groupIds:['g1'],groups:[group]}));
beforeEach(()=>localStorage.clear());
test('aguarda a primeira resolução de autenticação sem exibir o login',()=>{
  const {result}=renderHook(useAppBootstrap);
  expect(result.current.state.isLoading).toBe(true);
  act(()=>mock.auth(null));
  expect(result.current.state.isLoading).toBe(false);
  expect(result.current.state.user).toBeNull();
});
test('usuário autenticado entra diretamente na agenda depois de carregar perfil e grupos',()=>{
  const {result}=renderHook(useAppBootstrap);
  signIn(); expect(result.current.state.isLoading).toBe(true);
  loadGroups(); expect(result.current.state.isLoading).toBe(true);
  loadProfile(); expect(result.current.state.isLoading).toBe(false);
  expect(result.current.state.currentView).toBe(APP_VIEWS.AGENDA);
  expect(result.current.state.activeGroupId).toBe('g1');
});
test('falha de leitura nunca abre criação de jogador ou grupo',()=>{
  const {result}=renderHook(useAppBootstrap); signIn(); loadGroups();
  act(()=>mock.profileError(new Error('offline')));
  expect(result.current.state.bootstrapError).toBeTruthy();
});
test('retomar uma partida em andamento tem prioridade sobre a agenda',()=>{
  saveMatchFlowSession('g1',{step:'in_game',allTeams:[[{id:'a'}],[{id:'b'}]],liveMatchId:'m1'});
  const {result}=renderHook(useAppBootstrap); signIn();loadProfile();loadGroups();
  expect(result.current.state.currentView).toBe(APP_VIEWS.MATCH);
});
test('troca de conta não reaproveita informações nem callbacks da conta anterior',()=>{
  const {result}=renderHook(useAppBootstrap);signIn();loadProfile();loadGroups();
  const previous=mock.profile;
  act(()=>mock.auth({uid:'u2'}));
  expect(result.current.state.isLoading).toBe(true);
  act(()=>previous({id:'u1',name:'Ana antiga'}));
  expect(result.current.state.playerProfile).toBeNull();
  act(()=>mock.profile(null));act(()=>mock.groups({groupIds:[],groups:[]}));
  expect(result.current.state.isLoading).toBe(false);
  expect(result.current.state.playerProfile).toBeNull();
  expect(result.current.state.userGroups).toEqual([]);
});


test('relogin com a mesma conta aguarda novas leituras antes de abrir o app',()=>{
  const {result}=renderHook(useAppBootstrap);signIn();loadProfile();loadGroups();
  const oldProfile=mock.profile;
  act(()=>mock.auth(null));
  signIn();
  expect(result.current.state.isLoading).toBe(true);
  expect(result.current.state.playerProfile).toBeNull();
  expect(result.current.state.userGroups).toEqual([]);
  act(()=>oldProfile({id:'u1',name:'Perfil antigo'}));
  expect(result.current.state.isLoading).toBe(true);
  loadGroups();loadProfile();
  expect(result.current.state.currentView).toBe(APP_VIEWS.AGENDA);
});

test('voltar para uma conta anterior antes da leitura da outra nao reusa o estado antigo',()=>{
  const {result}=renderHook(useAppBootstrap);signIn();loadProfile();loadGroups();
  act(()=>mock.auth({uid:'u2'}));
  signIn();
  expect(result.current.state.isLoading).toBe(true);
  expect(result.current.state.playerProfile).toBeNull();
  loadProfile();loadGroups();
  expect(result.current.state.isLoading).toBe(false);
});
