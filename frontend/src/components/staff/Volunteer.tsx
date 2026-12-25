import { Button } from "@/components/ui/button";
import { label, useDesk } from "./useDesk";

type Task = {
  id:string; category:string; priority:string; status:string; created_at:string;
  description?:string; location_label?:string; latitude?:number; longitude?:number;
};
const actions:Record<string,string[]> = {
  offered:["accepted","declined"], accepted:["in_progress"], in_progress:["completed"]
};
const names:Record<string,string> = {
  accepted:"Accept task", declined:"Decline task", in_progress:"Start work", completed:"Complete task"
};

export default function Volunteer(){
  const desk=useDesk<{items:Task[];available:boolean}>("/assignments");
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
          <p className="mt-2 text-sm">{active?"Your current assignment stays open if you go off duty.":desk.data.available?"You can receive new offers.":"Go on duty to receive offers."}</p>
        </div>
        <Button className="bg-white text-primary" disabled={desk.busy} onClick={()=>desk.change({url:"/volunteers/me",data:{available:!desk.data?.available}})}>
          {desk.data.available?"Go off duty":"Go on duty"}
        </Button>
      </section>
      <div className="grid items-start gap-5 md:grid-cols-[3fr_2fr]">
        <section className="min-w-0 space-y-4 break-words rounded-2xl border bg-white p-6" aria-live="polite">
          <h2 className="text-xl font-semibold">Current assignment</h2>
          {active ? <>
            <p className="font-semibold text-primary">{label(active.status)} · {label(active.priority)} priority</p>
            <h3 className="text-xl">{label(active.category)}</h3>
            <p className="whitespace-pre-wrap">{active.description}</p>
            <p className="rounded-xl bg-slate-50 p-4">{active.location_label}<br/>{active.latitude}, {active.longitude}</p>
            <div className="flex flex-wrap gap-3">{actions[active.status].map(status=>
              <Button key={status} className={status==="declined"?"border bg-white text-red-800":""} disabled={desk.busy}
                onClick={()=>desk.change({url:"/assignments/"+active.id,data:{status}})}>{names[status]}</Button>)}</div>
          </> : <p>No active assignment.</p>}
        </section>
        <section className="rounded-2xl border bg-white p-6">
          <h2 className="mb-4 text-xl font-semibold">Task history</h2>
          {history?.length ? history.map(t=><div key={t.id} className="border-t py-4">
            <strong>{label(t.category)}</strong> · {label(t.status)}
            <p className="mt-1 text-sm text-slate-600">Offered {new Date(t.created_at).toLocaleString()}</p>
          </div>) : <p>No previous assignments.</p>}
        </section>
      </div>
    </> : !desk.error && <p>Loading assignments…</p>}
  </>;
}
