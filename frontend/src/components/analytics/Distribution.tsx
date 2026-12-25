import { label } from "@/components/staff/useDesk";

type Props = {
  title:string;
  counts:Record<string,number>;
  total:number;
  selected:string;
  select:(key:string)=>void;
};

export default function Distribution({title,counts,total,selected,select}:Props){
  return <section className="min-w-0 rounded-xl border p-4">
    <h3 className="mb-3 font-semibold">{title}</h3>
    {Object.entries(counts).map(([key,count])=>{
      const percentage=total ? 100*count/total : 0;
      const active=selected===key;
      return <button key={key} aria-pressed={active} aria-label={label(key)+", "+count+" incidents"}
        disabled={count===0 && !active} onClick={()=>select(active?"":key)}
        className={"block w-full rounded-lg p-2 text-left text-sm enabled:hover:bg-slate-50 focus-visible:outline-teal-700 "+(active?"bg-teal-50":"")}>
        <span className="flex flex-wrap justify-between gap-2">
          <span>{label(key)}</span>
          <span className="tabular-nums"><strong>{count}</strong> · {Math.round(percentage)}%</span>
        </span>
        <span className="mt-2 block h-2 overflow-hidden rounded-full bg-slate-100">
          <span className={"block h-full rounded-full "+(key==="critical"?"bg-rose-700":key==="high"?"bg-amber-600":"bg-teal-700")}
            style={{width:percentage+"%"}}/>
        </span>
      </button>;
    })}
  </section>;
}
