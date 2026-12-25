import Allocations from "@/components/resources/Allocations";
import type { InventoryDesk } from "@/components/resources/Inventory";
import AnalysisPanel from "./AnalysisPanel";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { type Actions, type Incident, label } from "./useDesk";

const input="mt-2 block w-full rounded-lg border border-slate-300 bg-white p-3 font-normal";
export const priorities=["critical","high","medium","low"];

export default function IncidentPanel({item,desk,inventory}:{item:Incident;desk:Actions;inventory:InventoryDesk}) {
  const [displayed,setDisplayed]=useState<string|null>(null);
  const key=useRef({person:"",id:""});
  const url="/incidents/"+item.id;
  const people=desk.data?.volunteers ?? [];
  const version=item.version;
  return <article className="min-w-0 space-y-4 break-words rounded-2xl border bg-white p-6">
    <p className="text-sm font-semibold text-primary">{label(item.status)} · {item.priority ? label(item.priority)+" priority":"Awaiting review"}</p>
    <h2 className="text-2xl font-semibold">{label(item.category)}</h2>
    <p className="break-all text-xs text-slate-600">{item.id} · {new Date(item.created_at).toLocaleString()}</p>
    <p className="whitespace-pre-wrap">{item.description}</p>
    <p className="rounded-lg bg-slate-50 p-4">{item.location_label}<br/><span className="text-sm text-slate-600">{item.latitude}, {item.longitude}</span></p>
    <AnalysisPanel url={url+"/analysis"} pending={item.status==="reported"} display={setDisplayed}/>
    {item.review_reason && <p>Internal review · {item.review_reason}</p>}
    {item.task_status && <p>Volunteer · {item.volunteer} · {label(item.task_status)}</p>}
    {item.public_summary && <p>Resolution · {item.public_summary}</p>}
    <fieldset disabled={desk.busy} className="min-w-0 text-sm font-semibold">
      {item.status==="reported" && <form className="space-y-4" onSubmit={e=>{
        e.preventDefault();
        const data=Object.fromEntries(new FormData(e.currentTarget));
        void desk.change({url:url+"/review",data:{...data,version,displayed_priority:displayed}});
      }}>
        <label className="block">Priority<select className={input} required name="priority">
          <option value="">Choose priority</option>{priorities.map(p=><option key={p} value={p}>{label(p)}</option>)}
        </select></label>
        <label className="block">Internal reason<textarea name="review_reason" className={input} required maxLength={500}/></label>
        <Button>Save review</Button>
      </form>}
      {item.status==="reviewed" && (people.length ? <form onSubmit={e=>{
        e.preventDefault();
        const person=String(new FormData(e.currentTarget).get("person"));
        if(key.current.person!==person) key.current={person,id:crypto.randomUUID()};
        void desk.change({url:url+"/assignments",method:"POST",headers:{"Idempotency-Key":key.current.id},data:{volunteer_id:person,version}});
      }}>
        <label>Available volunteer<select name="person" required className={input}>
          <option value="">Select volunteer</option>{people.map(p=><option value={p.id} key={p.id}>{p.display_name} · {p.id.slice(0,8)}</option>)}
        </select></label>
        <Button className="mt-4">Offer assignment</Button>
      </form> : <p>No volunteers available. Refresh when a volunteer goes on duty.</p>)}
      {item.status==="in_progress" && item.task_status==="completed" && <form onSubmit={e=>{
        e.preventDefault();
        void desk.change({url:url+"/resolve",data:{version,public_summary:new FormData(e.currentTarget).get("summary")}});
      }}>
        <label>Public resolution summary<textarea className={input} name="summary" required maxLength={500}/></label>
        <Button className="mt-4">Resolve incident</Button>
      </form>}
    </fieldset>
    {item.status!=="reported" && <Allocations item={item} desk={desk} inventory={inventory}/>}
  </article>;
}
