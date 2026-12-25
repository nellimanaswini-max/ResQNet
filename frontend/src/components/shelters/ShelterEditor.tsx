import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authorized } from "@/lib/api";

export type Shelter = {
  id:string; name:string; address:string; latitude:number; longitude:number;
  capacity:number; occupied:number; remaining:number; is_open:boolean; version:number; updated_at:string;
};

type Props = {site?:Shelter; close:()=>void; reload:()=>Promise<void>};
const input="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-3 font-normal";

export default function ShelterEditor({site,close,reload}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [conflict,setConflict]=useState(false);
  useEffect(()=>{dialog.current?.showModal();},[]);

  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy || conflict) return;
    const fields=new FormData(e.currentTarget);
    const counts={
      capacity:Number(fields.get("capacity")), occupied:Number(fields.get("occupied")),
      is_open:fields.has("is_open")
    };
    if(counts.occupied>counts.capacity){
      setError("Occupancy cannot exceed capacity.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if(site){
        await authorized({url:"/shelters/"+site.id,method:"PATCH",data:{version:site.version,...counts}});
      } else {
        await authorized({url:"/shelters",method:"POST",data:{
          ...counts,name:fields.get("name"),address:fields.get("address"),
          latitude:Number(fields.get("latitude")),longitude:Number(fields.get("longitude"))
        }});
      }
      await reload();
      dialog.current?.close();
    } catch(e) {
      if(axios.isAxiosError(e) && e.response?.status===409){
        setConflict(true);
        await reload();
      }
      setError((axios.isAxiosError(e) && e.response?.data?.message) || "Save not confirmed. Refresh the list before trying again.");
    } finally {setBusy(false);}
  }

  return <dialog ref={dialog} onClose={close} onCancel={e=>{if(busy)e.preventDefault()}}
    aria-labelledby="site-title" className="max-h-[92dvh] w-[min(94vw,32rem)] rounded-2xl p-6 text-slate-900 backdrop:bg-slate-950/50">
    <div className="mb-5 flex items-center justify-between gap-3">
      <h2 id="site-title" className="min-w-0 break-words text-xl font-semibold">{site ? "Update "+site.name : "Add shelter"}</h2>
      <button aria-label="Close editor" className="p-2" disabled={busy} onClick={()=>dialog.current?.close()}><X size={20}/></button>
    </div>
    <form onSubmit={submit}>
      <fieldset disabled={busy || conflict} className="min-w-0 space-y-4 text-sm font-semibold">
        {!site && <>
          <label className="block">Shelter name<input name="name" className={input} required maxLength={120}/></label>
          <label className="block">Address<input name="address" className={input} required maxLength={240}/></label>
          <div className="grid grid-cols-2 gap-3">
            <label>Latitude<input name="latitude" type="number" step="any" min="-90" max="90" required className={input}/></label>
            <label>Longitude<input name="longitude" type="number" step="any" min="-180" max="180" required className={input}/></label>
          </div>
        </>}
        <div className="grid grid-cols-2 gap-3">
          <label>Capacity<input name="capacity" defaultValue={site?.capacity} type="number" min="1" max="2147483647" required className={input}/></label>
          <label>Occupied<input name="occupied" defaultValue={site?.occupied ?? 0} type="number" min="0" max="2147483647" required className={input}/></label>
        </div>
        <label className="flex items-center gap-3"><input className="size-5 accent-teal-800" type="checkbox" name="is_open" defaultChecked={site?.is_open ?? true}/>Open to citizens</label>
        {error && <p role="alert" className="text-red-800">{error}</p>}
        <Button className="w-full">{busy?"Saving…":"Save shelter"}</Button>
      </fieldset>
    </form>
  </dialog>;
}
