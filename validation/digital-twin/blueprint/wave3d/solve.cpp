// Cell-centered second-order scalar wave equation, rigid boundary / no normal flux.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <limits>
#include <stdexcept>
#include <vector>

constexpr double speed=343.;
struct Source { int i; float w; };
template<typename T> void write(std::ofstream& file,const T* data,size_t n) {
    file.write(reinterpret_cast<const char*>(data),sizeof(T)*n);
    if(!file) throw std::runtime_error("output write failed");
}
int main(int argc,char** argv) try {
    if(argc!=4) throw std::runtime_error("usage: solve scene.txt samples.bin volume.f32");
    std::ifstream in(argv[1]);
    int nx,ny,nz,steps,stride,decim,ns,nr,nrprobe;
    double dx, dt;
    if(!(in>>nx>>ny>>nz>>dx>>dt>>steps>>stride>>decim>>ns>>nr>>nrprobe)) throw std::runtime_error("scene header");
    const double r=speed*dt/dx;
    if(!(nx>2&&ny>2&&nz>2&&r>0&&r<=1/std::sqrt(3.)&&steps>0&&stride>0&&
         decim>0&&nx%decim==0&&ny%decim==0&&nz%decim==0&&ns>=0&&nr>=0&&nrprobe>=0
         && static_cast<double>(nx)*ny*nz < 1e8))
        throw std::runtime_error("invalid grid/Courant/stride");
    std::vector<std::array<int,6>> rect(nr);
    const int pitch=nx+2, layer=(ny+2)*pitch, n=(nz+2)*layer;
    auto idx=[&](int x,int y,int z){return (z+1)*layer+(y+1)*pitch+x+1;};
    std::vector<uint8_t> air(n,0),flags(n,0);
    for(int z=0;z<nz;++z) for(int y=0;y<ny;++y)
        std::fill_n(air.begin()+idx(0,y,z),nx,1);
    for(auto& q:rect){
        if(!(in>>q[0]>>q[1]>>q[2]>>q[3]>>q[4]>>q[5])||
           q[0]<0||q[2]<0||q[4]<0||q[1]>nx||q[3]>ny||q[5]>nz||
           q[0]>=q[1]||q[2]>=q[3]||q[4]>=q[5]) throw std::runtime_error("unresolved solid");
        for(int z=q[4];z<q[5];++z) for(int y=q[2];y<q[3];++y)
            std::fill_n(air.begin()+idx(q[0],y,z),q[1]-q[0],0);
    }
    const std::array<int,6> off{-1,1,-pitch,pitch,-layer,layer};
    for(int z=0;z<nz;++z) for(int y=0;y<ny;++y) for(int x=0;x<nx;++x){
        int i=idx(x,y,z);
        if(air[i]) for(int k=0;k<6;++k) flags[i]|=air[i+off[k]]<<k;
    }
    int mode_x,mode_y,mode_z;
    if(!(in>>mode_x>>mode_y>>mode_z)||mode_x<0||mode_y<0||mode_z<0)
        throw std::runtime_error("modal input");
    std::vector<int> probes;
    for(int k=0;k<nrprobe;++k){
        int x,y,z;
        if(!(in>>x>>y>>z)||x<0||x>=nx||y<0||y>=ny||z<0||z>=nz||!air[idx(x,y,z)])
            throw std::runtime_error("probe outside air");
        probes.push_back(idx(x,y,z));
    }
    std::vector<Source> src;
    for(int k=0;k<ns;++k){
        int x,y,z; float w;
        if(!(in>>x>>y>>z>>w)||x<0||x>=nx||y<0||y>=ny||z<0||z>=nz||!air[idx(x,y,z)]||!std::isfinite(w))
            throw std::runtime_error("source outside air");
        src.push_back({idx(x,y,z),w});
    }
    std::vector<float> aa(n),bb(n),cc(n);
    auto* a=aa.data();auto* b=bb.data();auto* c=cc.data();
    const double pi=std::acos(-1);
    const double modalomega=speed*pi*std::sqrt(std::pow(mode_x/(nx*dx),2)
        +std::pow(mode_y/(ny*dx),2)+std::pow(mode_z/(nz*dx),2));
    if(modalomega>0) for(int z=0;z<nz;++z) for(int y=0;y<ny;++y) for(int x=0;x<nx;++x){
        const int i=idx(x,y,z);
        b[i]=air[i]*std::cos(pi*mode_x*(x+.5)/nx)*std::cos(pi*mode_y*(y+.5)/ny)*std::cos(pi*mode_z*(z+.5)/nz);
        a[i]=b[i]*std::cos(modalomega*dt);
    }
    std::ofstream trace(argv[2],std::ios::binary), movie(argv[3],std::ios::binary);
    const float r2=r*r;
    std::vector<float> frame;
    auto record=[&](){
        for(int q:probes) write(trace,b+q,1);
        frame.clear();
        for(int z=decim/2;z<nz;z+=decim) for(int y=decim/2;y<ny;y+=decim)
            for(int x=decim/2;x<nx;x+=decim) frame.push_back(b[idx(x,y,z)]);
        write(movie,frame.data(),frame.size());
    };
    record();
    for(int t=1;t<=steps;++t){
        #pragma omp parallel for schedule(static)
        for(int z=0;z<nz;++z) for(int y=0;y<ny;++y){
            const int start=idx(0,y,z);
            #pragma omp simd
            for(int i=start;i<start+nx;++i){
                const float p=b[i];const unsigned f=flags[i];
                // At each closed face take p at the cell itself (exact zero flux).
                const float lap=((f&1)?b[i-1]-p:0)+((f&2)?b[i+1]-p:0)
                    +((f&4)?b[i-pitch]-p:0)+((f&8)?b[i+pitch]-p:0)
                    +((f&16)?b[i-layer]-p:0)+((f&32)?b[i+layer]-p:0);
                c[i]=2*p-a[i]+r2*lap;
            }
        }
        const double ts=(t-1)*dt,q=pi*360.*(ts-.0033);
        if(ts<.009) {
            const float ampl=(1-2*q*q)*std::exp(-q*q);
            for(const auto& p:src) c[p.i]+=p.w*ampl;
        }
        std::swap(a,b);std::swap(b,c);
        if(t%stride==0||t==steps) record();
    }
    if(!std::all_of(b,b+n,[](float x){return std::isfinite(x);})) throw std::runtime_error("nonfinite wave");
    return 0;
} catch(const std::exception& e){std::cerr<<e.what()<<'\n';return 1;}
