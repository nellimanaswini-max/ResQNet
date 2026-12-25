import { useEffect, useState } from "react";
import { api, socketToken } from "./api";

type State="Connecting"|"Live"|"Reconnecting";
const channel="resqnet:change";

export function useLiveUpdates(refresh:(kind:string)=>void){
  useEffect(()=>{
    const receive=(event:Event)=>refresh((event as CustomEvent<string>).detail);
    window.addEventListener(channel,receive);
    return ()=>window.removeEventListener(channel,receive);
  },[refresh]);
}

export function useConnection(){
  const [status,setStatus]=useState<State>("Connecting");
  const [last,setLast]=useState("");
  useEffect(()=>{
    let disposed=false;
    let retries=0;
    let socket:WebSocket|undefined;
    let timer:number;
    let watchdog:number;
    function later(renew=false){
      if(disposed)return;
      window.clearTimeout(timer);
      window.clearTimeout(watchdog);
      setStatus("Reconnecting");
      timer=window.setTimeout(()=>connect(renew),Math.min(30000,1000*2**retries++));
    }
    async function connect(renew=false){
      try{
        const token=await socketToken(renew);
        if(disposed || !token)return;
        const url=new URL((api.defaults.baseURL ?? "/api/v1").replace(/\/$/,"")+"/ws",location.origin);
        url.protocol=url.protocol==="https:"?"wss:":"ws:";
        const ws=new WebSocket(url);
        socket=ws;
        function reset(){
          window.clearTimeout(watchdog);
          watchdog=window.setTimeout(()=>ws.close(),45000);
        }
        reset();
        ws.onopen=()=>ws.send(JSON.stringify({access_token:token}));
        ws.onmessage=event=>{
          if(disposed)return;
          reset();
          const {type}=JSON.parse(event.data);
          if(type==="offline"){setStatus("Reconnecting");return;}
          if(type==="sync"){
            retries=0;
            setStatus("Live");
          }
          if(type!=="heartbeat"){
            setLast(new Date().toLocaleTimeString());
            window.dispatchEvent(new CustomEvent(channel,{detail:type}));
          }
        };
        ws.onclose=e=>later(e.code===4401);
      }catch{later(renew);}
    }
    void connect();
    return ()=>{
      disposed=true;
      window.clearTimeout(timer);
      window.clearTimeout(watchdog);
      socket?.close();
    };
  },[]);
  return {status,last};
}

export function matchesUpdate(url:string,kind:string){
  if(kind==="sync")return true;
  if(url.startsWith("/notifications"))return kind.startsWith("notification.");
  if(url.startsWith("/shelters"))return kind==="shelter.updated";
  if(url==="/assignments")return kind==="assignment.updated";
  if(url==="/operations/queue")return ["incident.updated","roster.updated","stock.updated"].includes(kind);
  if(url.startsWith("/analytics/"))return kind==="incident.updated";
  if(url==="/resources" || url.endsWith("/allocations"))return kind==="stock.updated";
  return false;
}
