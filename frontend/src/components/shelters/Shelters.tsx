import { useState } from "react";
import { House, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDesk } from "@/components/staff/useDesk";
import ShelterEditor, { type Shelter } from "./ShelterEditor";

export default function Shelters({manage=false}:{manage?:boolean}){
  const {data,error,refresh}=useDesk<{items:Shelter[]}>(manage?"/shelters?include_closed=true":"/shelters");
  const [editor,setEditor]=useState<Shelter|"new"|null>(null);
  const [query,setQuery]=useState("");
  const items=data?.items.filter(s=>(s.name+" "+s.address).toLowerCase().includes(query.trim().toLowerCase()));

  return <section id="shelters" aria-labelledby="shelter-heading" className="mt-8 scroll-mt-4 rounded-2xl border bg-white p-5 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="shelter-heading" className="flex items-center gap-2 text-xl font-semibold"><House size={21} aria-hidden/>{manage?"Shelter management":"Open shelters"}</h2>
      <div className="flex flex-wrap items-center gap-4">
        <button className="flex items-center gap-2 py-2 text-sm font-semibold text-primary" onClick={()=>refresh()}><RefreshCw size={15}/>Refresh shelters</button>
        {manage && <Button onClick={()=>setEditor("new")}><Plus size={16}/>Add shelter</Button>}
      </div>
    </div>
    <p className="mt-2 text-sm text-slate-600">Demo locations only. Availability is updated manually and does not guarantee admission.</p>
    {error && <p className="mt-4 text-red-800" role="alert">{error} Previous counts may be out of date.</p>}
    {data && items ? <>
      <input type="search" aria-label="Search shelters" placeholder="Search by name or address" className="my-4 w-full rounded-lg border p-3 text-sm sm:max-w-sm"
        value={query} onChange={e=>setQuery(e.target.value)}/>
      {items.length===0 && <p role="status">{query?"No matching shelters.":manage?"No shelters added yet.":"No open shelters listed."}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {items.map(site=><article key={site.id} className="min-w-0 space-y-3 break-words rounded-xl border p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="min-w-0 text-lg font-semibold">{site.name}</h3>
            <strong className={"rounded-full px-3 py-1 text-sm "+(site.remaining?"bg-teal-50 text-teal-900":"bg-amber-50 text-amber-900")}>
              {!site.is_open?"Closed":site.remaining===0?"Full":site.remaining+" available"}
            </strong>
          </div>
          <p className="text-sm">{site.address}</p>
          <a href={"https://www.openstreetmap.org/?mlat="+site.latitude+"&mlon="+site.longitude+"#map=16/"+site.latitude+"/"+site.longitude}
            target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold text-primary underline">View on OpenStreetMap</a>
          <div>
            <p className="text-sm">{site.occupied} of {site.capacity} places occupied</p>
            <progress aria-label={"Occupancy at "+site.name} className="h-2 w-full accent-teal-700" value={site.occupied} max={site.capacity}/>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <time dateTime={site.updated_at} className="text-xs text-slate-600">Updated {new Date(site.updated_at).toLocaleString()}</time>
            {manage && <button className="rounded-lg border px-3 py-2 text-sm font-semibold text-primary" onClick={()=>setEditor(site)}>Edit shelter</button>}
          </div>
        </article>)}
      </div>
    </> : !error && <p role="status">Loading shelters…</p>}
    {editor && <ShelterEditor site={editor==="new"?undefined:editor} close={()=>setEditor(null)} reload={refresh}/>}
  </section>;
}
