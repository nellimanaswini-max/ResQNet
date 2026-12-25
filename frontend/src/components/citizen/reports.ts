export const steps = ["Reported", "Reviewed", "Assigned", "In progress", "Resolved"] as const;
export type Report = {
  id: string;
  current?:string;
  title: string;
  location: string;
  day: string;
  times: string[];
  labels?: string[];
  messages?: string[];
  description?: string;
  coordinates?: [number,number];
};

export const examples: Report[] = [
  {id:"RQ-1042", title:"Flooded underpass", location:"Lake Road, east entrance", day:"12 Aug 2026", times:["10:40","10:48","11:02","11:17"]},
  {id:"RQ-1041", title:"Drinking water needed", location:"Hillview Community Hall", day:"12 Aug 2026", times:["09:12","09:34"]},
  {id:"RQ-1038", title:"Fallen tree blocking road", location:"Park Street, gate 2", day:"11 Aug 2026", times:["14:05","14:11","14:30","15:00","16:20"]},
  {id:"RQ-1032", title:"Shelter supplies needed", location:"Old Town School", day:"09 Aug 2026", times:["07:20","07:29","08:00","08:15","09:45"]},
];

export function status(report: Report) {
  return report.current ?? report.labels?.at(-1) ?? steps[report.times.length - 1];
}
