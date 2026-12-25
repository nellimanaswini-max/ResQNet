import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, TileLayer, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";

type Props = { point: [number,number] | null; pick: (lat:number,lng:number)=>void };

function Picker({point,pick}:Props) {
  const map = useMapEvents({
    click(event) {
      const {lat,lng} = event.latlng.wrap();
      pick(lat,lng);
    }
  });
  useEffect(()=>{
    if (point && !map.getBounds().contains(point)) map.panTo(point);
  },[map,point]);
  return point ? <CircleMarker center={point} radius={9} color="#fff" fillColor="#006355" fillOpacity={1}/> : null;
}

export default function LocationMap(props: Props) {
  const [failed,setFailed] = useState(false);
  return <>
    <MapContainer center={props.point ?? [17.385,78.4867]} zoom={11} scrollWheelZoom={false} className="h-52 rounded-lg">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" eventHandlers={{tileerror:()=>setFailed(true)}}/>
      <Picker {...props}/>
    </MapContainer>
    {failed && <p role="status">Map tiles unavailable. Enter coordinates manually below.</p>}
  </>;
}
