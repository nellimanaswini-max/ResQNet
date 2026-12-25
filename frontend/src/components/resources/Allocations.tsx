import { useRef, useState } from "react";
import axios,{type AxiosRequestConfig} from "axios";
import { Button } from "@/components/ui/button";
import { authorized } from "@/lib/api";
import { useDesk, label, type Actions, type Incident } from "@/components/staff/useDesk";
import type { InventoryDesk } from "./Inventory";

type Allocation={id:string;name:string;depot:string;unit:string;quantity:number;status:string;updated_at:string};
type Props={item:Incident;inventory:InventoryDesk;desk:Actions};

export default function Allocations({item,inventory,desk}:Props){
  const url="/incidents/"+item.id+"/allocations";
  const history=useDesk<{items:Allocation[]}>(url);
  const request=useRef({body:"",key:""});
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [confirm,setConfirm]=useState("");
  const stock=inventory.data?.items ?? [];
  async function change(config:AxiosRequestConfig){
    if(busy)return;
    setBusy(true);
    setError("");
    try {
      await authorized(config);
      await Promise.all([inventory.refresh(),history.refresh(),desk.refresh()]);
    }catch(e){
      if(axios.isAxiosError(e) && e.response?.status===409){
        await Promise.all([inventory.refresh(),history.refresh(),desk.refresh()]);
      }
      setError((axios.isAxiosError(e) && e.response?.data?.message) || "Change not confirmed. Refresh before retrying.");
    }finally{setBusy(false);setConfirm("");}
  }

  return <section className="space-y-3 border-t pt-5">
    <div className="flex flex-wrap justify-between gap-2">
      <h3 className="font-semibold">Incident supplies</h3>
      <a href="#inventory" className="text-sm text-primary underline">Manage stock</a>
    </div>
    {item.status!=="resolved" && (stock.some(r=>r.available>0) ? <form onSubmit={e=>{
      e.preventDefault();
      const fields=new FormData(e.currentTarget);
      const data={version:item.version,resource_id:fields.get("stock"),quantity:Number(fields.get("quantity"))};
      const body=JSON.stringify(data);
      if(request.current.body!==body) request.current={body,key:crypto.randomUUID()};
      void change({url,method:"POST",data,headers:{"Idempotency-Key":request.current.key}});
    }}>
      <fieldset disabled={busy || desk.busy} className="min-w-0 space-y-3 text-sm">
        <label className="block">Stock item<select className="mt-1 w-full rounded-lg border bg-white p-3" name="stock" required>
          <option value="">Choose supplies</option>
          {stock.map(r=><option key={r.id} value={r.id} disabled={!r.available}>{r.name} · {r.depot} · {r.available} {r.unit} available</option>)}
        </select></label>
        <div className="flex flex-wrap items-end gap-2">
          <label>Quantity<input className="mt-1 block w-28 rounded-lg border p-3" type="number" min="1" max="2147483647" name="quantity" required/></label>
          <Button>Reserve stock</Button>
        </div>
      </fieldset>
    </form> : <p className="text-sm">{inventory.data?"No stock available.":"Checking inventory…"}</p>)}
    {(error || history.error || inventory.error) && <p role="alert" className="text-red-800">{error || history.error || inventory.error}</p>}
    {history.data?.items.map(a=><div key={a.id} className="rounded-lg bg-slate-50 p-3 text-sm">
      <strong>{a.quantity} {a.unit} · {a.name}</strong> · {a.depot}
      <p className="my-1">{label(a.status)} · {new Date(a.updated_at).toLocaleString()}</p>
      {a.status==="reserved" && <fieldset disabled={busy || desk.busy} className="mt-2 flex min-w-0 flex-wrap gap-3 font-semibold text-primary">
        {confirm===a.id ? <>
          <p className="w-full text-slate-800">Deduct all {a.quantity} {a.unit} from stock? This cannot be undone.</p>
          <button onClick={()=>change({url:"/allocations/"+a.id,method:"PATCH",data:{status:"consumed"}})}>Confirm use</button>
          <button onClick={()=>setConfirm("")}>Cancel</button>
        </> : <>
          <button onClick={()=>change({url:"/allocations/"+a.id,method:"PATCH",data:{status:"released"}})}>Release</button>
          <button onClick={()=>setConfirm(a.id)}>Mark used</button>
        </>}
      </fieldset>}
    </div>)}
  </section>;
}
