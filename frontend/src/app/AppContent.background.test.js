import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import AppContent from './AppContent';
import {APP_VIEWS} from './views';

vi.mock('../features/matches/MatchFlow',()=>({default:({groupId})=>{const [count,setCount]=React.useState(0);return <button onClick={()=>setCount(n=>n+1)}>{groupId}:{count}</button>;}}));
vi.mock('../features/agenda/AgendaScreen',()=>({default:()=> <div>Agenda fake</div>}));
vi.mock('../features/agenda/AgendaEvaluation',()=>({default:()=>null}));
vi.mock('../features/dashboard/UserDashboard',()=>({default:()=> <main>Dashboard fake</main>}));
vi.mock('./AppNavigation',()=>({default:()=>null}));
vi.mock('../features/auth/AuthScreen',()=>({default:()=>null}));
vi.mock('../services/api/sessionApi',()=>({}));
const t=x=>x;
const state={user:{uid:'u'},playerProfile:{id:'u'},activeGroupId:'a',currentView:APP_VIEWS.MATCH,isAdminOfActiveGroup:true,userGroups:[{id:'a'},{id:'b'}],players:[]};
const actions={};
const page=(patch={})=><AppContent state={{...state,...patch}} actions={actions} t={t}/>;
test('navegar para agenda e dashboard conserva a sessão; mudar grupo ou perder permissão desmonta a sessão',async()=>{
 localStorage.clear();
 const {rerender}=render(page());
 fireEvent.click(await screen.findByRole('button',{name:'a:0'}));
 rerender(page({currentView:APP_VIEWS.AGENDA}));
 expect(screen.queryByRole('button',{name:'a:1'})).toBeNull();expect(screen.getByText('Agenda fake')).toBeInTheDocument();
 rerender(page({currentView:APP_VIEWS.DASHBOARD}));expect(await screen.findByText('Dashboard fake')).toBeInTheDocument();
 rerender(page());expect(await screen.findByRole('button',{name:'a:1'})).toBeInTheDocument();
 rerender(page({activeGroupId:'b'}));expect(await screen.findByRole('button',{name:'b:0'})).toBeInTheDocument();
 rerender(page({activeGroupId:'b',isAdminOfActiveGroup:false}));expect(screen.queryByRole('button',{name:'b:0'})).toBeNull();
});
