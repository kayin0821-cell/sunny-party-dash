// QR byte mode, versions 3–5, level L, single block.
import {deflateSync} from 'node:zlib'
export function encodeQR(url){
 const bytes=Buffer.from(url)
 if(bytes.length>106)throw Error('Join address too long')
 const [n,limit,parity]=bytes.length<=53?[29,440,15]:bytes.length<=78?[33,640,20]:[37,864,26]; const bits=[]
 function put(num,n){for(let i=n-1;i>=0;i--)bits.push((num>>i)&1)}
 put(4,4);put(bytes.length,8)
 for(const v of bytes)put(v,8)
 put(0,4)
 for(let k=0;bits.length<limit;k++)put(k%2?17:236,8)
 function mul(a,b){
  let out=0
  for(;b;b>>=1){if(b&1)out^=a;a=(a<<1)^((a&128)?285:0)}
  return out
 }
 let g=[1],root=1
 for(let i=0;i<parity;i++){
  const next=[...g,0]
  for(let j=0;j<g.length;j++)next[j+1]^=mul(g[j],root)
  g=next;root=mul(root,2)
 }
 const check=Array(parity).fill(0)
 for(let i=0;i<limit;i+=8){
  let c=0;for(let j=0;j<8;j++)c=c*2+bits[i+j]
  c^=check.shift();check.push(0)
  for(let j=0;j<parity;j++)check[j]^=mul(c,g[j+1])
 }
 for(const b of check)put(b,8)
 const grid=Array.from({length:n},()=>Array(n).fill(null))
 function set(x,y,v){if(x>=0&&y>=0&&x<n&&y<n)grid[y][x]=Number(v)}
 for(let i=0;i<n;i++){set(6,i,!(i%2));set(i,6,!(i%2))}
 for(const [x,y,r] of [[3,3,4],[n-4,3,4],[3,n-4,4],[n-7,n-7,2]]){
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
   const d=Math.max(Math.abs(i),Math.abs(j))
   set(x+i,y+j,r===4?d!==2&&d!==4:d!==1)
  }
 }
 const f=i=>(0x77c4>>i)&1
 for(let i=0;i<15;i++){
  if(i<8){set(8,i<6?i:i+1,f(i));set(n-1-i,8,f(i))}
  else{set(i===8?7:14-i,8,f(i));set(8,n-15+i,f(i))}
 }
 set(8,n-8,1)
 let cursor=0,up=true
 for(let x=n-1;x>0;x-=2){
  if(x===6)x--
  for(let j=0;j<n;j++)for(let z=x;z>=x-1;z--){
   const y=up?n-j-1:j
   if(grid[y][z]===null)set(z,y,(bits[cursor++]||0)^((y+z+1)%2))
  }
  up=!up
 }
 if(cursor!==limit+8*parity+7)throw Error('QR layout')
 return grid
}
const int=v=>{const b=Buffer.alloc(4);b.writeUInt32BE(v>>>0);return b}
function chunk(name,data){
 const bytes=Buffer.concat([Buffer.from(name),data])
 let c=-1
 for(const v of bytes){
  c^=v
  for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)
 }
 return Buffer.concat([int(data.length),bytes,int(~c)])
}
export function qrPNG(url){
 const grid=encodeQR(url),n=(grid.length+8)*10,raw=Buffer.alloc((n+1)*n)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)
  raw[(n+1)*y+1+x]=grid[Math.floor(y/10)-4]?.[Math.floor(x/10)-4]?0:255
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
  chunk('IHDR',Buffer.concat([int(n),int(n),Buffer.from([8,0,0,0,0])])),
  chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])
}
