import React, {useState} from 'react';
import {LucideShare2, LucideCircleAlert} from 'lucide-react';
import {rankByMetric,RANKING_METRICS} from './hallOfFameStats';

const lines = [
    {label:'ATAQUE', keys:['goals']},
    {label:'MEIO-CAMPO', keys:['assists','dribbles']},
    {label:'DEFESA', keys:['tackles']},
    {label:'GOL', keys:['saves']},
];
const initials = name => (name || '?').trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
const award = (day,key) => ({
    ...RANKING_METRICS.find(metric=>metric.key===key),
    winners:rankByMetric(day.players,key).filter(player=>player.rank===1),
});

function AwardSlot({item}) {
    return <div className="rdp-formation-slot">
        <span className="rdp-formation-award">{item.award}</span>
        {item.winners.length ? <div className="rdp-formation-winners">
            {item.winners.map(p=><div className="rdp-formation-player" key={p.id}>
                <span className="rdp-formation-avatar">{initials(p.name)}{p.photoURL&&<img src={p.photoURL} alt="" loading="lazy" decoding="async" onError={e=>{e.currentTarget.style.display="none";}}/>}</span>
                <strong>{p.name}</strong><small>{p.value} {item.unit}</small><small className="rdp-formation-position">{p.position}</small>
            </div>)}
        </div> : <small className="rdp-formation-empty">Sem registros</small>}
        {item.winners.length>1&&<span className="rdp-tie">Empate</span>}
    </div>;
}

async function drawShareImage({rows, low, date, groupName}) {
    // A tall, deterministic canvas preserves every tied winner and avoids
    // cross-origin player photos preventing export; initials identify players.
    const W=1080, pad=70, colGap=24;
    const heightFor = items => 90+Math.max(...items.map(a=>Math.max(1,a.winners.length)))*108;
    const height=rows.reduce((sum,row)=>sum+heightFor(row.items),0);
    const lowHeight=heightFor([low]);
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=240+height+lowHeight+135;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
    const txt=(str,x,y,size,color='#f5f7f4',weight='600',align='center',maxWidth=W-2*pad)=>{
        ctx.fillStyle=color;ctx.font=weight+' '+size+'px system-ui, sans-serif';ctx.textAlign=align;ctx.fillText(String(str),x,y,maxWidth);
    };
    ctx.fillStyle='#0b1710';ctx.fillRect(0,0,W,canvas.height);
    txt('REI DA PELADA',pad,66,25,'#f6cb58','800','left');
    txt('Destaques da pelada',pad,130,57,'#fff','900','left');
    txt((groupName?groupName+'  •  ':'')+date,pad,178,25,'#b0c5b7','600','left');
    const top=210,bottom=top+height;
    ctx.fillStyle='#235a38';ctx.fillRect(pad,top,W-2*pad,height);
    for(let y=top;y<bottom;y+=150){ctx.fillStyle='#ffffff0b';ctx.fillRect(pad,y,W-2*pad,75);}
    ctx.strokeStyle='#b7e5bc60';ctx.lineWidth=3;ctx.strokeRect(pad+16,top+16,W-2*pad-32,height-32);
    ctx.beginPath();ctx.moveTo(pad+16,top+height/2);ctx.lineTo(W-pad-16,top+height/2);ctx.stroke();
    ctx.beginPath();ctx.arc(W/2,top+height/2,125,0,Math.PI*2);ctx.stroke();
    const drawItems=(items,y,label,accent)=>{
        txt(label,W/2,y+36,22,accent,'800');
        const cw=(W-2*pad-colGap*(items.length+1))/items.length;
        items.forEach((a,i)=>{
            const x=pad+colGap+cw/2+i*(cw+colGap);
            txt(a.award+(a.winners.length>1?' • empate':''),x,y+70,25,accent,'800','center',cw);
            if(!a.winners.length){txt('Sem registros',x,y+130,24,'#c4d3c7');return;}
            a.winners.forEach((p,j)=>{
                const py=y+122+j*108;
                ctx.beginPath();ctx.arc(x-cw/2+33,py,28,0,Math.PI*2);ctx.fillStyle='#102218';ctx.fill();
                txt(initials(p.name),x-cw/2+33,py+8,22,'#f6cb58','800');
                txt(p.name,x-cw/2+78,py-4,28,'#fff','800','left',cw-83);
                txt(p.value+' '+a.unit+(p.position?' • '+p.position:''),x-cw/2+78,py+27,19,'#dce7dd','600','left',cw-83);
            });
        });
    };
    let y=top;rows.forEach(row=>{drawItems(row.items,y,row.label,'#f6cb58');y+=heightFor(row.items);});
    ctx.fillStyle='#291f17';ctx.fillRect(pad,bottom+18,W-2*pad,lowHeight);
    drawItems([low],bottom+18,'DESTAQUE À PARTE','#f2b78b');
    txt('Destaques por fundamento • Empates preservados',W/2,canvas.height-32,20,'#b0c5b7');
    return canvas.toDataURL('image/png');
}

export default function AwardFormation({day,date,groupName}) {
    const [status,setStatus]=useState('');
    const [busy,setBusy]=useState(false);
    const rows=lines.map(line=>({...line,items:line.keys.map(key=>award(day,key))}));
    const low=award(day,'failures');
    const share=async()=>{
        setBusy(true);setStatus('');
        try {
            const dataUrl=await drawShareImage({rows,low,date,groupName});
            const {shareReportImages}=await import('../../native/reportSharing');
            const result=await shareReportImages({title:'Destaques da pelada',text:'Rei da Pelada • '+date,images:[{filename:'destaques-'+day.date+'.png',dataUrl}]});
            if(result.method==='download')setStatus('Imagem baixada. Você pode enviar pelo WhatsApp.');
        } catch(e){if(e?.name!=='AbortError')setStatus('Não foi possível compartilhar a imagem. Tente novamente.');}
        finally{setBusy(false);}
    };
    return <div className="rdp-formation-layout">
        <div className="rdp-pitch">
            <div className="rdp-pitch-markings" aria-hidden="true"><i/><b/><em/></div>
            {rows.map(row=><div className="rdp-pitch-row" key={row.label}><span className="rdp-pitch-line-label">{row.label}</span><div className={'rdp-pitch-slots '+(row.items.length===1?'is-single':'is-pair')}>{row.items.map(item=><AwardSlot key={item.key} item={item}/>)}</div></div>)}
        </div>
        <aside className="rdp-formation-side">
            <div className="rdp-formation-low"><div className="rdp-formation-side-label"><LucideCircleAlert size={18}/> Destaque à parte</div><AwardSlot item={low}/></div>
            <button type="button" onClick={share} disabled={busy} className="rdp-primary w-full"><LucideShare2 size={19}/>{busy?'Preparando…':'Compartilhar escalação'}</button>
            <p className="text-xs text-gray-400">Destaques por fundamento. Um jogador pode aparecer em mais de uma conquista.</p>
            {status&&<p role="status" className="text-xs text-yellow-200">{status}</p>}
        </aside>
    </div>;
}