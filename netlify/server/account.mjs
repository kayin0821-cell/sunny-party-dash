// quiz-party uses the same public project settings. No private keys here.
export const account={"url":"https://nvbzibuwomwcixdybvfg.supabase.co","key":"sb_publishable_MDvMASQ0HnTnoESe37CCMQ_c09Pt8oE","email":"sup@players.taiwan3d.app","origin":"https://sunny-party-dash-kayin.netlify.app"}
export async function verifyHost(token,request=fetch){
 if(typeof token!=='string'||!token||token.length>3600||/\s/.test(token))return false
 const response=await request(account.url+'/auth/v1/user',{
  headers:{apikey:account.key,Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(9000)
 })
 if(response.status===401||response.status===403)return false
 if(!response.ok)throw Error('Auth unavailable')
 const user=await response.json()
 return !!user.id&&!!user.email_confirmed_at&&!user.is_anonymous&&user.email?.toLowerCase()===account.email
}
