import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import '../../index.css';
import '../../styles/themes/index.css';
import HallOfFame from './HallOfFame';
import EditMatchModal from './EditMatchModal';

const players = [{id:'1',name:'Rafael Costa'},{id:'2',name:'João Pedro'},{id:'3',name:'Bruno Lima'},{id:'4',name:'Lucas Silva'},{id:'5',name:'Carlos Eduardo'},{id:'6',name:'Davi Santos'}];
const initialMatch={id:'preview',date:new Date(),teams:{teamA:players.slice(0,3),teamB:players.slice(3)},score:{teamA:4,teamB:2},playerStats:{1:{goals:3,assists:1,dribbles:5},2:{goals:1,assists:2,tackles:2},3:{saves:6,tackles:1},4:{goals:2,dribbles:3},5:{assists:2,tackles:4},6:{saves:3,failures:1, yellowCards:1}}};
function Preview() {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [modal,setModal] = useState(new URLSearchParams(location.search).has('edit'));
    const [match,setMatch] = useState(initialMatch);
    const [saved,setSaved] = useState(false);
    const save = async ({playerStats,score}) => {
        setMatch(previous => ({...previous,playerStats,score}));
        setSaved(true);
        setModal(false);
    };
    return <div className="app-bg min-h-screen p-3 sm:p-5"><main className="max-w-5xl mx-auto">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><span className="font-bold text-sm text-gray-300">{tr("Rei da Pelada · Dados fictícios")}</span><div className="flex gap-2"><button className="rounded-lg border border-gray-700 text-gray-300 px-3 py-2 font-bold text-sm" onClick={()=>{setMatch(initialMatch);setSaved(false);}}>{tr("Reiniciar")}</button><button className="rounded-lg bg-yellow-400 text-black px-3 py-2 font-bold text-sm" onClick={()=>setModal(true)}>{tr("Editar partida")}</button></div></div>
        {saved && <p role="status" className="mb-3 rounded-lg bg-green-900/40 border border-green-700 text-green-200 p-3 text-sm">{tr("Alterações aplicadas na demonstração. Nenhum dado real foi gravado.")}</p>}
        <HallOfFame players={players} matches={[match]}/>
    </main><EditMatchModal isOpen={modal} match={match} players={players} onClose={()=>setModal(false)} onSave={save}/></div>;
}
createRoot(document.getElementById('root')).render(<Preview/>);