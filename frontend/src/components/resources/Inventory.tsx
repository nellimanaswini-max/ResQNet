import { useState } from "react";
import { Boxes } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDesk } from "@/components/staff/useDesk";
import { authorized } from "@/lib/api";
import axios from "axios";

type Stock = {
  id:string; name:string; unit:string; depot:string; on_hand:number;
  reserved:number; available:number; version:number;
};
export type InventoryDesk = ReturnType<typeof useDesk<{items:Stock[]}>>;
export function useInventory(){
  return useDesk<{items:Stock[]}>("/resources");
}
const input="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 font-normal";

function StockEditor({site,desk,close}:{site?:Stock;desk:InventoryDesk;close:()=>void}){
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const stale=site && desk.data?.items.find(row=>row.id===site.id)?.version!==site.version;
  async function save(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    const fields=new FormData(e.currentTarget);
    const on_hand=Number(fields.get("on_hand"));
    setBusy(true);
    try{
      await authorized(site ? {url:"/resources/"+site.id,method:"PATCH",data:{on_hand,version:site.version}} :
        {url:"/resources",method:"POST",data:{...Object.fromEntries(fields),on_hand}});
      await desk.refresh();
      close();
    }catch(e){
      if(axios.isAxiosError(e) && e.response?.status===409) await desk.refresh();
      setError((axios.isAxiosError(e) && e.response?.data?.message) || "Save not confirmed. Refresh stock before retrying.");
    }finally{setBusy(false);}
  }
  return <form onSubmit={save} className="mt-4 rounded-xl bg-slate-50 p-4">
    <h3 className="break-words font-semibold">{site ? "Update "+site.name+" at "+site.depot : "New inventory item"}</h3>
    <fieldset disabled={busy || !!stale} className="my-4 grid min-w-0 gap-3 text-sm font-semibold sm:grid-cols-2">
      {!site && <>
        <label>Item name<input className={input} required name="name" maxLength={120}/></label>
        <label>Unit<input className={input} required placeholder="e.g. kits" name="unit" maxLength={40}/></label>
        <label>Depot<input className={input} required name="depot" maxLength={120}/></label>
      </>}
      <label>On hand<input type="number" name="on_hand" className={input} min={site?.reserved ?? 0}
        max={2147483647} required defaultValue={site?.on_hand}/></label>
    </fieldset>
    {site && <p className="mb-3 text-sm">Include the {site.reserved} reserved {site.unit} in this count.</p>}
    {(error || stale) && <p role="alert" className="mb-3 text-red-800">{stale?"Count changed. Cancel and reopen to review current stock.":error}</p>}
    <Button disabled={busy || !!stale}>Save stock</Button>
    <button className="ml-5 text-sm font-semibold" type="button" disabled={busy} onClick={close}>Cancel</button>
  </form>;
}

export default function Inventory({desk}:{desk:InventoryDesk}){
  const [editor,edit]=useState<Stock|"new"|null>(null);
  const [query,search]=useState("");
  const items=desk.data?.items.filter(r=>[r.name,r.depot,r.unit].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <section id="inventory" className="mt-8 min-w-0 scroll-mt-5 rounded-2xl border bg-white p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-xl font-semibold"><Boxes size={21}/>Resource inventory</h2>
      <div className="flex flex-wrap items-center gap-4">
        <button className="text-sm font-semibold text-primary" onClick={()=>desk.refresh()}>Refresh stock</button>
        <Button disabled={!!editor} onClick={()=>edit("new")}>Add item</Button>
      </div>
    </div>
    {editor && <StockEditor site={editor==="new"?undefined:editor} desk={desk} close={()=>{edit(null);search("");}}/>}
    {desk.error && <p role="alert">{desk.error}</p>}
    <input type="search" aria-label="Search inventory" placeholder="Search item, unit or depot" value={query}
      onChange={e=>search(e.target.value)} className="my-4 w-full rounded-lg border p-3 text-sm sm:max-w-sm"/>
    {!items && !desk.error && <p>Loading stock…</p>}
    {items?.length===0 && <p>{query?"No matching items.":"Add your first stock item to reserve supplies for an incident."}</p>}
    <div className="grid gap-4 lg:grid-cols-2">
      {items?.map(r=><article key={r.id} className="min-w-0 break-words rounded-xl border p-4">
        <h3 className="font-semibold">{r.name} · {r.unit}</h3>
        <p className="text-sm text-slate-600">{r.depot}</p>
        <dl className="my-4 grid grid-cols-3 gap-1 text-xs sm:text-sm">
          {Object.entries({"On hand":r.on_hand,Reserved:r.reserved,Available:r.available}).map(([key,value])=>
            <div key={key}><dt>{key}</dt><dd className="text-xl font-semibold text-primary">{value}</dd></div>)}
        </dl>
        <button disabled={!!editor} className="text-sm font-semibold text-primary underline" onClick={()=>{
          edit(r);document.getElementById("inventory")?.scrollIntoView();
        }}>Edit stock</button>
      </article>)}
    </div>
  </section>;
}
