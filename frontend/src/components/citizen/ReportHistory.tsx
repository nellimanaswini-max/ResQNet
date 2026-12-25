import { ChevronDown, CircleCheck, MapPin, Search } from "lucide-react";
import { authorized } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { type Report, status, steps } from "./reports";

function CloseReport({id,refresh}:{id:string;refresh:()=>void}){
  const [confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  return <div className="mx-6 mb-6 space-y-3">
    {confirm ? <>
      <p>Has everyone received the help they need? This closes the request for all volunteers.</p>
      <div className="flex flex-wrap gap-4">
        <Button disabled={busy} onClick={async()=>{
          setBusy(true);setError("");
          try{
            await authorized({method:"PATCH",url:"/incidents/"+id+"/resolve",data:{public_summary:"Citizen confirmed that help is complete."}});
            refresh();
          }catch{setError("Closure not confirmed. Refresh reports before retrying.");setBusy(false);}
        }}>Confirm closure</Button>
        <button disabled={busy} onClick={()=>setConfirm(false)}>Keep open</button>
      </div>
    </>:<Button onClick={()=>setConfirm(true)}>Help received</Button>}
    {error && <p role="alert">{error}</p>}
  </div>;
}

export default function ReportHistory({reports,demo,refresh}:{reports:Report[]; demo:boolean;refresh:()=>void}) {
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("All");
  const matches = reports.filter(item =>
    [item.id,item.title,item.location,item.description].join(" ").toLowerCase().includes(query.trim().toLowerCase()) &&
    (filter === "All" || status(item) === filter));
  return <>
    <div className="grid gap-3 border-b p-5 sm:grid-cols-[1fr_auto]">
      <label className="flex items-center gap-3 rounded-lg border border-slate-300 px-3 focus-within:ring-2 focus-within:ring-primary">
        <Search size={18} aria-hidden/>
        <input type="search" aria-label="Search reports" placeholder="Search by ID, incident or location" value={query}
          onChange={e=>setQuery(e.target.value)} className="min-w-0 flex-1 py-3 text-sm outline-none"/>
      </label>
      <select aria-label="Filter by status" value={filter} onChange={e=>setFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white p-3 text-sm">
        <option value="All">All statuses</option>
        {steps.map(step=><option key={step}>{step}</option>)}
      </select>
    </div>
    <p role="status" className="px-6 pt-4 text-sm text-slate-600">{matches.length} of {reports.length} {demo ? "sample reports" : "reports"}</p>
    {matches.length === 0 && <div className="p-6">No matching reports. <button className="font-semibold text-primary underline" onClick={()=>{setFilter("All");setQuery("");}}>Clear filters</button></div>}
    {matches.map(item=><details key={item.id} className="group border-b last:border-0">
      <summary className="grid cursor-pointer list-none grid-cols-[1fr_auto] items-center gap-3 px-6 py-5 hover:bg-slate-50 sm:grid-cols-[1fr_auto_auto]">
        <span className="min-w-0 break-words">
          <span className="block break-all text-xs font-medium text-slate-600">{item.id} · {item.day}</span>
          <strong className="my-1 block">{item.title}</strong>
          <span className="flex items-center gap-1 text-sm text-slate-600"><MapPin size={14} aria-hidden/>{item.location}</span>
        </span>
        <span className={"col-start-1 row-start-2 sm:col-start-2 sm:row-start-1 w-fit rounded-full px-3 py-1 text-xs font-semibold " + (status(item)==="Resolved"?"bg-teal-50 text-teal-900":"bg-amber-50 text-amber-900")}>{status(item)}</span>
        <ChevronDown className="col-start-2 row-start-1 group-open:rotate-180 sm:col-start-3" aria-hidden size={18}/>
      </summary>
      {item.description && <div className="mx-6 mb-4 break-words text-sm">
        <p className="whitespace-pre-wrap">{item.description}</p>
        <p className="mt-2 text-slate-600">Coordinates: {item.coordinates?.join(", ")}</p>
      </div>}
      <ol aria-label="Status timeline" className="mx-6 mb-5 rounded-xl bg-slate-50 p-5">
        {item.times.map((time,i)=><li key={i} className="flex flex-wrap items-center gap-2 py-2 text-sm">
          <CircleCheck className="text-primary" size={16} aria-hidden/>{item.labels?.[i] ?? steps[i]}<time className="ml-auto tabular-nums">{time}</time>
          {item.messages && <p className="w-full break-words text-slate-600">{item.messages[i]}</p>}
        </li>)}
      </ol>
    {!demo && status(item)!=="Resolved" && <CloseReport id={item.id} refresh={refresh}/>}
    </details>)}
  </>;
}
