/* Física, inimigos e boss. Não desenha nada: só calcula, sempre a 120 passos por segundo. */
const T=18, VW=320, VH=180, DT=1/120;
const F={vel:96,acelChao:1000,freioChao:1300,acelAr:750,freioAr:500,grav:1080,queda:360,pulo:360,pulo2:310,
         coyote:.09,buffer:.12,mola:500,quique:300};

const tile=(m,tx,ty)=>(m[ty]&&m[ty][tx])||' ';
const solido=(m,px,py)=>tile(m,Math.floor(px/T),Math.floor(py/T))=='#';
const aproxima=(v,alvo,passo)=>v<alvo?Math.min(v+passo,alvo):Math.max(v-passo,alvo);
const limita=(v,a,b)=>Math.max(a,Math.min(b,v));

function novoJogador(){
  return{x:20,y:9*T-20,w:14,h:20,vx:0,vy:0,chao:true,dir:1,coyote:0,buffer:0,subindo:false,extra:1,
         vidas:3,intocavel:0,sobre:null};
}

/* ---------- objetos das fases ---------- */
const onda=(t,per)=>Math.sin(t*2*Math.PI/per);
const MOVEIS={
  M:(o,t)=>({x:o.x0+onda(t,4)*2.4*T,y:o.y0}),
  V:(o,t)=>({x:o.x0,y:o.y0+onda(t,3.6)*2*T}),
  r:(o,t)=>({x:o.x0,y:o.y0+onda(t+o.fase,2.4)*1.9*T}),
  h:(o,t)=>({x:o.x0+onda(t,2.6)*1.9*T,y:o.y0}),
  v:(o,t)=>({x:o.x0+onda(t+o.fase,3)*.9*T,y:o.y0+onda(t+o.fase,1.5)*4})
};
function novaFase(n){
  const m=fases[n].map(r=>r.split('')),objs=[];
  m.forEach((lin,ty)=>lin.forEach((ch,tx)=>{
    if(!'svrhmMV'.includes(ch))return;
    lin[tx]=' ';
    const o={tipo:ch,x0:tx*T,y0:ty*T,x:tx*T,y:ty*T,fase:tx*.37,dir:-1,morto:0};
    o.ax=o.x;o.ay=o.y;objs.push(o);
  }));
  return{m,w:m[0].length,objs,t:0,boss:n==BOSS?novoBoss():null};
}

// um passo da física; devolve eventos para o jogo tocar som, soltar partículas etc.
function passo(p,f,inp){
  const ev={},m=f.m,larg=f.w*T;
  f.t+=DT;
  for(const o of f.objs){
    o.ax=o.x;o.ay=o.y;
    if(o.morto){o.morto+=DT;continue}
    if(MOVEIS[o.tipo])Object.assign(o,MOVEIS[o.tipo](o,f.t));
    else if(o.tipo=='s'){                         // anda e vira na beirada, na parede e no espinho
      const nx=o.x+o.dir*26*DT,frente=o.dir>0?nx+16:nx+2,ty=Math.floor(o.y/T),tx=Math.floor(frente/T);
      if('#^'.includes(tile(m,tx,ty))||tile(m,tx,ty+1)!='#')o.dir*=-1;else o.x=nx;
    }
  }
  p.intocavel=Math.max(0,p.intocavel-DT);

  const d=(inp.dir?1:0)-(inp.esq?1:0);
  if(d)p.dir=d;
  const a=d?(p.chao?F.acelChao:F.acelAr):(p.chao?F.freioChao:F.freioAr);
  p.vx=aproxima(p.vx,d*F.vel,a*DT);

  p.coyote=p.chao?F.coyote:p.coyote-DT;
  p.buffer=inp.apertou?F.buffer:p.buffer-DT;
  if(p.buffer>0&&p.coyote>0){p.vy=-F.pulo;p.buffer=p.coyote=0;p.chao=false;p.subindo=true;p.sobre=null;ev.pulou=true}
  else if(inp.apertou&&p.coyote<=0&&p.extra>0){p.vy=-F.pulo2;p.extra=0;p.buffer=0;p.subindo=true;ev.duplo=true}
  if(p.subindo&&!inp.pulo&&p.vy<0){p.vy*=.5;p.subindo=false}

  // horizontal: encosta na parede em vez de parar antes; a plataforma carrega o jogador
  const vx=p.vx+(p.sobre?(p.sobre.x-p.sobre.ax)/DT:0);
  let nx=p.x+vx*DT;
  const ys=[p.y,p.y+p.h/2,p.y+p.h-.01];
  if(vx>0&&ys.some(y=>solido(m,nx+p.w,y))){nx=Math.floor((nx+p.w)/T)*T-p.w;p.vx=0}
  if(vx<0&&ys.some(y=>solido(m,nx,y))){nx=(Math.floor(nx/T)+1)*T;p.vx=0}
  p.x=limita(nx,0,larg-p.w);

  // vertical
  const vy0=p.vy,pe0=p.y+p.h;
  p.vy=Math.min(p.vy+F.grav*DT,F.queda);
  let ny=p.y+(vy0+p.vy)/2*DT;
  const xs=[p.x,p.x+p.w-.01],estava=p.chao,sobre=p.sobre;
  p.chao=false;p.sobre=null;
  const pousa=y=>{
    ny=y-p.h;if(!estava&&p.vy>150)ev.pousou=true;
    p.vy=0;p.chao=true;p.subindo=false;p.extra=1;
  };
  if(p.vy>0&&xs.some(a=>solido(m,a,ny+p.h)))pousa(Math.floor((ny+p.h)/T)*T);
  else if(p.vy<0&&xs.some(a=>solido(m,a,ny))){ny=(Math.floor(ny/T)+1)*T;p.vy=0}
  else if(p.vy>0)for(const o of f.objs)
    if((o.tipo=='M'||o.tipo=='V')&&p.x+p.w>o.x&&p.x<o.x+2*T&&(sobre==o||pe0<=o.ay+.5&&ny+p.h>=o.y)){pousa(o.y);p.sobre=o;break}
  p.y=ny;

  // itens: varre os tiles que o corpo cobre
  for(let ty=Math.floor(p.y/T);ty<=Math.floor((p.y+p.h-.01)/T);ty++)
    for(let tx=Math.floor(p.x/T);tx<=Math.floor((p.x+p.w-.01)/T);tx++){
      const t=tile(m,tx,ty);
      if(t=='o'){m[ty][tx]=' ';(ev.moedas||(ev.moedas=[])).push([tx*T+9,ty*T+9])}
      else if(t=='F')ev.fim=true;
      // espinho: só a ponta desenhada machuca, não o tile inteiro
      else if(t=='^'&&p.y+p.h>ty*T+9&&p.x+p.w-2>tx*T+2&&p.x+2<tx*T+16)ev.morreu=true;
    }

  // inimigos e molas
  for(const o of f.objs){
    if(o.morto)continue;
    const cx=o.x+9,dx=Math.abs(p.x+p.w/2-cx),pe=p.y+p.h;
    if(o.tipo=='m'){
      if(p.vy>=0&&dx<13&&pe>o.y+8&&p.y<o.y+T){p.vy=-F.mola;p.chao=false;p.coyote=0;p.extra=1;p.subindo=false;o.usou=f.t;ev.mola=true}
    }else if(o.tipo=='r'||o.tipo=='h'){           // serra: redonda, não morre
      const dy=Math.max(p.y-o.y-9,0,o.y+9-pe);
      if(Math.hypot(Math.max(0,dx-p.w/2+2),dy)<9)ev.morreu=true;
    }else if(o.tipo=='s'||o.tipo=='v'){
      const topo=o.y+(o.tipo=='s'?5:3);
      if(dx<14&&pe>topo&&p.y+3<o.y+15){
        if(p.vy>0&&pe0<=topo+7){
          o.morto=DT;p.vy=inp.pulo?-F.pulo:-F.quique;p.extra=1;p.chao=false;p.coyote=0;p.subindo=false;ev.pisou=[cx,o.y+9];
        }else if(dx<12)ev.morreu=true;
      }
    }
  }
  if(f.boss)passoBoss(f.boss,p,f,inp,pe0,ev);
  if(p.y>VH+20)ev.morreu=true;
  return ev;
}

/* ---------- boss ----------
   Ciclo: anda > prepara > salto (um, dois ou três) > cansado > anda...
   Os espinhos da cabeça só recolhem dentro da "janela". Quem cai na cabeça dentro dela dá dano e quica;
   fora dela, perde um coração. Cada acerto abre outra janela na hora do próximo quique (até 3 seguidos). */
const B={vida:9,meia:28,cabeca:57,chao:9*T,
         janela:[.21,.17,.135],                   // metade da janela, em segundos, em cada nível de fúria
         primeira:1.5,segunda:3,                  // centro das duas chances quando ele cansa
         combo:[1.0,1.1]};                        // centro da janela depois do 1º e do 2º acerto
function novoBoss(){
  return{x:15*T,y:-20,vx:0,vy:0,ax:15*T,ay:-20,estado:'chega',t:0,vida:B.vida,furia:0,saltos:0,combo:0,alvos:[],dir:-1,
         flash:0,ondas:[],pedras:[],coracoes:[],prox:1};
}
// quanto falta para o centro da próxima janela (negativo = já passou); null = nenhuma
function faltaJanela(b){
  if(b.estado!='cansado')return null;
  const j=B.janela[b.furia],prox=b.alvos.find(a=>b.t<=a+j);
  return prox===undefined?null:prox-b.t;
}
const cabecaAberta=b=>{const q=faltaJanela(b);return q!==null&&Math.abs(q)<=B.janela[b.furia]};

function machuca(p,ev,deX){
  if(p.intocavel>0||ev.morreu)return;
  p.vidas--;p.intocavel=1.4;ev.machucou=true;
  p.vy=-250;p.vx=(p.x+p.w/2<deX?-1:1)*190;p.chao=false;p.coyote=0;p.subindo=false;
  if(p.vidas<=0)ev.morreu=true;
}
function passoBoss(b,p,f,inp,pe0,ev){
  const vai=e=>{b.estado=e;b.t=0},larg=f.w*T,pcx=p.x+p.w/2;
  b.ax=b.x;b.ay=b.y;b.t+=DT;b.flash=Math.max(0,b.flash-DT);
  const antes=faltaJanela(b);

  if(b.estado=='chega'){
    b.vy+=700*DT;b.y=Math.min(B.chao,b.y+b.vy*DT);
    if(b.y==B.chao&&!b.caiu){b.caiu=true;ev.tremeu=true}
    if(b.t>1.6)vai('anda');
  }else if(b.estado=='anda'){
    b.dir=pcx<b.x?-1:1;
    if(Math.abs(pcx-b.x)>75)b.x+=b.dir*(30+b.furia*8)*DT;
    if(b.t>1.3-b.furia*.2){b.saltos=1+b.furia;vai('prepara')}
  }else if(b.estado=='prepara'){
    if(b.t>.55-b.furia*.07){
      b.alvo=limita(pcx,38,larg-38);b.vx=(b.alvo-b.x)/.9;b.vy=-450;vai('salto');ev.bossPulou=true;
    }
  }else if(b.estado=='salto'){
    b.x+=b.vx*DT;b.vy+=1000*DT;b.y+=b.vy*DT;
    if(b.y>=B.chao&&b.vy>0){
      b.y=B.chao;ev.tremeu=true;
      for(const d of [-1,1])b.ondas.push({x:b.x+d*30,d,v:120+b.furia*18});
      if(--b.saltos>0)vai('prepara');
      else{b.combo=0;b.alvos=[B.primeira,B.segunda];vai('cansado')}
    }
  }else if(b.estado=='cansado'){
    const q=faltaJanela(b),j=B.janela[b.furia];
    // três bipes: dois de aviso e um quando abre
    if(q!==null&&antes!==null&&q<antes){
      for(const [q0,forte] of [[j+.5,0],[j+.25,0],[j,1]])if(antes>q0&&q<=q0)ev.bipe=forte+1;
    }
    if(q===null&&b.t>b.alvos[b.alvos.length-1]+.45)vai('anda');
  }else if(b.estado=='furia'){
    if(b.t>1.3)vai('anda');
  }else if(b.estado=='morrendo'){
    b.ondas.length=b.pedras.length=0;
    ev.explode=Math.floor(b.t*9)!=Math.floor((b.t-DT)*9);
    if(b.t>2.2)ev.fim=true;
    return;
  }

  // cabeça e corpo
  const topo=b.y-B.cabeca,pe=p.y+p.h,dx=Math.abs(pcx-b.x);
  const caindo=p.vy>0&&pe>=topo&&pe0<=topo+8,vulneravel=cabecaAberta(b);
  if(dx<B.meia+8&&caindo&&b.estado!='furia'){
    if(vulneravel){
      b.vida--;b.combo++;b.flash=.16;ev.acertou=[b.x,topo,b.combo];
      p.vy=-330;p.extra=1;p.chao=false;p.coyote=0;p.subindo=false;p.buffer=0;
      if(b.vida<=0){vai('morrendo');b.ondas.length=b.pedras.length=0;p.intocavel=9;ev.venceuBoss=true;return}
      if(b.vida%3==0){
        b.furia=3-b.vida/3;vai('furia');ev.furia=true;
        p.vx=(pcx<b.x?-1:1)*170;p.intocavel=1.2;
        b.coracoes.push({x:pcx<b.x?larg-30:30,y:20});
      }else{b.alvos=[B.combo[Math.min(b.combo,2)-1]];b.t=0}
    }else machuca(p,ev,b.x);
  }else if(dx<B.meia+4&&pe>topo+14&&p.y<b.y-4&&!['cansado','furia'].includes(b.estado))machuca(p,ev,b.x);

  // ondas de choque no chão
  for(const o of b.ondas){
    o.x+=o.d*o.v*DT;
    if(Math.abs(pcx-o.x)<11&&pe>B.chao-9)machuca(p,ev,o.x);
  }
  b.ondas=b.ondas.filter(o=>o.x>-10&&o.x<larg+10);

  // última fúria: caem pedras, com aviso no teto
  if(b.furia==2&&(b.estado=='anda'||b.estado=='prepara'||b.estado=='salto')&&(b.prox-=DT)<0){
    b.prox=1.1;b.pedras.push({x:limita(pcx+(Math.random()-.5)*110,10,larg-10),y:8,v:0,t:0});
  }
  for(const o of b.pedras){
    o.t+=DT;if(o.t>.6){o.v+=600*DT;o.y+=o.v*DT}
    if(Math.abs(pcx-o.x)<13&&p.y<o.y+7&&pe>o.y-7&&o.t>.6){machuca(p,ev,o.x);o.y=999}
    else if(o.y>B.chao-8){ev.quebrou=[o.x,B.chao-8];o.y=999}
  }
  b.pedras=b.pedras.filter(o=>o.y<900);

  // coração que cai quando ele fica furioso
  for(const o of b.coracoes){
    o.y=Math.min(B.chao-10,o.y+70*DT);
    if(Math.abs(pcx-o.x)<16&&Math.abs(p.y+10-o.y)<18){o.pego=true;p.vidas=Math.min(3,p.vidas+1);ev.curou=[o.x,o.y]}
  }
  b.coracoes=b.coracoes.filter(o=>!o.pego);
}
