import Applications from "./Applications";
import Analytics from "@/components/analytics/Analytics";
import Shelters from "@/components/shelters/Shelters";
import Inventory, { useInventory } from "@/components/resources/Inventory";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import IncidentPanel,{priorities} from "./IncidentPanel";
import { useDesk,label,type Queue } from "./useDesk";

const QueueMap=dynamic(()=>import("./QueueMap"),{ssr:false});
const states=["reported","reviewed","assigned","in_progress","resolved"];
export default function Operations({owner}:{owner:boolean}){
  const inventory=useInventory();
  const desk=useDesk<Queue>("/operations/queue");
  const [status,setStatus]=useState("");
  const [priority,setPriority]=useState("");
  const [search,setSearch]=useState("");
  const [selected,select]=useState("");
  const [map,showMap]=useState(false);
  const items=useMemo(()=>desk.data?.items.filter(i=>
    (!status || i.status===status) && (!priority || i.priority===priority) &&
    [i.id,i.location_label,i.category,i.description].join(" ").toLowerCase().includes(search.toLowerCase().trim())
  ) ?? [],[desk.data,status,priority,search]);
  const item=items.find(i=>i.id===selected) ?? items[0];
  return <>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold">{owner?"Admin dashboard":"Operations Center"}</h1>
      <a href="#analytics" className="font-semibold text-primary underline">Analytics</a>
      <a href="#inventory" className="font-semibold text-primary underline">Inventory</a>
      <a href="#shelters" className="font-semibold text-primary underline">Shelters</a>
      <Button disabled={desk.busy} onClick={()=>{void desk.refresh();void inventory.refresh();}}>Refresh queue</Button>
    </div>
    {owner && <Applications/>}
    {desk.error && <p role="alert" className="mb-4 text-red-800">{desk.error}</p>}
    {desk.data ? <>
      <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {states.map(s=><button key={s} aria-pressed={status===s} onClick={()=>setStatus(status===s?"":s)}
          className={"rounded-xl border p-4 text-left text-sm "+(status===s?"bg-primary text-white":"bg-white")}>
          {label(s)}<strong className="block text-2xl">{desk.data?.items.filter(i=>i.status===s).length}</strong>
        </button>)}
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <input type="search" aria-label="Search incidents" placeholder="Search incidents or locations" className="min-w-0 flex-auto rounded-lg border p-3" value={search} onChange={e=>setSearch(e.target.value)}/>
        <select className="rounded-lg border bg-white p-3" aria-label="Priority filter" value={priority} onChange={e=>setPriority(e.target.value)}>
          <option value="">All priorities</option>{priorities.map(p=><option key={p} value={p}>{label(p)}</option>)}
        </select>
        <Button onClick={()=>showMap(!map)}>{map?"Hide map":"Show map"}</Button>
      </div>
      {map && items.length>0 && <QueueMap items={items} selected={item.id} select={select}/>}
      {item ? <div className="grid items-start gap-5 md:grid-cols-[2fr_3fr]">
        <div className="max-h-64 overflow-auto rounded-xl border bg-white md:max-h-[65vh]">
          {items.map(i=><button key={i.id} onClick={()=>select(i.id)} aria-pressed={item.id===i.id}
            className={"block w-full break-words border-b p-4 text-left "+(item.id===i.id?"bg-teal-50":"")}>
            <strong>{label(i.category)}</strong> · {i.location_label}
            <span className="mt-2 block text-sm text-slate-600">{label(i.status)} · {i.priority ?? "Unrated"} · {i.id.slice(0,8)}</span>
          </button>)}
        </div>
        <IncidentPanel key={item.id+item.version} item={item} desk={desk} inventory={inventory}/>
      </div> : <p className="rounded-xl bg-white p-6">No matching incidents.</p>}
    </> : !desk.error && <p>Loading queue…</p>}
    <Analytics/>
    <Inventory desk={inventory}/>
    <Shelters manage/>
  </>;
}
