import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Plus, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { categories, saveReport } from "./incidentApi";
import type { Report } from "./reports";

const LocationMap = dynamic(()=>import("./LocationMap"), {ssr:false, loading:()=> <p>Loading map…</p>});
const schema = z.object({
  category:z.string().min(1,"Choose an incident type."),
  description:z.string().trim().min(5,"Describe the incident in at least five characters.").max(2000),
  location_label:z.string().trim().min(2,"Enter a location or landmark.").max(180),
  latitude:z.number().min(-90).max(90),
  longitude:z.number().min(-180).max(180)
});
const input = "mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 font-normal focus:outline-teal-700";

export default function ReportForm({saved}:{saved:(report:Report)=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [map,setMap] = useState(false);
  const [notice,setNotice] = useState("");
  const request = useRef({payload:"",key:""});
  const {register,handleSubmit,watch,setValue,reset,formState:{errors,isSubmitting}} =
    useForm<z.infer<typeof schema>>({resolver:zodResolver(schema)});
  const [lat,lng] = watch(["latitude","longitude"]);
  const valid = Math.abs(lat)<=90 && Math.abs(lng)<=180;
  const submit = handleSubmit(async values=>{
    setNotice("");
    const payload = JSON.stringify(values);
    if(request.current.payload!==payload) request.current={payload,key:crypto.randomUUID()};
    try {
      const item = await saveReport(values,request.current.key);
      request.current={payload:"",key:""};
      reset();
      dialog.current?.close();
      saved(item);
    } catch {
      setNotice("Save not confirmed. Retry without changing the report to avoid a duplicate.");
    }
  });

  return <>
    <Button className="mt-6 bg-white text-primary" onClick={()=>dialog.current?.showModal()}><Plus size={18}/>Report an incident</Button>
    <dialog ref={dialog} aria-labelledby="report-title" onClose={()=>setMap(false)}
      onCancel={e=>{if(isSubmitting)e.preventDefault();}}
      className="max-h-[92dvh] w-[min(94vw,36rem)] rounded-2xl p-5 text-slate-900 backdrop:bg-slate-950/50 sm:p-7">
      <div className="flex items-center justify-between">
        <h2 id="report-title" className="text-xl font-semibold">Report an incident</h2>
        <button aria-label="Close" disabled={isSubmitting} className="p-2" onClick={()=>dialog.current?.close()}><X size={20}/></button>
      </div>
      <p className="mb-4 text-sm text-slate-600">Demo only. Use fictional details. No emergency help will be dispatched.</p>
      <form noValidate onSubmit={submit}>
        <fieldset disabled={isSubmitting} className="min-w-0 space-y-4 text-sm font-semibold">
          <label className="block">Incident type
            <select className={input} {...register("category")}><option value="">Select a type</option>
              {Object.entries(categories).map(([id,label])=><option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <p className="text-sm text-slate-600">Approved volunteers immediately see your description and approximate area. Volunteers who join see your exact location. Leave out private details.</p>
          <label className="block">What happened?
            <textarea className={input} rows={3} maxLength={2000} {...register("description")}/>
          </label>
          <label className="block">Location or landmark
            <input className={input} maxLength={180} {...register("location_label")}/>
          </label>
          <button className="text-primary underline" type="button" aria-expanded={map} onClick={()=>setMap(!map)}>{map?"Hide map":"Choose on map"}</button>
          {map && <div className="space-y-2 font-normal">
            <p>Tap the map to set both coordinates. You can also enter them below.</p>
            <LocationMap point={valid?[lat,lng]:null} pick={(latitude,longitude)=>{
              setValue("latitude",Number(latitude.toFixed(6)),{shouldValidate:true});
              setValue("longitude",Number(longitude.toFixed(6)),{shouldValidate:true});
            }}/>
          </div>}
          <div className="grid grid-cols-2 gap-3">
            {(["latitude","longitude"] as const).map(key=><label key={key} className="capitalize">{key}
              <input type="number" step="any" className={input} {...register(key,{valueAsNumber:true})}/>
            </label>)}
          </div>
          <div role="alert" className="font-normal text-red-800">
            {[errors.category,errors.description,errors.location_label].map(error=>error && <p key={error.message}>{error.message}</p>)}
            {(errors.latitude || errors.longitude) && <p>Enter latitude from −90 to 90 and longitude from −180 to 180.</p>}
            {notice}
          </div>
          <Button type="submit" disabled={isSubmitting} className="w-full">{isSubmitting?"Saving…":"Submit demo report"}</Button>
        </fieldset>
      </form>
    </dialog>
  </>;
}
