// A tabletop railway. Local x is the exact distance travelled since noon.
// Keeping a separate small coordinate space also keeps the thin glaze details stable.
const NoonKitchen = (()=>{
  const W=RailwayWorld, start=W.kitchen.distance;
  const length=W.distanceAt(W.kitchen.minute+W.kitchen.duration)-start;
  const railBed=1.18;
  const step=length/W.kitchen.duration;
  const active=d=>d>=start&&d<start+length;
  const limit=([x,y,z])=>[W.clamp(x,0,length),y,W.clamp(z,-8,22)];
  function camera(distance,aspect,view,mode,free){
    const x=distance-start;
    if(view==='cabin'){
      const eye=[x-3.8,railBed+1.55,.64];
      return {eye,target:W.add(eye,[3,2.6,20]),fov:aspect<1?87:57};
    }
    const follow=mode==='follow';
    const offset=free?.offset||W.mul(follow?[16,27,-32]:[21,37,-47],aspect<.85?1.22:1);
    // Briefly hold each composition as the locomotive crosses the frame.
    const size=aspect<1?step/2:step;
    const phase=W.wrap(x/size+.5,1);
    const pan=W.smooth(W.clamp((phase-.22)/.56,0,1));
    const shot=x+size*(pan-phase);
    const target=free?.target||[(follow?x:shot)-5,2,follow?9:14];
    return {target,eye:W.add(target,offset),fov:aspect<1?54:45};
  }

  const pi=Math.PI,tau=2*pi,cos=Math.cos,sin=Math.sin;
  const cream=0xffedc7, milk=0xfff8df, sage=0x77a695, teal=0x286859,
    clay=0xc05235, gold=0xeaa141, brass=0xbb7537, bark=0x79402a, coffee=0x542b26;
  const color=c=>[c>>16,(c>>8)&255,c&255].map(v=>v/255);
  const catX=14*step, potX=11.5*step;
  const mugs=[
    {x:9*step+8.5,z:23,r:8.6,c:teal,handle:1},
    {x:9*step-9,z:20,r:7.6,c:0xf094ab,handle:-1}
  ];
  const sources=[...mugs,{x:potX,z:18,r:8.8}];
  function build(index,tail=false){
    const mesh=new W.Mesh(),shadows=new W.Mesh();
    let seed=(index+5)*31415;
    const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const box=(x,y,z,w,h,d,c,g=0)=>mesh.box(x,y,z,w,h,d,color(c),g);
    function tube(a,b,r,c,end=r,n=8){
      const axis=W.unit(W.sub(b,a)),u=W.unit(W.cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=W.cross(axis,u);
      const dir=i=>W.add(W.mul(u,cos(i*tau/n)),W.mul(v,sin(i*tau/n)));
      for(let i=0;i<n;i++){
        const p=dir(i),q=dir(i+1);
        mesh.quad(W.add(a,W.mul(p,r)),W.add(a,W.mul(q,r)),W.add(b,W.mul(q,end)),W.add(b,W.mul(p,end)),color(c));
      }
    }
    function curve(points,r,c,n=8){
      for(let i=1;i<points.length;i++)tube(points[i-1],points[i],r,c,r,n);
    }
    // Ring profile pairs are height and radius, from the foot to the lip.
    function lathe(x,y,z,profile,c,n=24,m=mesh,glow=0,stretch=1){
      const ring=([h,r],i)=>[x+r*cos(i*tau/n),y+h,z+stretch*r*sin(i*tau/n)];
      for(let j=1;j<profile.length;j++){
        const a=profile[j-1],b=profile[j];
        for(let i=0;i<n;i++){
          const p=ring(a,i),q=ring(a,i+1),r=ring(b,i+1),s=ring(b,i);
          if(a[1])m.triangle(q,p,s,color(c),glow);
          if(b[1])m.triangle(q,s,r,color(c),glow);
        }
      }
    }
    function cylinder(x,y,z,r,h,c,n=24){
      lathe(x,y,z,[[0,r],[h,r],[h,0]],c,n);
    }
    function ball(x,y,z,a,b,d,c,n=14,layers=8){
      const profile=Array.from({length:layers+1},(_,i)=>{
        const t=pi*i/layers;
        return [-b*cos(t),i===0||i===layers?0:a*sin(t)];
      });
      lathe(x,y,z,profile,c,n,mesh,0,d/a);
    }
    function shade(x,z,a,b,y=.083){
      for(const s of [1.19,1.08,.95,.79]){
        lathe(x+.12*a,y,z+.09*b,[[0,a*s],[0,0]],0x622f1e,18,shadows,-2.135,b/a);
      }
    }
    function plate(x,z,r,y=.1){
      shade(x,z,r,.93*r);
      lathe(x,y,z,[[0,.61*r],[.25,.8*r],[.7,r],[.87,r],[.96,.96*r],[.44,.78*r],[.39,0]],milk,36);
      lathe(x,y,z,[[.92,.973*r],[.96,.957*r]],teal,36);
    }
    function leaf(x,y,z,a,l,w,c,lift){
      const p=(t,s,h)=>[x+l*t*cos(a)-w*s*sin(a),y+lift*t+h,z+l*t*sin(a)+w*s*cos(a)];
      const base=p(0,0,0),tip=p(1,0,0),ridge=p(.45,0,w*.5);
      for(const s of [-1,1]){
        const edge=p(.44,s,0);
        mesh.triangle(base,ridge,edge,color(c));
        mesh.triangle(tip,edge,ridge,color(c));
      }
    }
    function herb(x,z,scale=1,y=0){
      const s=scale;
      shade(x,z,2*s,2*s,y+.084);
      lathe(x,y,z,[[0,1.4*s],[3*s,2*s],[3*s,2.2*s],[3.44*s,2.2*s],[3.44*s,0]],clay);
      cylinder(x,y+3.44*s,z,1.88*s,.05,bark);
      for(let i=0;i<7;i++){
        const a=i*2.4,h=(5+rand()*4)*s,dx=cos(a)*s,dz=sin(a)*s;
        tube([x,y+3*s,z],[x+dx,y+h,z+dz],.085*s,0x598043);
        for(let j=0;j<4;j++)leaf(x+dx,y+h-j*s*.73,z+dz,a+j*2.2,2.25*s,.78*s,
          [0x88b94b,0x498455,0x65953b,0xb0c956][j],(1.5-rand()*1.9)*s);
      }
    }
    function crock(x,z,r,h,c,y=0){
      shade(x,z,r,r,y+.084);
      lathe(x,y,z,[[0,.85*r],[.35,r],[h*.82,r],[h*.92,.83*r],[h,.83*r],[h,0]],c);
      cylinder(x,y+h,z,r*.94,.48,brass);
      cylinder(x,y+h+.48,z,r*.84,.16,0xe4a666);
      ball(x,y+h+.73,z,.43,.34,.43,bark,10);
      for(const t of [.1,.77])cylinder(x,y+h*t,z,r*1.008,.13,cream);
      box(x,y+h*.32,z-r,r*1.32,h*.31,.1,cream);
      for(let i=0;i<3;i++)box(x,y+h*(.39+.067*i),z-r-.07,r*(i===1?.82:.49),.09,.07,bark);
    }

    function toast(x,z,w,y=0){
      const s=w/10;
      shade(x,z,w*.64,2.6);
      // Rounded crown and the recessed waist of a thick slice.
      const outline=[[-4,0],[-4.6,.6],[-4.6,6],[-5.25,6.8],[-5.4,8],[-4.7,9.2],
        [-3,9.9],[0,10.2],[3,9.9],[4.7,9.2],[5.4,8],[5.25,6.8],[4.6,6],[4.6,.6],[4,0]];
      const point=([a,b],d,t=1)=>[x+a*s*t,y+(5+(b-5)*t)*s,z+d*s+.17*b*s];
      outline.forEach((p,i)=>{
        const q=outline[(i+1)%outline.length];
        mesh.quad(point(p,0),point(q,0),point(q,2),point(p,2),color(0xb96025));
        mesh.quad(point(q,0),point(p,0),point(p,-.1,.89),point(q,-.1,.89),color(0xe39943));
        mesh.triangle(point(q,-.1,.89),point(p,-.1,.89),point([0,5],-.1),color(0xffdb8b));
      });
      for(let i=0;i<40;i++){
        const p=point([(rand()-.5)*7.5,1+rand()*7.6],-.12);
        ball(...p,s*(.06+rand()*.15),s*.09,s*.035,i%2?0xf4bc65:cream,6,3);
      }
    }
    function berry(x,z,s,y,tilt=0,azimuth=0,red=0xe53729){
      const first=mesh.data.length;
      const profile=[[0,0],[.1,.31],[.38,.59],[.71,.83],[1.06,.97],[1.36,1],
        [1.59,.92],[1.79,.73],[1.89,.43],[1.83,0]];
      lathe(0,0,0,profile,red,18);
      for(let k=1;k<=7;k++){
        const [h,r]=profile[k],n=Math.round(13*r);
        for(let i=0;i<n;i++){
          const a=(i+.47*k)*tau/n;
          ball(r*cos(a),h,r*sin(a),.029,.054,.029,0xffcc81,5,3);
        }
      }
      for(let i=0;i<7;i++)leaf(0,1.9,0,i*tau/7,.77+.1*cos(i*4),.19,i%2?0x477638:0x749832,-.1+.17*sin(i*2));
      tube([0,1.86,0],[.17,2.17,0],.077,teal,.043);
      // Rotate around the plump part of the fruit, including the seeds and their normals.
      const ct=cos(tilt),st=sin(tilt),ca=cos(azimuth),sa=sin(azimuth);
      const data=mesh.data;
      for(let i=first;i<data.length;i+=10){
        for(const offset of [0,3]){
          const p=i+offset,a=data[p],b=data[p+1]-(offset?0:1.08),d=data[p+2];
          const side=a*ct+b*st,scale=offset?1:s;
          data[p]=(offset?0:x)+scale*(side*ca-d*sa);
          data[p+1]=(offset?0:y)+scale*(b*ct-a*st);
          data[p+2]=(offset?0:z)+scale*(side*sa+d*ca);
        }
      }
    }
    function strawberryBowl(x,z){
      shade(x,z,8.4,8.4);
      lathe(x,0,z,[[0,4.35],[.48,4.4],[.73,5.55],[1.56,7.28],[2.82,8.68],
        [4.44,9.72],[5.54,10.1],[5.85,10.12],[6,9.93],[5.86,9.61],
        [4.57,9.19],[3.16,8.26],[2.05,6.95],[1.35,5.12],[1.18,0]],milk,48);
      lathe(x,0,z,[[5.18,10.02],[5.42,10.1]],teal,48);
      lathe(x,0,z,[[.12,4.37],[.32,4.41]],teal,48);
      // Lower layer supports the fruit nestled in the gaps above it.
      const fruit=[
        [0,3.88,0,2.8,1.32,1.8],[-5.54,4.31,-.7,2.91,.99,2.7],
        [-1.54,4.23,-5.22,2.85,1.47,-2.5],[4.78,4.36,-3.61,2.87,.75,-.39],
        [5.23,4.42,2.65,3.04,1.82,1.12],[-1.39,4.54,5.75,3.16,1.25,2.3],
        [-5.67,8.2,2.92,2.8,1.6,2.56],[-4.52,8.76,-3.54,2.74,.82,-1.85],
        [1.52,9.02,-5.48,2.98,1.31,-.73],[6.42,8.56,-.56,2.64,1.16,-.73],
        [2.31,8.88,4.62,3.02,.92,1.17],[-.03,10.16,-.2,2.83,1.16,-2.96]
      ];
      fruit.forEach(([dx,h,dz,r,t,a],i)=>berry(x+dx,z+dz,r,h,t,a,[0xd62622,0xf0442e,0xc92221,0xe63127][i%4]));
    }
    function orange(x,z,r){
      shade(x,z,r,r*.53);
      const center=[x,r,z];
      const p=(t,l,d)=>[x+cos(t)*r*l,r+sin(t)*r*l,z+d];
      for(let i=0;i<40;i++){
        const a=tau*i/40,b=tau*(i+1)/40;
        mesh.quad(p(a,1,0),p(b,1,0),p(b,1,1.2),p(a,1,1.2),color(0xe98119));
        mesh.triangle(center,p(b,1,0),p(a,1,0),color(0xffeaad));
        const u=a+(i%4===0?.028:0),v=b-(i%4===3?.028:0);
        mesh.quad(p(u,.1,-.04),p(v,.1,-.04),p(v,.87,-.04),p(u,.87,-.04),color(i%2?0xff9a19:0xffae27));
      }
    }
    function tomato(x,z,r){
      shade(x,z,r,r);
      ball(x,r*.85,z,r,r*.86,r,0xe04422,20);
      ball(x-r*.4,r*1.33,z-r*.73,r*.15,r*.09,r*.088,0xffac70);
      for(let i=0;i<6;i++)leaf(x,r*1.73,z,i*1.05,r*.77,.17*r,0x538238,-r*.25);
    }
    function egg(x,z,r){
      const p=(a,s,h)=>[x+cos(a)*s*r*(.72+.06*sin(5*a)),h,z+sin(a)*s*r*(.69+.08*cos(3*a))];
      for(let i=0;i<48;i++){
        const a=i*tau/48,b=(i+1)*tau/48;
        mesh.quad(p(a,.88,1.02),p(b,.88,1.02),p(b,1,.61),p(a,1,.61),color(0xffeac0));
        mesh.triangle([x,1.25,z],p(b,.88,1.02),p(a,.88,1.02),color(0xfffae8));
      }
      ball(x,1.15,z-1,r*.33,r*.22,r*.33,0xffaa12,26);
      ball(x-r*.12,1.15+r*.18,z-1-r*.14,.67,.12,.36,0xffed9a);
    }
    function breakfast(x,z){
      const radius=15.5;
      plate(x,z,radius);
      egg(x-2.55,z+2.74,10.5);
      // Place the strips across the near side of the dish, following its curved rim.
      const bands=[0x8b361f,0xc45a32,0xffbe86,0xae4224,0xdd7144,0xffcf95,0x933a21];
      const widths=[0,.08,.26,.39,.61,.76,.92,1];
      for(let j=0;j<3;j++){
        const point=(i,k,base=false)=>{
          const t=i/30,phase=t*(12+j)+j*1.9;
          const along=(t-.5)*[14,12.6,9.7][j]+.35*sin(j*3.7);
          const across=5.93+j*2.42+.29*sin(phase*.61)+.2*sin(phase*.89+j)
            +(widths[k]-.5)*(1.99+.16*sin(phase))+.076*sin(phase+k*1.4);
          const d=Math.hypot(along,across)/radius;
          const floor=.49+.05*Math.min(1,d/.78)+.52*Math.max(0,(d-.78)/.18);
          const curl=.22*(1+sin(phase))+.08*(1+cos(phase*1.8+k*.29));
          return [x+.73*along+.683*across,floor+(base?.01:.32+curl),z+.683*along-.73*across];
        };
        const crust=color(0x85361e);
        for(let i=0;i<30;i++){
          for(let k=0;k<bands.length;k++){
            mesh.quad(point(i,k),point(i+1,k),point(i+1,k+1),point(i,k+1),color(bands[k]));
          }
          for(const k of [0,7])mesh.quad(point(i,k,true),point(i+1,k,true),point(i+1,k),point(i,k),crust);
        }
        for(const i of [0,30])for(let k=0;k<7;k++){
          mesh.quad(point(i,k,true),point(i,k),point(i,k+1),point(i,k+1,true),crust);
        }
      }
    }
    function pancake(x,z){
      plate(x,z,8);
      for(let i=0;i<5;i++){
        const r=5+rand()*.45;
        lathe(x+.23*sin(i*2),.58+i*1.02,z,[[0,r-.48],[.25,r],[.84,r],[1.06,r-.3],[1.06,0]],0xe09540,28);
        cylinder(x,.58+i*1.02+.89,z,r-.15,.16,0xb75d20);
      }
      cylinder(x,5.77,z,3.8,.16,0xa84c15);
      box(x,5.93,z,3,.95,2.7,0xffdf77);
      for(const dx of [-2,1.4])ball(x+dx,4.15,z-4.98,.45,1.72,.4,0xa84c15);
      shade(x+4,z-4,1.1,1,.76);
      berry(x+4,z-4,1.32,2.04,.94,-.68);
    }
    function mug({x,z,r,c,handle}){
      shade(x,z,r,r);
      lathe(x,0,z,[[0,.72*r],[.14*r,.91*r],[.3*r,.95*r],[1.46*r,r],[1.5*r,.98*r],[1.5*r,.92*r],[1.29*r,.90*r]],c,36);
      for(const t of [.24,1.39]){
        const radius=(t>1?.999:.947)*r;
        lathe(x,t*r,z,[[0,radius],[.16,radius]],cream,36);
      }
      cylinder(x,1.33*r,z,.91*r,.05,coffee,36);
      for(let i=0;i<14;i++)ball(x+.97*r*cos(tau*i/14),r*.79,z+.97*r*sin(tau*i/14),.075*r,.075*r,.075*r,milk,9,5);
      const points=Array.from({length:33},(_,i)=>{
        const a=pi*i/32,d=r*(.92+.53*sin(a)),y=r*(.79+.41*cos(a));
        return [x+handle*d,y,z];
      });
      curve(points,r*.104,c,12);
      for(let i=2;i<32;i+=3)ball(...points[i],r*.105,r*.105,r*.105,c,10,5);
    }
    function pot(x,z){
      shade(x,z,13,11);
      cylinder(x,0,z,12,.8,0x363937,36);
      cylinder(x,.81,z,10.2,.7,0xf68225,36);
      lathe(x,1.5,z,[[0,8],[1,9.5],[10,10],[10.35,10.35],[10.6,10.3],[10.6,9.65],[9.5,9.5]],clay,40);
      for(const h of [2.65,10.32,10.74]){
        const r=9.56+.055*(h-2);
        lathe(x,h,z,[[0,r],[.16,r]],cream,40);
      }
      for(let j=0;j<9;j++){
        const a=tau*j/9,b=x+9.82*cos(a),d=z+9.82*sin(a);
        for(let k=0;k<6;k++){
          const t=k*pi/3;
          ball(b+.74*sin(t)*sin(a),6.62+.74*cos(t),d-.74*sin(t)*cos(a),.34,.42,.34,cream,8,5);
        }
        ball(b,6.62,d,.45,.46,.45,gold,8);
      }
      cylinder(x,11.7,z,10.35,.42,0x43342d,40);
      cylinder(x,12.13,z,9.79,.08,0xe89438,40);
      for(let i=0;i<30;i++)ball(x+14*(rand()-.5),12.16,z+12*(rand()-.5),.7,.42,.6,[cream,0x72943a,0xe65319][i%3],9,5);
      for(const d of [-1,1]){
        tube([x+9*d,9,z],[x+14*d,9,z],.88,coffee);
        ball(x+14*d,9,z,1,.95,2.2,coffee);
      }
    }

    function honey(x,z){
      shade(x,z,4,4);
      lathe(x,0,z,[[0,3.3],[.6,4],[8.7,4],[9.5,3.5],[9.6,0]],0xb85018);
      lathe(x,0,z,[[0,3.5],[.7,4.28],[9,4.28],[9.9,3.62]],0xffedb2,32,shadows,-2.16);
      for(let i=0;i<32;i++){
        const p=(j,y,r)=>[x+r*cos(j*tau/32),y,z+r*sin(j*tau/32)];
        mesh.quad(p(i,10.48,3.91),p(i+1,10.48,3.91),p(i+1,8.6+.4*sin(i*1.5),4.62),
          p(i,8.6+.4*sin((i-1)*1.5),4.62),color(i%2?0xb3342b:cream));
      }
      cylinder(x,10.48,z,3.91,.34,clay);
      box(x,2.81,z-4,5.2,3.66,.14,cream);
      ball(x,4.62,z-4.1,1.14,1.18,.15,clay);
      box(x,5.66,z-4.26,1.3,.33,.1,teal);
      for(let j=0;j<2;j++)box(x-2.75,5.2+j*2.46,z-3.11,.26,2-j*1.37,.28,0xffdb8a);
    }
    function cat(x){
      const fur=0xed923d,stripe=0xbc5423,white=0xffe5ae;
      shade(x,18,23,11);
      for(const dx of [-11,-3,11])shade(x+dx,10,4.5,3.4);
      ball(x+5,6.3,20,16,7.1,8.8,fur,30,16);
      function marking(center,radii,from,to,side,width){
        const p=(t,d)=>{
          const a=W.mix(from,to,t),b=side+d*width*Math.pow(sin(pi*t),.62)+.021*sin(t*5);
          const n=[sin(b),cos(a)*cos(b),-sin(a)*cos(b)];
          return center.map((v,i)=>v+(radii[i]+.095)*n[i]);
        };
        for(let i=0;i<18;i++)mesh.quad(p(i/18,-1),p((i+1)/18,-1),p((i+1)/18,1),p(i/18,1),color(stripe));
      }
      for(let i=-1;i<4;i++)marking([x+5,6.3,20],[16,7.1,8.8],-.62,1.52+.31*cos(i*3),i*.204,.062);
      for(const dx of [-11,-3,11]){
        ball(x+dx,1.62,10,4.3,1.74,2.8,white,18);
        for(const q of [-1,0,1])ball(x+dx+q*1.32,1.15,7.94,1.12,1.08,1.12,white);
      }
      x-=8;
      ball(x,7.15,15,8.55,6.72,6.8,fur,32,18);
      for(const s of [-1,1]){
        const a=[x+s*2.7,12.4,13],b=[x+s*8.1,9.3,13],tip=[x+s*7.46,16.55,12.5],rear=[x+s*5,12,18];
        for(const pair of [[a,b],[b,rear],[rear,a]])mesh.triangle(pair[0],pair[1],tip,color(fur));
        mesh.triangle([x+s*4.2,12.6,12.84],[x+s*7.46,10.8,12.84],[x+s*7.08,15.55,12.5],color(0xe67c64));
        ball(x+s*1.57,5.55,8.64,2.45,1.71,1.21,white,18);
        const face=(dx,y)=>[x+s*dx,y,15-6.8*Math.sqrt(Math.max(.02,1-(dx/8.55)**2-((y-7.15)/6.72)**2))-.075];
        curve(Array.from({length:13},(_,i)=>face(1.65+i*.255,7.76-.59*sin(i*pi/12))),.126,coffee);
        for(let i=0;i<3;i++){
          tube([x+s*3,5.75-i*.47,7.85],[x+s*(7.9+i*.39),6.52-i*1.32,7.46],.067,cream,.025);
          marking([x,7.15,15],[8.55,6.72,6.8],1.64-i*.21,1.72-i*.23,s*1.1,.33);
        }
      }
      ball(x,6.32,7.36,.83,.46,.42,0xcb7255);
      for(const d of [-1,0,1]){
        marking([x,7.15,15],[8.55,6.72,6.8],-.4,d?1.02:1.23,d*.26,.068);
      }
    }
    if(tail){
      const point=i=>[i*.94,3.9-2.33*sin(i*.147),-5.9*sin(i*.12)];
      for(let i=0;i<21;i++)tube(point(i),point(i+1),1.54,i>17?cream:i%5<2?0xb95623:0xe48730,1.54,12);
      ball(...point(21),1.55,1.55,1.55,cream);
      return mesh.data;
    }
    // Each minute shares the same worktop and joinery but has its own arrangement.
    const x=index*step,l=x-step/2;
    box(x,-2.1,9,step+.01,2,112,bark);
    for(let j=-5;j<=7;j++)box(x,-.13,j*8,step+.003,.13,7.96,[0xda985b,0xe5ac70,0xe7b676,0xdca16a][(j+5)%4]);
    box(x,0,0,step,railBed,2.34,bark);
    for(const d of [-.51,.51])box(x,railBed+.12,d,step+.01,.105,.115,0x776055);
    for(let i=0;i<38;i++)box(l+i*step/38,railBed,0,.3,.13,1.94,bark);
    const worktop=mesh.data.length;
    // Warm ceramic tiles, inset doors and a deep windowsill with garden beyond.
    const windowBay=[0,1,4,5,8,9,10,13,14,15,16,17,18].includes(index);
    const base=windowBay?6:25;
    box(x,-.2,45,step+.01,base,1.3,0xd6c29c);
    for(let j=0;j<base/4-1;j++)for(let i=0;i<10;i++)
      box(l+step*(i+.5)/10,j*4,44.21,step/10-.11,3.91,.33,[0xffecc8,0xf3dfba,0xfff1d3][Math.floor(rand()*3)]);
    if(windowBay){
      box(x,4.05,42,step,.97,7,0x99592f);
      box(x,5,44,step,1.3,2,cream);
      for(let i=0;i<4;i++)box(l+i*step/4,5,44,i===0?1.48:.64,46,1.5,milk);
      for(const h of [15,30,45])box(x,h,44,step,.72,1,milk);
      for(let j=0;j<10;j++){
        const a=l+j*step/10,h=5+rand()*11;
        ball(a,h-7,64+rand()*9,9,9,7,[0x8ab273,0xadca72,0x5f9875][j%3],10,6);
      }
      if(index===1||index===13)herb(x+10,41,1.33,5);
    }else{
      box(x,23,43,step,40,6,teal);
      for(let j=0;j<3;j++){
        const a=l+step*(j+.5)/3;
        box(a,24,39,step/3-.18,23,2,sage);
        box(a,25.35,37.93,step/3-2.6,20,.44,0x669789);
        box(a,25.82,37.73,step/3-3.45,19,.3,0x87ae94);
        ball(a+4.9,26.65,37.22,.56,.56,.56,brass);
      }
      box(x,13,39,step,1.12,11,0xae7244);
      if(index===2||index===11){
        for(let j=0;j<3;j++)crock(x-9+8*j,39,2.25+rand(),5.2+rand()*3,[cream,clay,sage][j],14.12);
      }
      tube([l,11.8,36],[l+step,11.8,36],.19,brass);
      if(index===6||index===12)for(let j=0;j<3;j++){
        const a=x-15+j*4;
        tube([a,11.8,36],[a,6.2,35],.24,bark);
        ball(a,5.8,35,1.2,1.58,.44,j%2?brass:teal);
      }
    }
    // Printed tea towel behind the track.
    if(index===5||index===14){
      box(x,.005,19,step-.3,.05,29,0xf9dfad);
      const thread=index%2?0xd4755e:0x649790;
      for(let i=-7;i<=7;i++)box(x+i*2.86,.056,19,.28,.006,29,thread);
      for(let i=-4;i<=4;i++)box(x,.063,19,step-.3,.006,.29,thread);
    }
    // Leave the gaps between settings clear, especially on both sides of the cat.
    switch(index){
      case 0: toast(x,17,14);toast(x+9,22,12);break;
      case 2: honey(x-7,18);break;
      case 3: orange(x-12,16,6);orange(x-2,11,4);break;
      case 4: strawberryBowl(x,17);break;
      case 5: tomato(x-4,10,3);tomato(x+3,15,5);tomato(x+10,9,2.7);break;
      case 6: breakfast(x,16);break;
      case 8: pancake(x-8,13);break;
      case 9: mugs.forEach(mug);break;
      case 10: herb(x+4,26,1.35);break;
      case 11: pot(potX,18);break;
      case 14: {
        const first=mesh.data.length,shadowStart=shadows.data.length;
        cat(catX+6);
        for(let i=first;i<mesh.data.length;i+=10)mesh.data[i+2]+=5;
        for(let i=shadowStart;i<shadows.data.length;i+=10)shadows.data[i+2]+=5;
        break;
      }
      case 16: herb(x+5,22,1.85);break;
    }
    for(const data of [mesh.data,shadows.data]){
      for(let i=data===mesh.data?worktop:0;i<data.length;i+=10)data[i+2]+=11;
    }
    if(index===1){
      const a=x-7;
      shade(a,8,3,1.9);
      ball(a,.67,8,3,.61,1.88,0xb9824a,20);
      ball(a,.93,8,2.61,.42,1.59,0xe4b870,20);
      tube([a+2.5,.69,8],[a+15,.31,6],.26,brass,.5);
      ball(a+15,.31,6,1.4,.31,.68,brass);
    }
    if(index===12){
      for(let j=0;j<4;j++)leaf(x+5,.1,9,j*1.65,3.4,1.25,j%2?0x609048:0x8fa53e,.32);

    }
    if(index===0||index===8)for(let i=0;i<12;i++){
      const a=l+rand()*step,z=3+rand()*10,s=.07+rand()*.24;
      ball(a,s*.51,z,s,s*.65,s*.88,0xffcf78,6,3);
    }
    return {solid:mesh.data,shadow:shadows.data};
  }

  function renderer({buffer,draw,drawPoints,drawTransparent,release,dynamic}){
    const chunks=new Map(), particles=new Float32Array((60+30*sources.length)*10);
    let tail,steam,bubble;
    function clear(){
      if(!chunks.size)return;
      for(const part of chunks.values()){release(part.solid);release(part.shadow)}
      chunks.clear();
      if(tail)release(tail);
      if(bubble)release(bubble);
      bubble=null;
      release(steam);
      tail=steam=null;
    }
    function paint(cam,time,distance,aerial,engine,coach){
      const x=distance-start,center=Math.round((aerial?cam.target:cam.eye)[0]/step);
      const span=Math.max(2,Math.min(5,Math.ceil(cam.aspect*1.1)));
      for(const [i,part] of chunks)if(Math.abs(i-center)>span){
        release(part.solid);release(part.shadow);chunks.delete(i);
      }
      for(let i=center-span;i<=center+span;i++){
        if(!chunks.has(i)){
          const chunk=build(i);
          chunks.set(i,{solid:buffer(chunk.solid),shadow:buffer(chunk.shadow)});
        }
        draw(chunks.get(i).solid);
      }
      if(chunks.has(14)){
        tail ||= buffer(build(14,true));
        const a=.13*sin(time*.66)+.04*sin(time*1.32);
        draw(tail,[catX+23,0,32],[cos(a),0,sin(a)]);
      }
      if(chunks.has(11)){
        if(!bubble){
          const m=new W.Mesh();
          m.cone(0,0,0,1,.84,.52,color(0xffbb51),10);
          m.cone(0,.52,0,.84,.32,.32,color(0xffd576),10);
          m.cone(0,.84,0,.32,0,.06,color(cream),10);
          bubble=buffer(m.data);
        }
        for(let i=0;i<12;i++){
          const phase=W.wrap(time*.52+i*.381,1);
          const size=.68*sin(pi*phase);
          const r=2+i%6;
          draw(bubble,[potX+r*sin(2.4*i),12.21,29+r*cos(2.4*i)],undefined,undefined,size);
        }
      }
      if(aerial)for(let i=0;i<4;i++)draw(i?coach:engine,[x-i*3.8,railBed+.19,0]);
      for(const part of chunks.values())drawTransparent(part.shadow);
      steam ||= buffer(particles,dynamic);
      let n=0;
      function puff(a,b,c,size,alpha){
        const off=n++*10;
        particles[off]=a;particles[off+1]=b;particles[off+2]=c;
        particles[off+3]=size;particles[off+9]=alpha;
      }
      for(const {x:sourceX,z,r} of sources)if(Math.abs(sourceX/step-center)<=2){
        for(let j=0;j<30;j++){
          const t=W.wrap(time*.119+j/30,1);
          puff(sourceX+sin(7*t+2*(j%3)+time*.48+sourceX)*r*.32,r*1.35+t*13,z+11+cos(j*2)*r*.34,1+t*5,sin(pi*t)*.16);
        }
      }
      for(let j=0;j<60;j++){
        const t=W.wrap(j*.537+time*.033,1);
        const eye=cam.eye[0];
        puff(eye+W.wrap(j*71.3-eye,124)-62+sin(time*.35+j),t*17,6+j%19,.064+.03*sin(j),.67*sin(pi*t));
      }
      steam.count=n;
      drawPoints(steam,particles,cam.fov,[1,.959,.83]);
    }
    return {paint,clear};
  }
  return {active,camera,limit,renderer};
})();
