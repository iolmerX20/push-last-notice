import * as T from 'three'

// A persistent depth plate for the stationary architecture. Reinsert it in the
// native shadow pass so the changing silhouettes still use the same PCSS filter.
// The bell, door, pennants, characters and weapons remain live shadow casters.
export class Sunprint{
  constructor(stage,temple){
    this.stage=stage
    this.locked=stage.sun.position.clone()
    const live=new Set()
    for(const root of [temple.tower.bell,temple.vault.door])root.traverse(o=>live.add(o))
    const casters=this.casters=[]
    this.bounds=[]
    this.projection=new T.Matrix4();this.frustum=new T.Frustum()
    temple.root.updateWorldMatrix(true,true)
    temple.root.traverse(o=>{
      if(!o.isMesh||live.has(o)||o.isInstancedMesh)return
      if(o.castShadow)casters.push(o)
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
      const box=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
      this.bounds.push({o,box})
    })
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
    const invisible=new T.ShaderMaterial({
      vertexShader:'void main(){gl_Position=vec4(0.,0.,0.,1.);}',
      fragmentShader:'void main(){gl_FragColor=vec4(0.);}',depthWrite:false,colorWrite:false,side:T.DoubleSide
    })
    const plate=this.plate=new T.Mesh(g,invisible)
    plate.frustumCulled=false;plate.castShadow=true;plate.visible=false
    plate.customDepthMaterial=new T.ShaderMaterial({
       uniforms:{buildings:{value:null}},
       vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
       fragmentShader:`
         #include <packing>
         uniform sampler2D buildings;
         void main(){
            vec4 value=texelFetch(buildings,ivec2(gl_FragCoord.xy),0);
            gl_FragDepth=unpackRGBAToDepth(value);
            gl_FragColor=value;
         }
       `
    })
    stage.world.add(plate)
    this.enabled=true
    stage.r.domElement.addEventListener('webglcontextlost',()=>{
       this.atlas?.dispose()
       this.atlas=null
    })
  }
  prepare(){
    const {stage,plate}=this
    const use=this.enabled&&stage.sun.position.equals(this.locked)
    if(use&&!this.atlas)this.bake()
    // An enclosing sphere is especially wasteful for long walls and roofs.
    // Once their shadow image is locked we can trim by the actual world box.
    const {cam}=stage
    cam.updateMatrixWorld()
    this.projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.projection)
    for(const {o,box} of this.bounds)o.visible=!use||this.frustum.intersectsBox(box)
    if(plate.visible===use)return
    plate.visible=use
    for(const o of this.casters)o.castShadow=!use
  }
  bake(){
    const {stage:{sun,r},plate}=this
    const light=sun.clone(),src=new T.Scene()
    src.add(light,light.target)
    for(const item of this.casters){
      const o=new T.Mesh(item.geometry,item.material)
      o.matrixAutoUpdate=false;o.matrix.copy(item.matrixWorld)
      o.castShadow=true
      src.add(o)
    }
    const camera=new T.PerspectiveCamera(20,1,.1,.2)
    camera.position.set(260,300,300)
    const tmp=new T.WebGLRenderTarget(1,1),prev=r.getRenderTarget()
    r.setRenderTarget(tmp)
    r.render(src,camera)
    r.setRenderTarget(prev)
    tmp.dispose()
    this.atlas=light.shadow.map
    plate.customDepthMaterial.uniforms.buildings.value=this.atlas.texture
  }
}
