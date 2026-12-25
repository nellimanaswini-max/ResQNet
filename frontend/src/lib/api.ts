import axios, { type AxiosRequestConfig } from "axios";

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL,
  timeout: 8000,
  withCredentials: true,
  headers: { "X-ResQNet": "web" },
});

export type Role = "citizen" | "operations" | "volunteer";
type User = {owner:boolean; display_name:string; email:string; role:Role};
type Session = {access_token:string; user:User; expires_in:number};
type Envelope<T> = {data:T};
let session: Session | undefined;
let pending: Promise<Session> | undefined;

export async function signIn(email:string, password:string) {
  const response = await api.post<Envelope<Session>>("/auth/login", {email,password});
  session = response.data.data;
  return session.user.role;
}

export function refresh() {
  if (!pending) {
    pending = api.post<Envelope<Session>>("/auth/refresh")
      .then(({data}) => (session = data.data))
      .finally(() => { pending = undefined; });
  }
  return pending;
}

export async function workspace(role:Role) {
  const read = (s:Session) => api.get<Envelope<User>>("/workspaces/" + role,
    {headers:{Authorization:"Bearer " + s.access_token}});
  try {
    return (await read(session ?? await refresh())).data.data;
  } catch (e) {
    if (!axios.isAxiosError(e) || e.response?.status !== 401 || !session) throw e;
    return (await read(await refresh())).data.data;
  }
}

export async function socketToken(renew:boolean) {
  const before=session;
  if(!before)return undefined;
  if(!renew)return before.access_token;
  const next=await refresh();
  if(next.user.email!==before.user.email || next.user.role!==before.user.role){
    window.location.reload();
    return undefined;
  }
  return next.access_token;
}

export async function signOut() {
  await pending?.catch(() => undefined);
  try { await api.post("/auth/logout"); }
  catch (e) { if (!axios.isAxiosError(e) || e.response?.status !== 401) throw e; }
  session = undefined;
}

export async function authorized<T>(config:AxiosRequestConfig):Promise<T> {
  const send = (s:Session) => api.request<Envelope<T>>({...config,
    headers:{...config.headers,Authorization:"Bearer "+s.access_token}});
  const initial = session ?? await refresh();
  try {
    return (await send(initial)).data.data;
  } catch (error) {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
    const next = await refresh();
    if (initial.user.email !== next.user.email) throw new Error("Account changed");
    return (await send(next)).data.data;
  }
}
