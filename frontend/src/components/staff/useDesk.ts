import { useCallback, useEffect, useRef, useState } from "react";
import { matchesUpdate, useLiveUpdates } from "@/lib/live";
import axios, { type AxiosRequestConfig } from "axios";
import { authorized } from "@/lib/api";

export function useDesk<T>(url:string) {
  const [data,setData]=useState<T>();
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const serial=useRef(0);
  const refresh=useCallback(async()=>{
    const n=++serial.current;
    try {
      const next=await authorized<T>({url});
      if(serial.current===n){setData(next);setError("");}
    } catch {
      if(serial.current===n) setError("Could not load updates. Refresh to retry.");
    }
  },[url]);
  useLiveUpdates(useCallback((kind:string)=>{
    if(matchesUpdate(url,kind)) void refresh();
  },[url,refresh]));
  useEffect(()=>{
    void refresh();
    const counter=serial; return ()=>{counter.current++;};
  },[refresh]);
  async function change(config:AxiosRequestConfig) {
    if(busy) return;
    setBusy(true);
    try {
      await authorized({method:"PATCH",...config});
      await refresh();
    } catch(e) {
      if(axios.isAxiosError(e) && e.response?.status===409) await refresh();
      setError((axios.isAxiosError(e) && e.response?.data?.message) || "Update not confirmed. Refresh before retrying.");
    } finally {setBusy(false);}
  }
  return {data,error,busy,refresh,change};
}

export function label(value:string){
  return value.replaceAll("_"," ").replace(/^./,s=>s.toUpperCase());
}

export type Incident = {
  id:string; category:string; description:string; location_label:string; priority:string|null;
  latitude:number; longitude:number; created_at:string; status:string; version:number;
  volunteer_brief:string|null; review_reason:string|null; task_status:string|null; volunteer:string|null; public_summary:string|null;
};
export type Queue = {items:Incident[];volunteers:{id:string;display_name:string}[]};
export type Actions = ReturnType<typeof useDesk<Queue>>;
