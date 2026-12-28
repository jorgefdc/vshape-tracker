import React, {useEffect, useState} from "react";

const bridge = window.NaturalAndroid;
export function useAndroidUpdates(idle) {
  useEffect(() => {
    if(!bridge?.ready) return;
    window.nsApplyIfIdle = () => {
      if(idle && !document.hidden && !document.querySelector("input:focus, textarea:focus, select:focus, [role=dialog], .ft-head"))
        bridge.applyUI();
    };
    return () => { delete window.nsApplyIfIdle; };
  },[idle]);
  useEffect(() => {bridge?.ready?.()},[]);
}

export default function AndroidUpdates(){
  const [status, setStatus] = useState("");
  useEffect(()=>{
    if(!bridge?.uiStatus)return;
    const refresh=()=>setStatus(bridge.uiStatus());
    refresh();
    const timer=setInterval(refresh,2000);
    return ()=>clearInterval(timer);
  },[]);
  if(!status)return null;
  return <section className="card">
    <h2>Atualizações do aplicativo</h2>
    <p role="status">{status}</p>
    {status==="Atualização pronta"&&<button className="outline" onClick={()=>bridge.applyUI()}>Aplicar e reabrir</button>}
    <p className="hint">O Android verifica a interface ao abrir. Seus registros ficam neste aparelho.</p>
  </section>;
}
