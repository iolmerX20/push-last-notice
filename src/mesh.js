import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {sin,cos,TAU,PI} from './math.js'
export const V=(...a)=>new T.Vector3(...a),col=c=>new T.Color(c)
const Y=V(0,1,0)
const prim=new Map()
function reuse(key,builder){if(!prim.has(key))prim.set(key,builder());return prim.get(key)}
export function place(p,o,x=0,y=0,z=0){
  if(p)p.add(o)
  o.position.set(x,y,z);return o
}
export const group=(p,...args)=>place(p,new T.Group(),...args)
export function mesh(p,g,m,x=0,y=0,z=0){
  const o=place(p,new T.Mesh(g,m),x,y,z)
  o.castShadow=!m.transparent&&!m.isMeshBasicMaterial
  o.receiveShadow=!m.isMeshBasicMaterial
  return o
}
export function box(p,m,x,y,z,w,h,d,r=0,n=1){
  const g=r>0?reuse(['b',w,h,d,r,n].join(),()=>new RoundedBoxGeometry(w,h,d,n,r)):reuse('b',()=>new T.BoxGeometry())
  const o=mesh(p,g,m,x,y,z)
  if(!r)o.scale.set(w,h,d)
  return o
}
export function orb(p,m,x,y,z,w,h=w,d=w,n=16){
  const g=reuse('s'+n,()=>new T.SphereGeometry(1,n,Math.ceil(n*.68)))
  const o=mesh(p,g,m,x,y,z)
  o.scale.set(w,h,d)
  return o
}
export function cyl(p,m,x,y,z,top,bottom,h,n=16,open=false){
  const g=reuse(['c',top/bottom,n,open].join(),()=>new T.CylinderGeometry(top/bottom,1,1,n,1,open))
  const o=mesh(p,g,m,x,y,z)
  o.scale.set(bottom,h,bottom);return o
}
export function ring(p,m,x,y,z,r,wire,n=32,sub=6,sweep=TAU){
  const g=reuse(['o',wire/r,n,sub,sweep].join(),()=>new T.TorusGeometry(1,wire/r,sub,n,sweep))
  const o=mesh(p,g,m,x,y,z);o.scale.setScalar(r);return o
}
export function rod(p,m,a,b,r1,r2=r1,n=10){
  const v=V(...b).sub(V(...a)), o=cyl(p,m,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r2,r1,v.length(),n)
  o.quaternion.setFromUnitVectors(Y,v.normalize())
  return o
}
export function cord(p,m,points,r,n=5,div=points.length*2,closed=false){
  const curve=new T.CatmullRomCurve3(points.map(t=>V(...t)),closed,'centripetal')
  return mesh(p,new T.TubeGeometry(curve,div,r,n,closed),m)
}
export function geo(positions,indices,uvs,colors,normals){
  const g=new T.BufferGeometry()
  const set=(k,x,n)=>g.setAttribute(k,new T.Float32BufferAttribute(x,n))
  set('position',positions,3)
  if(indices)g.setIndex(indices)
  if(uvs)set('uv',uvs,2)
  if(colors)set('color',colors,3)
  if(normals)set('normal',normals,3)
  else g.computeVertexNormals()
  return g
}
export function patch(nx,ny,fn,flip=false,join=false){
  const xyz=[],uv=[],rgb=[],idx=[]
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i/nx,v=j/ny
    const [x,y,z,s=u,t=v,tint]=fn(u,v,i,j)
    xyz.push(x,y,z);uv.push(s,t)
    if(tint!==undefined)rgb.push(...(typeof tint==='number'?[tint,tint,tint]:tint))
    const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1
    if(i<nx&&j<ny)flip?idx.push(a,c,b,b,c,d):idx.push(a,b,c,b,d,c)
  }
  const g=geo(xyz,idx,uv,rgb.length?rgb:null)
  if(join){
    const norm=g.attributes.normal
    for(let i=0;i<=ny;i++){
      const a=i*(nx+1),b=a+nx
      const n=V().fromBufferAttribute(norm,a).add(V().fromBufferAttribute(norm,b)).normalize().toArray()
      norm.setXYZ(a,...n);norm.setXYZ(b,...n)
    }
  }
  return g
}
// Cross sections are listed from bottom to top. Zero-radius ends form closed poles.
export function loft(p,m,rows,n=24,warp=null,arc=TAU,a0=0){
  return mesh(p,patch(n,rows.length-1,(u,v,i,j)=>{
    const [y,rx,rz=rx,offX=0,offZ=0,twist=0]=rows[j]
    const a=u*arc+a0+twist
    const pt=[offX+sin(a)*rx,y,offZ+cos(a)*rz,u,v]
    return warp?warp(pt,a,v,j,u):pt
  },false,arc===TAU),m)
}
export function panel(p,m,points,depth=.014,bevel=.002){
  const shape=new T.Shape(points.map(x=>new T.Vector2(...x)))
  const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,steps:1})
  g.translate(0,0,-depth/2)
  return mesh(p,g,m)
}
export function array(p,m,geom,count,fn){
  const o=new T.InstancedMesh(geom,m,count),a=new T.Object3D()
  p.add(o);o.castShadow=o.receiveShadow=true
  for(let i=0;i<count;i++){
    a.position.set(0,0,0);a.quaternion.identity();a.scale.set(1,1,1)
    const tint=fn(a,i)
    a.updateMatrix();o.setMatrixAt(i,a.matrix)
    if(tint!==undefined)o.setColorAt(i,col(tint))
  }
  o.computeBoundingSphere()
  return o
}

// Split an encircling ring into sections with smaller frustum bounds. Buckets
// keep the parent origin so that world-anchored grain stays continuous.
export function sectors(root,n,options){
  const children=root.children.slice()
  const buckets=Array.from({length:n},()=>group(root))
  for(const o of children){
    const t=Math.atan2(o.position.x,o.position.z)/TAU+.5
    buckets[Math.floor(t*n)%n].add(o)
  }
  for(const q of buckets)if(q.children.length)bake(q,options)
}

// Flatten rigid subassemblies per material. Transform normals with the inverse transpose
// and bake per-object tints into vertices, keeping moving pivots as independent nodes.
export function bake(root,{worldUV=0,shadows=true,include=()=>true}={}){
  const sets=new Map()
  root.updateWorldMatrix(true,true)
  const inv=root.matrixWorld.clone().invert()
  root.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||!include(o))return
    const m=o.material.userData.base||o.material
    if(!sets.has(m))sets.set(m,[])
    sets.get(m).push(o)
  })
  const v=V(),normal=V(),mat=new T.Matrix4(),nmat=new T.Matrix3()
  for(let [m,objects] of sets){
    let num=0,len=0
    for(const o of objects){num+=o.geometry.attributes.position.count;len+=o.geometry.index?.count||o.geometry.attributes.position.count}
    const p=new Float32Array(num*3),n=new Float32Array(num*3),uv=new Float32Array(num*2),rgb=new Float32Array(num*3)
    const index=num>=65536?new Uint32Array(len):new Uint16Array(len)
    let k=0,off=0
    for(const o of objects){
      const g=o.geometry,att=g.attributes,tint=o.userData.tint||o.material.userData.tint||white
      mat.multiplyMatrices(inv,o.matrixWorld);nmat.getNormalMatrix(mat)
      const flipped=mat.determinant()<0
      for(let j=0;j<att.position.count;j++){
        const a=k+j,j3=a*3,j2=a*2
        v.fromBufferAttribute(att.position,j).applyMatrix4(mat)
        v.toArray(p,j3)
        normal.fromBufferAttribute(att.normal,j).applyMatrix3(nmat).normalize().toArray(n,j3)
        if(worldUV&&o.userData.localUV!==true){
          if(Math.abs(normal.y)>.68){uv[j2]=v.x*worldUV;uv[j2+1]=v.z*worldUV}
          else{
            uv[j2]=(Math.abs(normal.x)>.7?v.z:v.x)*worldUV;uv[j2+1]=v.y*worldUV
          }
        }else if(att.uv){uv[j2]=att.uv.getX(j);uv[j2+1]=att.uv.getY(j)}
        rgb[j3]=tint.r*(att.color?.getX(j)??1)
        rgb[j3+1]=tint.g*(att.color?.getY(j)??1)
        rgb[j3+2]=tint.b*(att.color?.getZ(j)??1)
      }
      const l=g.index?.count||att.position.count
      for(let i=0;i<l;i++){
        const a=flipped?i+(i%3===0?1:i%3===1?-1:0):i
        index[off++]=k+(g.index?g.index.getX(a):a)
      }
      k+=att.position.count
      o.removeFromParent()
    }
    const g=new T.BufferGeometry()
    for(const [name,arr,size] of [['position',p,3],['normal',n,3],['uv',uv,2],['color',rgb,3]])g.setAttribute(name,new T.BufferAttribute(arr,size))
    g.setIndex(new T.BufferAttribute(index,1))
    if(!m.vertexColors){
      if(!m.userData.baked){
        const clone=m.clone();clone.vertexColors=true
        clone.onBeforeCompile=m.onBeforeCompile;clone.customProgramCacheKey=m.customProgramCacheKey
        m.userData.baked=clone
      }
      m=m.userData.baked
    }
    const out=mesh(root,g,m)
    out.castShadow=shadows&&objects.some(o=>o.castShadow)
    out.receiveShadow=objects.some(o=>o.receiveShadow)
    out.renderOrder=objects[0].renderOrder
  }
  const prune=g=>{for(let i=g.children.length-1;i>=0;i--){const o=g.children[i];if(o.isGroup){prune(o);if(!o.children.length)g.remove(o)}}}
  prune(root)
  return root
}
const white=col(0xffffff)
export function tint(o,color){o.userData.tint=col(color);return o}
export function countTris(group){let n=0;group.traverse(o=>{if(o.isMesh)n+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.count||1)});return Math.round(n)}

