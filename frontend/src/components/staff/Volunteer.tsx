import { Updates,type Thread } from "./Updates";
import Opportunities,{type Opportunity} from "./Opportunities";
import { Button } from "@/components/ui/button";
import { label, useDesk } from "./useDesk";

type Task = Thread & {
  incident_status:string;
  id:string; category:string; priority:string; status:string; created_at:string;
  volunteer_brief?:string; description?:string; location_label?:string; latitude?:number; longitude?:number;
};
const actions:Record<string,string[]> = {
  offered:["accepted","declined"], accepted:["in_progress"], in_progress:["completed"]
};
const names:Record<string,string> = {
  accepted:"Accept task", declined:"Decline task", in_progress:"Start work", completed:"Complete task"
};

export default function Volunteer(){
  const desk=useDesk<{items:Task[];opportunities:Opportunity[];available:boolean}>("/assignments");
  const active=desk.data?.items.find(t=>actions[t.status]);
  const history=desk.data?.items.filter(t=>!actions[t.status]);
  return <>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-3xl font-semibold">Volunteer dashboard</h1>
      <Button disabled={desk.busy} onClick={()=>desk.refresh()}>Refresh tasks</Button>
    </div>
    {desk.error && <p className="mb-4 text-red-800" role="alert">{desk.error}</p>}
    {desk.data ? <>
      <section className="banner mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6 text-white">
        <div>
          <h2 className="text-xl font-semibold">{desk.data.available?"On duty":"Off duty"}</h2>
          <p className="mt-2 text-sm">{active?"Your current assignment stays open if you go off duty.":desk.data.available?"You can receive new offers.":"You can still join requests below. Go on duty for direct offers."}</p>
        </div>
        <Button className="bg-white text-primary" disabled={desk.busy} onClick={()=>desk.change({url:"/volunteers/me",data:{available:!desk.data?.available}})}>
          {desk.data.available?"Go off duty":"Go on duty"}
        </Button>
      </section>
      <div className="mb-6 grid grid-cols-3 gap-2 text-center text-sm sm:gap-5">
        {[["Open tasks",desk.data.opportunities.length],["Active",active?1:0],["Completed",history?.filter(t=>t.status==="completed").length]].map(([name,n])=>
          <div key={name} className="rounded-xl border bg-white py-4"><strong className="block text-2xl text-primary">{n}</strong>{name}</div>)}
      </div>
      <div className="grid items-start gap-5 md:grid-cols-[3fr_2fr]">
        <section className="min-w-0 space-y-4 break-words rounded-2xl border bg-white p-6" aria-live="polite">
          <h2 className="text-xl font-semibold">Current assignment</h2>
          {active ? <>
            <p className="font-semibold text-primary">{label(active.status)} · {label(active.priority)} priority</p>
            <h3 className="text-xl">{label(active.category)}</h3>
            {active.volunteer_brief && <p className="font-semibold">{active.volunteer_brief}</p>}
            <p className="whitespace-pre-wrap">{active.description}</p>
            <p className="rounded-xl bg-slate-50 p-4">{active.location_label}<br/>{active.latitude}, {active.longitude}</p>
            {active.status!=="offered" && <a className="block font-semibold text-primary underline" target="_blank" rel="noreferrer"
              href={"https://www.google.com/maps/dir/?api=1&destination="+active.latitude+","+active.longitude}>Directions to task (Google Maps)</a>}
            {active.status!=="offered" && <Updates key={active.id} item={active} task={active.id} refresh={desk.refresh}/>}
            <div className="flex flex-wrap gap-3">{actions[active.status].map(status=>
              <Button key={status} className={status==="declined"?"border bg-white text-red-800":""} disabled={desk.busy}
                onClick={()=>desk.change({url:"/assignments/"+active.id,data:{status}})}>{names[status]}</Button>)}</div>
          </> : <p>No active assignment.</p>}
        </section>
        <section className="rounded-2xl border bg-white p-6">
          <h2 className="mb-4 text-xl font-semibold">Task history</h2>
          {history?.length ? history.map(t=><div key={t.id} className="border-t py-4">
            <strong>{label(t.category)}</strong> · {label(t.status)}
            {t.status==="completed" && <p className="my-2 text-sm">{t.incident_status==="resolved"?"Closed by citizen":"Waiting for citizen confirmation"}</p>}
            {t.status!=="declined" && <Updates item={t} task={t.status==="completed" && t.incident_status!=="resolved"?t.id:undefined} refresh={desk.refresh}/>}
            {t.volunteer_brief && <p className="break-words">{t.volunteer_brief}</p>}
            <p className="mt-1 text-sm text-slate-600">Joined or offered {new Date(t.created_at).toLocaleString()}</p>
          </div>) : <p>No previous assignments.</p>}
        </section>
      </div>
      <Opportunities items={desk.data.opportunities} active={!!active} busy={desk.busy}
        claim={task=>desk.change({url:"/opportunities/"+task.id+"/claim",method:"POST",data:{version:task.version}})}/>
    </> : !desk.error && <p>Loading assignments…</p>}
  </>;
}
