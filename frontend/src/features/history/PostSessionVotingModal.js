import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import React,{useEffect,useMemo,useState} from 'react';
import {LucideStar,LucideTrophy,LucideX} from 'lucide-react';

const Avatar=({player})=><span className="w-12 h-12 rounded-full overflow-hidden bg-gray-800 text-yellow-300 font-bold flex items-center justify-center shrink-0">{player.photoURL?<img src={player.photoURL} alt="" className="w-full h-full object-cover"/>:player.name.slice(0,2).toUpperCase()}</span>;
const PostSessionVotingModal=({isOpen,onClose,players=[],onSubmit,voterId})=>{
    const {t:tr,language:uiLocale}=useUiTranslation();

    const candidates=useMemo(()=>[...new Map(players.filter(p=>p?.id&&p.id!==voterId&&p.name).map(p=>[p.id,p])).values()].sort((a,b)=>a.name.localeCompare(b.name)),[players,voterId]);
    const [ratings,setRatings]=useState({});
    const [mvpId,setMvpId]=useState(null);
    const [busy,setBusy]=useState(false);
    const [error,setError]=useState('');
    useEffect(()=>{if(isOpen){setRatings({});setMvpId(null);setError('');setBusy(false);}},[isOpen]);
    if(!isOpen)return null;
    const submit=async()=>{
        if(busy||(!mvpId&&!Object.keys(ratings).length))return;
        const ids=new Set(candidates.map(p=>p.id));
        setBusy(true);setError('');
        try{await onSubmit?.({ratings:Object.fromEntries(Object.entries(ratings).filter(([id])=>ids.has(id))),mvpId:ids.has(mvpId)?mvpId:null});}
        catch{setError('Não foi possível enviar seu voto. Tente novamente.');}
        finally{setBusy(false);}
    };
    return <div role="dialog" aria-modal="true" aria-label={tr("Votação da pelada")} className="rdp-dialog-overlay rdp-dialog-sheet fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-2 sm:p-5">
            <div className="rdp-dialog rdp-dialog-legacy rounded-3xl w-full max-w-xl max-h-[92dvh] bg-gray-950 border border-gray-700 text-white shadow-2xl flex flex-col overflow-hidden">
            <header className="relative px-5 py-5 bg-gradient-to-br from-[#26382a] to-gray-950 border-b border-gray-700"><div className="flex justify-between items-center"><LucideTrophy className="text-yellow-400" size={30}/><button aria-label={tr("Fechar votação")} disabled={busy} onClick={onClose} className="p-2 rounded-lg bg-gray-800"><LucideX size={22}/></button></div><h2 className="text-2xl font-black mt-3">{tr("Craque da noite")}</h2><p className="text-sm text-gray-300">{tr("Escolha seu destaque e, se quiser, avalie os companheiros.")}</p></header>
            <div className="p-4 space-y-5 overflow-y-auto">
                <section><h3 className="font-bold mb-3 text-yellow-300">{tr("Seu voto para o MVP")}</h3><div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{candidates.map(p=><button key={p.id} aria-label={p.name} aria-pressed={mvpId===p.id} disabled={busy} onClick={()=>setMvpId(prev=>prev===p.id?null:p.id)} className={'min-w-0 rounded-xl p-3 flex flex-col items-center gap-2 border '+(mvpId===p.id?'border-yellow-400 bg-yellow-400/15':'border-gray-700 bg-gray-900')}><Avatar player={p}/><span className="font-semibold text-sm w-full truncate">{p.name}</span><span className="text-[10px] text-gray-400">{mvpId===p.id?tr("Selecionado"):p.position||tr("Jogador")}</span></button>)}</div>
                {!candidates.length&&<p className="text-gray-400">{tr("Nenhum outro participante para avaliar.")}</p>}</section>
                <section><div className="flex justify-between items-center mb-2"><h3 className="font-bold">{tr("Notas dos jogadores")}</h3><span className="text-xs text-gray-400">{Object.keys(ratings).length}/{candidates.length}{" "+tr("avaliados")}</span></div>
                <div className="h-1.5 w-full bg-gray-800 rounded-full overflow-hidden mb-3"><div className="bg-yellow-400 h-full transition-all" style={{width:(candidates.length?Object.keys(ratings).length/candidates.length*100:0)+'%'}}/></div>
                {candidates.map(p=><div key={p.id} className="rounded-xl border border-gray-800 bg-gray-900 p-3 mb-2 space-y-2"><div className="flex gap-2 items-center"><Avatar player={p}/><div className="min-w-0"><p className="font-bold truncate">{p.name}</p><p className="text-xs text-gray-400">{ratings[p.id]?ratings[p.id]+" "+tr("de 5"):tr("Sem avaliação")}</p></div></div>
                    <div className="flex justify-between gap-1" role="group" aria-label={tr("Nota de")+" "+p.name}>{[1,2,3,4,5].map(value=><button key={value} type="button" aria-label={value+" "+tr("estrelas para")+" "+p.name} aria-pressed={ratings[p.id]===value} disabled={busy} onClick={()=>setRatings(prev=>({...prev,[p.id]:value}))} className={'flex-1 py-2 rounded-lg border '+(value<=(ratings[p.id]||0)?'text-yellow-400 border-yellow-400/50 bg-yellow-400/10':'text-gray-500 border-gray-700')}><LucideStar className="mx-auto" size={21}/></button>)}</div></div>)}</section>
                {error&&<p role="alert" className="text-rose-300 text-sm">{tr(error)}</p>}
            </div>
            <footer className="p-4 border-t border-gray-700 flex gap-3"><button disabled={busy} onClick={onClose} className="flex-1 rounded-xl border border-gray-700 py-3 font-semibold">{tr("Cancelar")}</button><button disabled={busy||(!mvpId&&!Object.keys(ratings).length)} onClick={submit} className="flex-[2] rounded-xl bg-yellow-400 py-3 text-black font-bold disabled:opacity-50">{busy?tr("Enviando…"):tr("Enviar")}</button></footer>
        </div></div>;
};
export default PostSessionVotingModal;
