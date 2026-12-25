import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from "react-leaflet";
import { useEffect } from "react";
import "leaflet/dist/leaflet.css";
import { type Incident, label } from "./useDesk";

type Point=Pick<Incident,"id"|"latitude"|"longitude"|"priority"|"category"|"location_label">;

function Fit({items}:{items:Point[]}) {
  const map=useMap();
  useEffect(()=>{
    if(items.length) map.fitBounds(items.map(i=>[i.latitude,i.longitude]),{padding:[30,30],maxZoom:14});
  },[map,items]);
  return null;
}

export default function QueueMap({items,select,selected}:{items:Point[];select:(id:string)=>void;selected:string}) {
  return <MapContainer center={[17,78]} zoom={6} className="mb-4 h-64 rounded-xl" scrollWheelZoom={false}>
    <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'/>
    <Fit items={items}/>
    {items.map(i=><CircleMarker key={i.id} center={[i.latitude,i.longitude]} radius={selected===i.id?12:8}
      color="#fff" fillOpacity={1} fillColor={i.priority==="critical"?"#b91c1c":i.priority==="high"?"#c2410c":i.priority==="medium"?"#1d4ed8":"#006355"}
      eventHandlers={{click:()=>select(i.id)}}>
      <Tooltip>{label(i.category)} · {i.location_label}</Tooltip>
    </CircleMarker>)}
  </MapContainer>;
}
