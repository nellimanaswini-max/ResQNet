import { useState } from "react";
import { ChartColumn, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { label, useDesk } from "@/components/staff/useDesk";
import Distribution from "./Distribution";

type Summary = {
  total:number; by_status:Record<string,number>; by_priority:Record<string,number>;
  median_resolution_minutes:number|null; timed_resolutions:number;
};
type Filters = {start:string;end:string;status:string;priority:string};
const all:Filters={start:"",end:"",status:"",priority:""};

function dateKey(date:Date){
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
}

function endpoint(filters:Filters){
  const params=new URLSearchParams();
  if(filters.start)params.set("from",new Date(filters.start+"T00:00:00").toISOString());
  if(filters.end){
    const exclusive=new Date(filters.end+"T00:00:00");
    exclusive.setDate(exclusive.getDate()+1);
    params.set("to",exclusive.toISOString());
  }
  if(filters.status)params.set("status",filters.status);
  if(filters.priority)params.set("priority",filters.priority);
  return "/analytics/summary?"+params.toString();
}

function Results({filters,change}:{filters:Filters;change:(f:Filters)=>void}){
  const {data,error,refresh}=useDesk<Summary>(endpoint(filters));
  const median=data?.median_resolution_minutes;
  const duration=median==null?"—":median>0 && median<0.1?"<0.1 min":Number(median.toFixed(1))+" min";
  return <>
    <div className="my-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p>{filters.start||"First report"} through {filters.end||"latest report"} · Local time</p>
      <button onClick={()=>refresh()} className="flex items-center gap-2 font-semibold text-primary"><RefreshCw size={15}/>Refresh analytics</button>
    </div>
    {error ? <p role="alert" className="text-red-800">{error}</p> : !data ? <p role="status">Loading analytics…</p> :
      !data.total ? <p className="rounded-xl bg-slate-50 p-5" role="status">No incidents match these filters.</p> :
      <>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-live="polite">
          {Object.entries({"Reports":data.total,"Open":data.total-data.by_status.resolved,
            "Resolved":data.by_status.resolved,"Median resolution":duration}).map(([name,value])=>
            <div key={name} className="min-w-0 break-words rounded-xl bg-teal-50 p-4">
              <dt className="text-sm text-teal-900">{name}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
            </div>)}
        </dl>
        <p className="my-4 text-sm text-slate-600">{data.timed_resolutions ?
          "Median time from reporting to closure across "+data.timed_resolutions+" resolved incident"+(data.timed_resolutions===1?"":"s")+"." :
          "No completed resolutions to measure."} Select a bar to filter both charts.</p>
        <div className="grid gap-4 md:grid-cols-2">
          <Distribution title="Current status" counts={data.by_status} total={data.total} selected={filters.status}
            select={status=>change({...filters,status})}/>
          <Distribution title="Operator priority" counts={data.by_priority} total={data.total} selected={filters.priority}
            select={priority=>change({...filters,priority})}/>
        </div>
      </>}
  </>;
}

export default function Analytics(){
  const [filters,change]=useState(all);
  const [start,setStart]=useState("");
  const [end,setEnd]=useState("");
  const invalid=!!(start && end && start>end);
  function range(days:number){
    const today=new Date();
    const first=new Date(today);
    first.setDate(today.getDate()-days+1);
    const start=days?dateKey(first):"",end=days?dateKey(today):"";
    setStart(start);setEnd(end);
    change({...all,start,end});
  }
  return <section id="analytics" aria-labelledby="analytics-heading" className="mt-8 scroll-mt-4 rounded-2xl border bg-white p-5 sm:p-6">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
      <h2 id="analytics-heading" className="flex items-center gap-2 text-xl font-semibold"><ChartColumn size={22}/>Incident analytics</h2>
      <div className="flex flex-wrap gap-4 text-sm font-semibold text-primary">
        <button onClick={()=>range(7)}>Last 7 days</button>
        <button onClick={()=>range(30)}>Last 30 days</button>
        <button onClick={()=>range(0)}>Reset filters</button>
      </div>
    </div>
    <form className="flex flex-wrap items-end gap-3 text-sm" onSubmit={e=>{
      e.preventDefault();
      if(!invalid)change({...filters,start,end});
    }}>
      <label className="min-w-0 flex-auto basis-44">Reported from
        <input className="mt-1 block w-full min-w-0 rounded-lg border p-3" type="date" min="0002-01-01" max="9998-12-31" value={start} onChange={e=>setStart(e.target.value)}/>
      </label>
      <label className="min-w-0 flex-auto basis-44">Through
        <input className="mt-1 block w-full min-w-0 rounded-lg border p-3" type="date" min="0002-01-01" max="9998-12-31" value={end} onChange={e=>setEnd(e.target.value)}/>
      </label>
      <Button disabled={invalid}>Apply dates</Button>
    </form>
    {invalid && <p role="alert" className="mt-2 text-sm text-red-800">The end date cannot precede the start date.</p>}
    <div className="mt-3 flex flex-wrap gap-2">
      {(["status","priority"] as const).map(key=>filters[key] &&
        <button key={key} className="rounded-full bg-teal-100 px-3 py-1 text-sm" onClick={()=>change({...filters,[key]:""})}>
          {label(filters[key])} ×
        </button>)}
    </div>
    <Results key={endpoint(filters)} filters={filters} change={change}/>
  </section>;
}
