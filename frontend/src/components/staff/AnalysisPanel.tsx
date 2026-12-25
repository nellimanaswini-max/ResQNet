import { useEffect, useState } from "react";
import { authorized } from "@/lib/api";
import { label } from "./useDesk";

type Analysis = {
  state:"queued"|"running"|"failed"|"ready"|"skipped"|"unavailable";
  model:string|null;
  suggested_priority:string|null;
  rationale:string|null;
  decision:"manual"|"matched"|"overridden"|null;
};
type Props={url:string;pending:boolean;display:(priority:string|null)=>void};

export default function AnalysisPanel({url,pending,display}:Props){
  const [data,setData]=useState<Analysis>();
  const [error,setError]=useState(false);
  const [busy,setBusy]=useState(false);
  const [attempt,reload]=useState(0);

  useEffect(()=>{
    let active=true;
    let timer:ReturnType<typeof setTimeout>;
    async function read(){
      try {
        const value=await authorized<Analysis>({url});
        if(!active)return;
        setData(value);
        setError(false);
        display(value.state==="ready"?value.suggested_priority:null);
        if(value.state==="queued" || value.state==="running")timer=setTimeout(read,2500);
      } catch {
        if(active){setError(true);display(null);}
      }
    }
    void read();
    return ()=>{active=false;clearTimeout(timer);};
  },[url,attempt,display]);

  async function retry(){
    setBusy(true);
    try {
      await authorized({url,method:"POST"});
      reload(i=>i+1);
    } catch {setError(true);}
    finally {setBusy(false);}
  }

  return <section aria-label="AI analysis" aria-live="polite" className="space-y-2 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm">
    <h3 className="font-semibold text-teal-950">AI suggestion · Advisory only</h3>
    {error ? <>
      <p>Analysis could not be loaded.</p>
      <button className="font-semibold underline" onClick={()=>reload(i=>i+1)}>Refresh analysis</button>
    </> : data?.state==="ready" && data.suggested_priority ? <>
      <p className="font-semibold">{label(data.suggested_priority)} priority · {data.model}</p>
      <p>{data.rationale}</p>
    </> : data?.state==="failed" || data?.state==="unavailable" ? <>
      <p>No AI suggestion available.</p>
      {pending && <button disabled={busy} className="font-semibold underline" onClick={retry}>
        {data.state==="failed"?"Retry analysis":"Request analysis"}
      </button>}
    </> : data?.state==="skipped" ? <p>Manual review completed before analysis.</p> :
      <p>{data?.state==="running"?"Analyzing report…":data?"Analysis queued…":"Loading analysis…"}</p>}
    {pending && <p>Verify the report and choose the priority yourself. You can review immediately.</p>}
    {data?.decision && <p className="font-medium">Operator decision · {label(data.decision)}</p>}
  </section>;
}
