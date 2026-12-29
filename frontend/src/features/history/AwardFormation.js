import {useTranslation as useUiTranslation} from '../../utils/useTranslation';
import React, {useState} from 'react';
import {LucideShare2} from 'lucide-react';
import {rankByMetric,RANKING_METRICS} from './hallOfFameStats';

const initials = name => (name || '?').trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
const award = (day,key) => ({
    ...RANKING_METRICS.find(metric=>metric.key===key),
    winners:rankByMetric(day.players,key).filter(player=>player.rank===1),
});

function AwardSlot({item}) {
    const {t:tr,language:uiLocale}=useUiTranslation();

    return <div className="rdp-formation-slot">
        <span className="rdp-formation-award">{tr(item.award)}</span>
        {item.winners.length ? <div className="rdp-formation-winners">
            {item.winners.map(p=><div className="rdp-formation-player" key={p.id}>
                <span className="rdp-formation-avatar">{initials(p.name)}{p.photoURL&&<img src={p.photoURL} alt="" loading="lazy" decoding="async" onError={e=>{e.currentTarget.style.display="none";}}/>}</span>
                <strong>{p.name}</strong><small>{p.value} {tr(item.unit)}</small><small className="rdp-formation-position">{tr(p.position)}</small>
            </div>)}
        </div> : <small className="rdp-formation-empty">{tr("Sem registros")}</small>}
        {item.winners.length>1&&<span className="rdp-tie">{tr("Empate")}</span>}
    </div>;
}

async function drawShareImage({attack, midfield, keeper, low, date, groupName,tr}) {
    // Keep the same fixed positions as the on-screen formation. Ties grow
    // vertically, never pushing other awards away from their assigned slots.
    const W=1080, pad=50, center=W/2, colWidth=285;
    const heightFor=items=>82+Math.max(...items.map(a=>Math.max(1,a.winners.length)))*198;
    const heights=[heightFor([attack]),heightFor(midfield),heightFor([keeper,low])];
    const height=heights.reduce((a,b)=>a+b,0)+32;
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=218+height+76;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
    const txt=(str,x,y,size,color='#f5f7f4',weight='600',align='center',maxWidth=W-2*pad)=>{
        ctx.fillStyle=color;ctx.font=weight+' '+size+'px system-ui, sans-serif';ctx.textAlign=align;ctx.fillText(String(str),x,y,maxWidth);
    };
    ctx.fillStyle='#0b1710';ctx.fillRect(0,0,W,canvas.height);
    txt('REI DA PELADA',pad,58,24,'#f6cb58','800','left');
    txt(tr('Destaques da pelada'),pad,123,53,'#fff','900','left');
    txt((groupName?groupName+'  •  ':'')+date,pad,170,25,'#b0c5b7','600','left');
    const top=205,bottom=top+height;
    ctx.fillStyle='#235a38';ctx.fillRect(pad,top,W-2*pad,height);
    for(let y=top;y<bottom;y+=150){ctx.fillStyle='#ffffff0b';ctx.fillRect(pad,y,W-2*pad,Math.min(75,bottom-y));}
    ctx.strokeStyle='#b7e5bc60';ctx.lineWidth=3;ctx.strokeRect(pad+16,top+16,W-2*pad-32,height-32);
    ctx.beginPath();ctx.moveTo(pad+16,top+height/2);ctx.lineTo(W-pad-16,top+height/2);ctx.stroke();
    ctx.beginPath();ctx.arc(center,top+height/2,118,0,Math.PI*2);ctx.stroke();
    const boxW=286;
    ctx.strokeRect(center-boxW/2,top+16,boxW,78);
    ctx.strokeRect(center-boxW/2,bottom-94,boxW,78);
    const shield=(x,y,w,h,fill,stroke)=>{
        ctx.beginPath();
        ctx.moveTo(x-w/2+15,y);ctx.lineTo(x+w/2-15,y);
        ctx.lineTo(x+w/2,y+15);ctx.lineTo(x+w/2,y+h*.78);
        ctx.lineTo(x,y+h);ctx.lineTo(x-w/2,y+h*.78);
        ctx.lineTo(x-w/2,y+15);ctx.closePath();
        ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=2.5;ctx.stroke();
    };
    const drawSlot=(item,x,y,w,negative=false)=>{
        const accent=negative?'#f2b78b':'#f6cb58';
        txt(tr(item.award),x,y+37,31,accent,'900','center',w-10);
        if(item.winners.length>1)txt(tr('Empate'),x,y+61,18,accent,'600');
        if(!item.winners.length){txt(tr('Sem registros'),x,y+122,22,'#c4d3c7','600','center',w-16);return;}
        item.winners.forEach((p,j)=>{
            const cardY=y+74+j*198;
            const cardWidth=Math.min(w-16,208);
            shield(x,cardY,cardWidth,184,negative?'#38291e':'#132a1b',accent);
            ctx.beginPath();ctx.arc(x,cardY+49,34,0,Math.PI*2);ctx.fillStyle='#102218';ctx.fill();ctx.strokeStyle=accent;ctx.lineWidth=3;ctx.stroke();
            txt(initials(p.name),x,cardY+58,27,accent,'800');
            txt(p.name,x,cardY+112,27,'#fff','800','center',cardWidth-16);
            txt(p.value+' '+tr(item.unit),x,cardY+140,20,'#dce7dd','700','center',cardWidth-16);
        });
    };
    let y=top+16;
    drawSlot(attack,center,y,colWidth);
    y+=heights[0];
    drawSlot(midfield[0],W*.31,y,colWidth);
    drawSlot(midfield[1],W*.69,y,colWidth);
    y+=heights[1];
    drawSlot(keeper,center,y,colWidth);
    drawSlot(low,W-pad-140,y,256,true);
    txt(tr('Destaques por fundamento • Empates preservados'),center,canvas.height-27,20,'#b0c5b7');
    return canvas.toDataURL('image/png');
}
export default function AwardFormation({day,date,groupName}) {
    const {t:tr,language:uiLocale}=useUiTranslation();

    const [status,setStatus]=useState('');
    const [busy,setBusy]=useState(false);
    const attack=award(day,'goals');
    const midfield=[award(day,'assists'),award(day,'tackles')];
    const keeper=award(day,'saves');
    const low=award(day,'failures');
    const share=async()=>{
        setBusy(true);setStatus('');
        try {
            const dataUrl=await drawShareImage({attack,midfield,keeper,low,date,groupName,tr});
            const {shareReportImages}=await import('../../native/reportSharing');
            const sessionSuffix=day.id?'-'+String(day.id).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,70):'';
            const result=await shareReportImages({title:tr('Destaques da pelada'),text:'Rei da Pelada • '+date,images:[{filename:'destaques-'+day.date+sessionSuffix+'.png',dataUrl}]});
            if(result.method==='download')setStatus('Imagem baixada. Você pode enviar pelo WhatsApp.');
        } catch(e){if(e?.name!=='AbortError')setStatus('Não foi possível compartilhar a imagem. Tente novamente.');}
        finally{setBusy(false);}
    };
    return <div className="rdp-formation-layout rdp-formation-fixed">
        <div className="rdp-pitch">
            <div className="rdp-pitch-markings" aria-hidden="true"><i/><b/><em/></div>
            <div className="rdp-pitch-row rdp-pitch-attack">
                <span className="rdp-pitch-line-label">{tr("ATAQUE")}</span>
                <div className="rdp-pitch-slots is-single"><AwardSlot item={attack}/></div>
            </div>
            <div className="rdp-pitch-row rdp-pitch-midfield">
                <span className="rdp-pitch-line-label">{tr("MEIO-CAMPO")}</span>
                <div className="rdp-pitch-slots is-pair">{midfield.map(item=><AwardSlot item={item} key={item.key}/>)}</div>
            </div>
            <div className="rdp-pitch-row rdp-pitch-goal">
                <span className="rdp-pitch-line-label">{tr("GOL")}</span>
                <div className="rdp-pitch-bottom">
                    <div className="rdp-keeper-slot"><AwardSlot item={keeper}/></div>
                    <div className="rdp-formation-low"><AwardSlot item={low}/></div>
                </div>
            </div>
        </div>
        <div className="rdp-formation-share">
            <p className="text-xs text-gray-400">{tr("Um jogador pode aparecer em mais de uma conquista.")}</p>
            <button type="button" onClick={share} disabled={busy} className="rdp-primary"><LucideShare2 size={19}/>{busy?tr("Preparando…"):tr("Compartilhar escalação")}</button>
            {status&&<p role="status" className="text-xs text-yellow-200">{tr(status)}</p>}
        </div>
    </div>;
}
