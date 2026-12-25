import { useState } from "react";
import { authorized } from "@/lib/api";
import { Button } from "@/components/ui/button";

export type Thread={helpers:number;updates:{message:string;created_at:string}[]};

export function Updates({item,task,refresh}:{item:Thread;task?:string;refresh?:()=>Promise<void>}){
  const [text,setText]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  return <div className="space-y-3 border-t pt-3 text-sm">
    <p className="font-semibold">{item.helpers} helping now</p>
    {item.updates.map((u,i)=><div key={i} className="break-words rounded-lg bg-teal-50 p-3">
      <p>{u.message}</p><time className="text-xs text-slate-600">{new Date(u.created_at).toLocaleString()}</time>
    </div>)}
    {task && <form className="space-y-2" onSubmit={async e=>{
      e.preventDefault();
      setBusy(true);setError("");
      try{
        await authorized({method:"POST",url:"/assignments/"+task+"/comments",data:{message:text.trim()}});
        setText("");await refresh?.();
      }catch{setError("Update not confirmed. Refresh the request before retrying.");}
      finally{setBusy(false);}
    }}>
      <label className="block font-semibold">Share an update
        <textarea className="mt-2 w-full rounded-lg border p-3 font-normal" value={text} required maxLength={450}
          placeholder="What did you do? What help is still needed?" onChange={e=>setText(e.target.value)}/>
      </label>
      <p>Visible to the citizen and volunteers. Leave out private details.</p>
      {error && <p role="alert">{error}</p>}
      <Button disabled={!text.trim()||busy}>Post update</Button>
    </form>}
  </div>;
}
