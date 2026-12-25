import { authorized } from "@/lib/api";
import { type Report } from "./reports";

export const categories = {
  flood:"Flood", fire:"Fire", medical:"Medical assistance", food_water:"Food or water",
  shelter:"Shelter", blocked_road:"Blocked road", other:"Other"
};

export type Payload = {
  category:string; description:string; location_label:string; latitude:number; longitude:number;
};
type Incident = Payload & {
  id:string; status:string; created_at:string; events:{created_at:string;status:string;public_message:string}[];
};

function asReport(item:Incident):Report {
  return {
    current:item.status.replaceAll("_"," ").replace(/^./,s=>s.toUpperCase()),
    id:item.id, title:categories[item.category as keyof typeof categories] ?? item.category,
    location:item.location_label, day:new Date(item.created_at).toLocaleDateString(),
    times:item.events.map(e=>new Date(e.created_at).toLocaleString()),
    messages:item.events.map(e=>e.public_message),
    labels:item.events.map(e=>e.status.replaceAll("_"," ").replace(/^./,s=>s.toUpperCase())),
    description:item.description, coordinates:[item.latitude,item.longitude],
  };
}

export async function loadReports() {
  const reports: Report[] = [];
  for(let page=1; ;page++) {
    const data = await authorized<{items:Incident[];total:number}>({url:"/incidents",params:{page,limit:100}});
    reports.push(...data.items.map(asReport));
    if (!data.items.length || reports.length>=data.total) return reports;
  }
}

export async function saveReport(payload:Payload, key:string) {
  return asReport(await authorized<Incident>({method:"POST",url:"/incidents",data:payload,
    headers:{"Idempotency-Key":key}}));
}
