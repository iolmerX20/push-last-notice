// Offline transfer from the real, curved guide fibres. A density voxel stores
// projected area per unit volume. Integrate optical depth out to the free air
// over a Fibonacci hemisphere. The radial bound is local to each part.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <thread>
#include <vector>
#include <cstdint>
using namespace std;
struct P {
  float x,y,z;
  P operator+(P b)const{return {x+b.x,y+b.y,z+b.z};}
  P operator-(P b)const{return {x-b.x,y-b.y,z-b.z};}
  P operator*(float s)const{return {x*s,y*s,z*s};}
  float dot(P b)const{return x*b.x+y*b.y+z*b.z;}
  float len()const{return sqrtf(dot(*this));}
  P unit()const{return *this*(1.f/max(1e-8f,len()));}
};
struct Item {float bias,l,frost,width;};
struct Exposure {uint8_t base,tip,x,y;};
uint8_t encode(float x){return uint8_t(255.f*clamp(x,0.f,1.f)+.5f);}
constexpr int AXES=66;
struct Data {
 int size,N;
 float pitch,middle,extinction;
 vector<P> root,bend,control;
 vector<Item> meta;
 vector<Exposure> result;
 vector<float> field;
 array<P,AXES> sphere;
 P wave(int i,float t)const{
   return root[i]+control[i]*(2.f*t*(1.f-t))+bend[i]*(t*t);
 }
 template<bool add> float volume(P p,float value=0){
   const float i=p.x*pitch+middle,j=p.y*pitch+middle,k=p.z*pitch+middle;
   const int x=(int)i,y=(int)j,z=(int)k;
   if(unsigned(x)>=size-1||unsigned(y)>=size-1||unsigned(z)>=size-1)return 0;
   const float u=i-x,v=j-y,w=k-z;
   const int n=x+size*(y+size*z);
   float mass=0;
   for(int iz=0;iz<2;iz++)for(int iy=0;iy<2;iy++){
     const int b=n+size*(iy+size*iz);
     const float scale=(iz?w:1.f-w)*(iy?v:1.f-v);
     if constexpr(add){field[b]+=scale*value*(1.f-u);field[b+1]+=scale*value*u;}
     else mass+=scale*(field[b]*(1.f-u)+field[b+1]*u);
   }
   return mass;
 }
 void makeField(){
    for(int k=0;k<AXES;k++){
      float y=(k+.5f)*2.f/AXES-1.f,h=sqrtf(1-y*y),a=k*2.39996323f;
      sphere[k]={sinf(a)*h,y,cosf(a)*h};
    }
    middle=.5f*(size-1);
    field.assign(size*size*size,0.f);
    control.resize(N);result.resize(N);
    for(int i=0;i<N;i++){
       const auto &m=meta[i];float f=m.bias;
       const auto q=root[i];
       P curl{sinf(f*43.f+q.y*6.7f),cosf(f*27.3f),sinf(f*5.7f+q.x*6.67f)};
       control[i]=q.unit()*(m.l*.58f)+bend[i]*.15f+curl*(m.l*.36f);
       int n=clamp(int(4+pitch*bend[i].len()*1.861f),5,64);
       P prev=root[i];
       for(int j=1;j<=n;j++){
          float t=float(j)/n;
          P pos=wave(i,t);
          float surface=m.width*(pos-prev).len()*(1.106f-.965f*t*t)*(1.f+.41f*m.frost);
          volume<true>((prev+pos)*.5f,surface*pitch*pitch);
          prev=pos;
       }
    }
 }
 void compute(int start,int end){
   for(int i=start;i<end;i++){
      const P normal=root[i].unit();
      float levels[2]={0,0};
      P vector={0,0,0};
      for(int q=0;q<2;q++){
        P origin=wave(i,q?.761f:.365f);
        float sum=0,ws=0;
        for(auto ray:sphere){
           float side=normal.dot(ray);
           if(side<.005f)continue;
           const P step=ray*(.955f/pitch);
           float depth=0;
           for(int j=0;j<20;j++){
              P p=origin+step*(.51f+j);
              depth+=volume<false>(p);
              if(depth*extinction>5.f)break;
           }
           float light=expf(-depth*extinction),w=.33f+.67f*side;
           sum+=w*light;ws+=w;
           vector=vector+ray*(light*w*(q?1.f:.65f));
        }
        levels[q]=sum/ws;
      }
      P b=(vector+normal*1.35f).unit();
      float inv=1.f/(abs(b.x)+abs(b.y)+abs(b.z));
      float u=b.x*inv,v=b.y*inv;
      if(b.z<0){float t=u;u=copysignf(1-abs(v),u);v=copysignf(1-abs(t),v);}
      result[i]={encode(levels[0]),encode(levels[1]),encode(.5f+.5f*u),encode(.5f+.5f*v)};
   }
 }
};
int main(){
 FILE *src=fopen(".cache/coats.bin","rb"),*dst=fopen(".cache/transmittance.bin","wb");
 if(!src||!dst)return 1;
 float header[3];
 while(fread(header,sizeof(float),3,src)==3){
   Data data;
   int n=data.N=int(header[0]);float r=header[1],l=header[2];
   data.root.resize(n);data.bend.resize(n);data.meta.resize(n);
   if(fread(data.root.data(),sizeof(P),n,src)!=n||fread(data.bend.data(),sizeof(P),n,src)!=n||fread(data.meta.data(),sizeof(Item),n,src)!=n)return 2;
   data.size=n>30000?176:96;
   data.pitch=.5f*(data.size-2)/(r+1.86f*l);
   data.extinction=.313f;
   data.makeField();
   vector<thread> pool;
   for(int i=0;i<8;i++)pool.emplace_back(&Data::compute,&data,n*i/8,n*(i+1)/8);
   for(auto &t:pool)t.join();
   if(fwrite(data.result.data(),sizeof(Exposure),n,dst)!=n)return 3;
 }
 fclose(src);fclose(dst);return 0;
}
