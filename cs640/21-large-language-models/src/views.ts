import type {Chapter,XYZ} from '../../../engine/types.ts'
/** Pull apart the same physical slabs, preserving per-instance addresses. */
export function direct(chapters:Chapter[]){
  const all=chapters.flatMap(c=>c.steps)
  const train:XYZ=[.14,.7,1],flat:XYZ=[.13,1.35,1],profile:XYZ=[.21,.58,1]
  function shot(i:number,ids:string,coords:number[][],direction:XYZ=profile,padding=1.31){
    const s=all[i-1],keys=ids.split(' ')
    s.view={ids:keys,direction,padding,layout:Object.fromEntries(keys.map((id,j)=>[id,[coords[j][0],coords[j][1],coords[j][2]??0] as XYZ]))}
    s.sweep=keys
  }
  all[0].sweep=['ids','emb','x','q0','a00','mix0','add0','up0','h0','a10','h1','final','u','prob','draw']
  shot(2,'n0 q0 k0 v0',[[0,2],[-9,10],[0,10],[9,10]],train)
  shot(3,'v0 a00 mix0',[[-5,4],[5,4],[0,12]],train)
  shot(4,'q0 k0 s00 a00',[[-5,4],[5,4],[-5,12],[5,12]],train)
  shot(5,'s00 a00 v0 mix0',[[-5,5],[-5,13],[5,5],[5,13]],train)
  // Pull the two decoder stages apart so both pairs of heads and their
  // equal-width output slabs can be compared at the same camera angle.
  shot(6,'emb x a00 a01 h0 a10 a11 h1',
    [[-10,0],[6,0],[-11,7],[-3,7],[8,7],[-11,14],[-3,14],[8,14]],[.18,.88,1],1.22)
  shot(7,'a00 a01 mix0 o0',[[-5,4],[5,4],[0,11],[0,16]],train)
  shot(8,'r0 up0 relu0 down0',[[-11,10],[-4,16],[3,16],[11,10]],flat)
  shot(9,'emb P x',[[-5,1],[5,1],[0,9]],train)
  shot(10,'x o0 add0 down0 h0',[[-5,3],[8,3],[-5,10],[8,10],[-5,17]],profile)
  shot(11,'x n0 n0.weight n0.bias',[[0,1],[0,8],[6,8],[8,8]],train)
  shot(12,'enc dec cross',[[-27,6],[-17,6],[-22,16]],flat)
  shot(13,'dec enc cross',[[-16,7],[-30,7],[-23,12]],flat)
  shot(15,'dec a00 a01',[[0,16],[-5,6],[5,6]],flat)
  shot(16,'ids emb',[[0,0],[0,7]],flat)
  shot(17,'ids E.weight emb',[[0,0],[-6,9],[7,9]],train)
  shot(18,'observed target loss',[[17,25],[17,31],[17,37]],train)
  shot(19,'final u prob draw',[[0,23],[-10,30],[10,30],[0,38]],train)
  shot(20,'observed target loss',[[17,24],[17,30],[17,36]],flat)
  shot(21,'s00 a00 a01',[[-5,5],[-5,15],[5,15]],flat)
  shot(22,'train test loss',[[-23,30,-3],[-23,30,3],[-11,30,0]],train)
  shot(23,'train test',[[-21,33,-3],[-21,31,3]],[.27,.76,1],1.24)
  shot(24,'draw tail',[[0,36],[0,29]],train)
  shot(25,'beam0 beam1 beam2',[[0,32],[0,37],[0,42]],[.09,.7,1],1.23)
  shot(26,'u draw',[[0,32],[0,39]],train)
  shot(27,'draw tail',[[0,36],[0,29]],flat)
  shot(28,'q1 k1 v1 s10',[[-9,17],[0,17],[9,17],[0,25]],flat)
  shot(29,'q0.weight k0.weight v0.weight o0.weight up0.weight down0.weight',[[-10,6],[-4,6],[2,6],[8,6],[-7,16],[7,16]],flat)
  shot(30,'demoA demoB ids draw',[[-7,28],[7,28],[0,21],[0,36]],train)
  shot(31,'prob draw loss',[[-5,29],[0,37],[9,29]],train)
}
