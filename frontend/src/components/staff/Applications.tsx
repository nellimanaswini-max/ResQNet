import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useDesk } from "./useDesk";

type Applicant={id:string;display_name:string;email:string;created_at:string};
const url="/admin/applications";

export default function Applications(){
  const {data,refresh,busy,change,error}=useDesk<Applicant[]>(url);
  const [confirm,setConfirm]=useState("");
  return <section aria-label="Volunteer applications" className="mb-8 rounded-xl border bg-white p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-semibold">Volunteer applications {data && "("+data.length+")"}</h2>
      <button className="text-primary underline" disabled={busy} onClick={()=>void refresh()}>Refresh applications</button>
    </div>
    {error && <p role="alert" className="text-red-800">{error}</p>}
    <div aria-live="polite">
      {data?.length===0 && <p className="mt-3 text-slate-600">No pending applications.</p>}
      {data?.map(person=><div key={person.id} className="mt-4 flex flex-wrap items-center gap-4 border-t pt-4">
        <div className="mr-auto min-w-0 break-all">
          <strong>{person.display_name}</strong>
          <p>{person.email}</p>
          <p className="text-sm text-slate-600">Applied {new Date(person.created_at).toLocaleDateString()}</p>
        </div>
        {(["approve","decline"] as const).map(action=>{
          const key=person.id+action;
          return <Button key={action} disabled={busy} onClick={()=>{
            if(confirm!==key){setConfirm(key);return;}
            setConfirm("");
            void change({url:url+"/"+person.id+"/"+action});
          }}>{confirm===key?"Confirm "+action:action==="approve"?"Approve":"Decline"}</Button>;
        })}
        {confirm.startsWith(person.id) && <button onClick={()=>setConfirm("")}>Cancel</button>}
      </div>)}
    </div>
  </section>;
}
