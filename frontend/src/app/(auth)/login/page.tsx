import AuthForm from "@/components/shared/AuthForm";

export default async function Page({searchParams}:{searchParams:Promise<{role?:string}>}){
  const {role}=await searchParams;
  const staff=role==="volunteer"?"Volunteer":role==="operations"?"Operations":undefined;
  return <AuthForm signup={false} staff={staff}/>;
}
