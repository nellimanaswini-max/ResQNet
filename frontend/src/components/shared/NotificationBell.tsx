import { useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import { useConnection } from "@/lib/live";
import { useDesk } from "@/components/staff/useDesk";

type Notice={id:string;incident_id:string;public_message:string;created_at:string;read_at:string|null};
type Inbox={items:Notice[];unread_count:number;has_more:boolean};

export default function NotificationBell(){
  const {status,last}=useConnection();
  const dialog=useRef<HTMLDialogElement>(null);
  const [page,setPage]=useState(1);
  const [unread,setUnread]=useState(false);
  const {data,error,busy,change,refresh}=useDesk<Inbox>("/notifications?page="+page+"&unread="+unread);
  const count=data?.unread_count ?? 0;
  function mark(id?:string){
    void change({url:id?"/notifications/"+id:"/notifications",data:{read:true}});
  }
  return <div className="flex items-center gap-2 text-sm font-normal tracking-normal">
    <span className={status==="Live"?"hidden text-primary sm:inline":"text-amber-800"}>{status}</span>
    <button className="relative rounded-lg border p-2" aria-label={"Notifications, "+count+" unread"}
      onClick={()=>{dialog.current?.showModal();void refresh();}}>
      <Bell size={20} aria-hidden/>
      {count>0 && <span className="absolute -right-2 -top-2 rounded-full bg-red-700 px-1.5 text-xs font-bold text-white">{count>99?"99+":count}</span>}
    </button>
    <dialog ref={dialog} aria-labelledby="inbox-title" className="max-h-[88dvh] w-[min(94vw,30rem)] rounded-2xl p-5 text-slate-900 backdrop:bg-slate-950/50">
      <div className="flex items-center justify-between">
        <h2 id="inbox-title" className="text-xl font-semibold">Notifications</h2>
        <button aria-label="Close notifications" className="p-2" onClick={()=>dialog.current?.close()}><X size={20}/></button>
      </div>
      <p className="text-sm text-slate-600" role="status">{count} unread · {status}{last && " · Last signal "+last}</p>
      <div className="my-4 flex flex-wrap items-center justify-between gap-3 text-sm font-semibold text-primary">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={unread} onChange={e=>{setUnread(e.target.checked);setPage(1);}}/>Unread only
        </label>
        <button onClick={()=>refresh()}>Refresh</button>
        <button disabled={!count || busy} className="disabled:text-slate-400" onClick={()=>mark()}>Mark all read</button>
      </div>
      {error && <p role="alert" className="text-red-800">{error}</p>}
      {!data && !error && <p>Loading notifications…</p>}
      {data?.items.length===0 && <p className="rounded-xl bg-slate-50 p-5">{page>1?"No more notifications.":unread?"You’re all caught up.":"No notifications yet."}</p>}
      <ul className="space-y-2">
        {data?.items.map(n=><li key={n.id} className={"break-words rounded-xl border p-4 "+(n.read_at?"":"border-teal-200 bg-teal-50")}>
          <p className="text-xs text-slate-600">Report {n.incident_id.slice(0,8)} · {new Date(n.created_at).toLocaleString()}</p>
          <p className="mt-1 text-sm">{n.public_message}</p>
          {!n.read_at && <button disabled={busy} onClick={()=>mark(n.id)} className="mt-2 text-sm font-semibold text-primary underline">Mark read</button>}
        </li>)}
      </ul>
      {(page>1 || data?.has_more) && <div className="mt-4 flex justify-between">
        <button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button>
        <span>Page {page}</span>
        <button disabled={!data?.has_more} onClick={()=>setPage(page+1)}>Next</button>
      </div>}
    </dialog>
  </div>;
}
