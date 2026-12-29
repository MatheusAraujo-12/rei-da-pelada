import React,{useLayoutEffect,useState} from 'react';

// Keep the session controller mounted while only its presentation is hidden.
// The parent keys this by authenticated account and active group.
export default function RetainedMatchView({visible,resumable=false,children}){
    const [activated,setActivated]=useState(()=>visible||resumable);
    useLayoutEffect(()=>{if(visible||resumable)setActivated(true);},[visible,resumable]);
    if(!activated&&!visible&&!resumable)return null;
    return <section aria-hidden={!visible} hidden={!visible} style={visible?undefined:{display:'none'}}>{children}</section>;
}
