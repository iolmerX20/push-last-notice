// Disk visibility of the hemisphere at 7.96 million probe positions.
// Cell size 1/6 m. The floor is a snowy bounce surface and excluded from occlusion.
#include <cstdint>
#include <cstdio>
#include <cmath>
#include <algorithm>
#include <thread>
#include <vector>
#include <atomic>
using namespace std;
constexpr int W=288,H=96,D=288,N=W*H*D,S=96,K=34;
uint8_t grid[N],field[N];
int at(int x,int y,int z){return x+W*(y+H*z);}
struct Ray {int x[K],y[K],z[K],i[K]; float w;};
Ray rays[S];
atomic<int> column(0);
void process(){
 for(;;){
   const int z=column.fetch_add(1);
   if(z>=D)break;
   for(int y=0;y<H;y++)for(int x=0;x<W;x++){
     const int cell=at(x,y,z);
     if(grid[cell]){field[cell]=0;continue;}
     if((x-W/2)*(x-W/2)+(z-D/2)*(z-D/2)<52*52){field[cell]=255;continue;}
     float lum=0;
     for(const Ray &r:rays){
       float visibility=1;
       for(int n=0;n<K;n++){
         const int xx=x+r.x[n],yy=y+r.y[n],zz=z+r.z[n];
         if(unsigned(xx)>=W||unsigned(yy)>=H||unsigned(zz)>=D)break;
         if(grid[cell+r.i[n]]){
            float d=float(n)/K;
            visibility=d*d*(3-2*d);
            break;
         }
       }
       lum+=visibility*r.w;
     }
     field[cell]=uint8_t(clamp(int(255*lum/S+.5f),0,255));
   }
 }
}
int main(){
 auto fp=fopen(".cache/occ.vox","rb");if(!fp||fread(grid,1,N,fp)!=N)return 1;fclose(fp);
 for(int j=0;j<S;j++){
   Ray &r=rays[j];
   float dy=(j+.5f)/S,rad=sqrt(1-dy*dy),a=j*2.39996323f;
   r.w=.36f+dy*1.28f;
   for(int k=0;k<K;k++){
     const float t=1.02f+k*.952f;
     r.x[k]=lround(cos(a)*rad*t);r.y[k]=lround(dy*t);r.z[k]=lround(sin(a)*rad*t);
     r.i[k]=at(r.x[k],r.y[k],r.z[k]);
   }
 }
 vector<thread> pool;
 for(int i=0;i<8;i++)pool.emplace_back(process);
 for(auto &t:pool)t.join();
 fp=fopen(".cache/diffuse.vox","wb");if(!fp||fwrite(field,1,N,fp)!=N)return 2;fclose(fp);return 0;
}

