import { Updates,type Thread } from "./Updates";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { LocateFixed, Map } from "lucide-react";
import { Button } from "@/components/ui/button";
import { label } from "./useDesk";

const AreaMap=dynamic(()=>import("./QueueMap"),{ssr:false});
type Coordinates={latitude:number;longitude:number};
export type Opportunity=Coordinates & Thread & {
  id:string; category:string; priority:string; description:string; version:number; created_at:string;
};
const levels=["critical","high","medium","low","unrated"];
const colors=["bg-red-100 text-red-900","bg-orange-100 text-orange-900","bg-blue-100 text-blue-900","bg-teal-100 text-teal-900","bg-slate-100 text-slate-800"];

function distance(a:Coordinates,b:Coordinates){
  const r=Math.PI/180;
  const h=Math.sin((b.latitude-a.latitude)*r/2)**2+
    Math.cos(a.latitude*r)*Math.cos(b.latitude*r)*Math.sin((b.longitude-a.longitude)*r/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}

export default function Opportunities({items,active,busy,claim}:{
  items:Opportunity[];active:boolean;busy:boolean;claim:(task:Opportunity)=>Promise<void>;
}){
  const [origin,setOrigin]=useState<Coordinates>();
  const [sort,setSort]=useState("recent");
  const [category,setCategory]=useState("");
  const [map,setMap]=useState(false);
  const [selected,select]=useState("");
  const [notice,setNotice]=useState("");
  const [confirm,setConfirm]=useState("");
  function locate(){
    const fail=()=>setNotice("Location unavailable. You can still browse by priority.");
    if(!navigator.geolocation)return fail();
    setNotice("Finding your location…");
    navigator.geolocation.getCurrentPosition(({coords})=>{
      setOrigin(coords);setSort("nearest");setNotice("");
    },fail,{timeout:10000});
  }
  const rows=useMemo(()=>items.filter(i=>!category||i.category===category).map(i=>({
    ...i,location_label:i.description,km:origin?distance(origin,i):0
  })).sort((a,b)=>{
    if(sort==="recent")return Date.parse(b.created_at)-Date.parse(a.created_at);
    const rank=levels.indexOf(a.priority)-levels.indexOf(b.priority);
    return sort==="nearest"?a.km-b.km||rank:rank||a.km-b.km;
  }),[items,category,sort,origin]);
  return <section className="mt-7 space-y-4">
    <h2 className="text-2xl font-semibold">Where you can help</h2>
    <p className="text-sm text-slate-600">New citizen reports appear immediately. Reports may be unverified. Areas and straight-line distances are approximate. Your position stays in this browser.</p>
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <select aria-label="Sort tasks" className="rounded-lg border p-3" value={sort} onChange={e=>setSort(e.target.value)}>
        <option value="priority">Highest priority</option><option value="recent">Newest first</option><option value="nearest" disabled={!origin}>Nearest first</option>
      </select>
      <select aria-label="Filter by category" className="max-w-full rounded-lg border p-3" value={category} onChange={e=>setCategory(e.target.value)}>
        <option value="">All categories</option>
        {[...new Set([...items.map(i=>i.category),category])].filter(Boolean).map(c=><option key={c} value={c}>{label(c)}</option>)}
      </select>
      <Button onClick={locate}><LocateFixed size={16}/>Use my location</Button>
      <button className="flex items-center gap-2 p-2 font-semibold text-primary" aria-pressed={map} onClick={()=>setMap(!map)}><Map size={17}/>{map?"Hide map":"Show map"}</button>
    </div>
    <p role="status">{notice}</p>
    {map && rows.length>0 && <AreaMap items={rows} selected={selected} select={id=>{select(id);document.getElementById(id)?.focus();}}/>}
    {!rows.length?<p className="rounded-xl border bg-white p-6">{category?"No matching tasks.":"No open tasks right now."}</p>:<>
      {active && <p>Finish your current assignment before taking another.</p>}
      <div className="grid gap-4 md:grid-cols-2">{rows.map(task=>
        <article key={task.id} id={task.id} tabIndex={-1} className="min-w-0 space-y-3 break-words rounded-2xl border bg-white p-5 focus:ring-2 focus:ring-teal-700">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={"rounded-full px-3 py-1 text-sm font-semibold "+colors[levels.indexOf(task.priority)]}>{label(task.priority)} priority</span>
            {origin && <strong>~{Math.round(task.km)} km away</strong>}
          </div>
          <h3 className="text-lg font-semibold">{label(task.category)}</h3>
          <p>{task.description}</p>
          <p className="text-sm text-slate-600">Reported {new Date(task.created_at).toLocaleString()}</p>
          <Updates item={task}/>
          {confirm===task.id && !active ? <div className="flex flex-wrap gap-3">
            <Button disabled={busy} onClick={()=>{setConfirm("");void claim(task);}}>Confirm help</Button>
            <button onClick={()=>setConfirm("")}>Cancel</button>
          </div>:<Button disabled={active||busy} onClick={()=>setConfirm(task.id)}>I can help</Button>}
        </article>)}</div>
    </>}
  </section>;
}
