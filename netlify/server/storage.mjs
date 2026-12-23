// Scope checkpoints to one deployment. Preview games cannot overwrite production.
export async function openStore(){
 const {getDeployStore}=await import('@netlify/blobs')
 const store=getDeployStore({name:'sunny-session',consistency:'strong'})
 return {read:()=>store.get('sunny-room-125',{type:'text',consistency:'strong'}),
  write:raw=>store.set('sunny-room-125',raw)}
}
