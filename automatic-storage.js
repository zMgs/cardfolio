// One independent automatic maintenance cycle. No collection writes, no timers here.
export async function automaticStorageCycle({manager,enabled,allowed,render=()=>{}}){
 if(!enabled()||!allowed())return {state:'paused'};
 let plan;
 try{plan=await manager.preview();}catch{return {state:'preview-failed'};}
 if(!enabled()||!allowed(plan.revision))return {state:'paused',plan};
 render(plan);
 if(!plan.paths.length)return {state:'idle',plan};
 try{
  const result=await manager.clean(plan,()=>enabled()&&allowed(plan.revision));
  if(result.after&&enabled()&&allowed())render(result.after);
  return {state:result.failed?'unconfirmed':'cleaned',...result};
 }catch{return {state:'interrupted'};}
}
export function remainingEligibility(plan,receivedAt,now=Date.now()){
 if(!plan||plan.nextEligibleInSeconds==null)return null;
 return Math.max(0,Math.ceil(plan.nextEligibleInSeconds-(now-receivedAt)/1000));
}
