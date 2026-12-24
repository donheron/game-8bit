/* Tela, controles, som e andamento do jogo. */
const c=document.getElementById('c'), x=c.getContext('2d'), $=id=>document.getElementById(id);
const DEBUG=location.hash=='#debug';
// #fase20 abre direto numa fase, só para treinar (não conta no ranking)
const pedida=+(/^#fase(\d+)$/.exec(location.hash)||[])[1];
const TREINO=pedida>=1&&pedida<=fases.length;
const calmo=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- sprites ---------- */
const SHEETS={
  tiles:{src:'sprites/tilemap.png',size:18,cols:20},
  chars:{src:'sprites/tilemap-characters.png',size:24,cols:9},
  bgs:{src:'sprites/tilemap-backgrounds.png',size:24,cols:8}
};
const IDX={espinho:68, moeda:151, bandeira:[111,112], mola:[107,108], pedra:148, coracao:44, vazio:46, nuvem:[153,155],
  player:[0,1], bicho:[18,19,20], morcego:[24,25,26], serra:8, boss:[21,22,23]};
const MUNDOS={
  campo:  {ceu:'#dff6f5',longe:'#c2e3e8',fundo:[8,9],  topo:0,  enfeite:[124,125,128]},
  deserto:{ceu:'#fbc97b',longe:'#cb815e',fundo:[12,13],topo:40, enfeite:[127,124]},
  neve:   {ceu:'#b9dcf2',longe:'#93bfe0',fundo:[10,11],topo:80, enfeite:[126,145],cor:'#b9dcf2',so:'bgs'},
  noite:  {ceu:'#2f2a52',longe:'#241f42',fundo:[14,15],topo:0,  enfeite:[129,125],cor:'#a594dc'}
};
let mundo=MUNDOS.campo;

// pinta uma folha de sprites com outra cor, sem perder os contornos
const pintadas={};
function pinta(folha,cor,modo='multiply'){
  const k=folha+cor+modo;if(pintadas[k])return pintadas[k];
  const im=SHEETS[folha].img,t=document.createElement('canvas');t.width=im.width;t.height=im.height;
  const g=t.getContext('2d');g.drawImage(im,0,0);
  g.globalCompositeOperation=modo;g.fillStyle=cor;g.fillRect(0,0,t.width,t.height);
  g.globalCompositeOperation='destination-in';g.drawImage(im,0,0);
  return pintadas[k]=t;
}
const folhaDoMundo=f=>mundo.cor&&(!mundo.so||mundo.so==f)?pinta(f,mundo.cor):SHEETS[f].img;

// S = pixels reais por pixel do jogo (escala inteira = imagem nítida e rolagem suave)
let S=1;
const snap=v=>Math.round(v*S)/S;
function spr(sheet,i,dx,dy,flip,sx_=1,sy_=1,img){
  const s=SHEETS[sheet],n=s.size,sx=(i%s.cols)*(n+1),sy=Math.floor(i/s.cols)*(n+1);
  img=img||s.img;
  if(!flip&&sx_==1&&sy_==1){x.drawImage(img,sx,sy,n,n,snap(dx),snap(dy),n,n);return}
  x.save();
  x.translate(snap(dx+n/2),snap(dy+n));   // ancora nos pés
  x.scale(flip?-sx_:sx_,sy_);
  x.drawImage(img,sx,sy,n,n,-n/2,-n,n,n);
  x.restore();
}

/* ---------- som (gerado na hora, sem arquivos) ---------- */
let audio, mudo=guarda.le('mudo',0)==1;
function nota(f,dur,tipo='square',ate=f,quando=0,vol=.05){
  if(mudo||!audio)return;
  const t=audio.currentTime+quando,o=audio.createOscillator(),g=audio.createGain();
  o.type=tipo;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(ate,t+dur);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g).connect(audio.destination);o.start(t);o.stop(t+dur);
}
const som={
  pulo:()=>nota(260,.13,'square',520),
  duplo:()=>nota(420,.14,'square',840),
  pouso:()=>nota(140,.07,'triangle',60,0,.09),
  moeda:()=>{nota(988,.07);nota(1319,.18,'square',1319,.06)},
  morte:()=>nota(400,.4,'sawtooth',50,0,.07),
  fim:()=>[523,659,784,1047].forEach((f,i)=>nota(f,.16,'square',f,i*.09)),
  mola:()=>nota(180,.25,'square',900),
  pisou:()=>nota(300,.12,'square',110,0,.07),
  aviso:()=>nota(620,.07,'square',620,0,.05),
  abre:()=>nota(1240,.16,'square',1240,0,.07),
  tremor:()=>nota(110,.35,'sawtooth',35,0,.1),
  acerto:n=>{nota(330+n*110,.1,'square',660+n*220,0,.08);nota(90,.2,'triangle',45,0,.12)},
  dano:()=>nota(240,.25,'sawtooth',90,0,.08),
  cura:()=>[660,880].forEach((f,i)=>nota(f,.12,'square',f,i*.08)),
  explode:()=>nota(160+Math.random()*120,.25,'sawtooth',30,0,.08)
};

/* ---------- estado do jogo ---------- */
let estado='titulo', nivel=0, fase, p, ant, cam=0, camAnt=0, moedas=0, moedasFase=0,
    tempo=0, recorde=+guarda.le('recorde',0)||0, mortes=0, relogio=0, trans=1, espera=0, tremor=0, squash=0, passos=0,
    parada=0, partida='', salvarEm=1;
const parts=[], letras=[];

/* ---------- partida salva (para continuar depois) ---------- */
function salva(){
  if(!TREINO&&(estado=='jogo'||estado=='pausa'||estado=='morto'))guarda.poe('salvo',{id:partida,nivel,moedas:moedasFase,tempo,mortes});
}
function partidaSalva(){
  const s=guarda.le('salvo',null);
  return s&&typeof s.id=='string'&&s.nivel>0&&s.nivel<fases.length?s:null;
}
addEventListener('pagehide',salva);

/* ---------- nome e ranking ---------- */
let jogador='', aba='tempo', pedidoRank=0;
try{jogador=localStorage.getItem('nome')||''}catch(e){}
// chamado a cada fase concluída: atualiza a linha da partida atual
function registra(){
  if(TREINO)return;
  Rank.registra({id:partida,nome:jogador,fases:nivel+1,tempo,moedas}).then(mostraRank);
}
const relogioTexto=s=>{s=Math.floor(s*10+1e-6)/10;const m=Math.floor(s/60);return m?m+':'+(s-m*60).toFixed(1).padStart(4,'0'):s.toFixed(1)+'s'};
async function mostraRank(){
  $('abaTempo').className=aba=='tempo'?'on':'';$('abaMoedas').className=aba=='moedas'?'on':'';
  const n=++pedidoRank,r=await Rank.busca(aba);
  if(n!=pedidoRank)return;                       // chegou uma resposta mais nova
  $('tituloRank').textContent=r.geral?'Ranking geral':'Ranking';
  $('aviso').textContent=r.aviso;
  const corpo=document.createElement('tbody');corpo.id='linhas';
  for(const l of r.linhas){
    const tr=corpo.insertRow();
    tr.className=(l.voce?'voce ':'')+(l.posicao<4?'p'+l.posicao:'');
    for(const v of [l.posicao,l.nome,l.fases,relogioTexto(+l.tempo),l.moedas])tr.insertCell().textContent=v;
  }
  if(!r.linhas.length){const td=corpo.insertRow().insertCell();td.colSpan=5;td.className='vazio';td.textContent='Ninguém por aqui ainda. Termine uma fase para ser o primeiro.'}
  $('linhas').replaceWith(corpo);
}
setInterval(()=>{if(Rank.online&&!document.hidden)mostraRank()},45000);

const janelaAberta=()=>!$('janNome').hidden||$('fundoRank').classList.contains('aberto');
function fechaJanelas(){$('nome').blur();$('janNome').hidden=true;$('fundoRank').classList.remove('aberto')}
function pedeNome(){
  $('janNome').hidden=false;$('nome').value=jogador;
  const s=partidaSalva();
  $('btContinua').hidden=!s;$('btJogar').textContent=s?'Começar do zero':'Jogar';
  if(s)$('btContinua').textContent=`Continuar da fase ${s.nivel+1}`;
  setTimeout(()=>$('nome').select(),0);
}
function entra(continua){
  if(!$('formNome').reportValidity())return;
  jogador=$('nome').value.trim();
  try{localStorage.setItem('nome',jogador)}catch(e){}
  fechaJanelas();acordaSom();novoJogo(continua?partidaSalva():null);
}
$('formNome').onsubmit=e=>{e.preventDefault();entra(false)};
$('btContinua').onclick=()=>entra(true);
$('cancela').onclick=fechaJanelas;
$('abreRank').onclick=e=>{if(estado=='jogo')estado='pausa';fechaJanelas();$('fundoRank').classList.add('aberto');mostraRank();e.currentTarget.blur()};
$('fechaRank').onclick=e=>{fechaJanelas();e.currentTarget.blur()};
$('fundoRank').onclick=e=>{if(e.target===e.currentTarget)fechaJanelas()};   // toque fora fecha
$('abaTempo').onclick=e=>{aba='tempo';mostraRank();e.currentTarget.blur()};
$('abaMoedas').onclick=e=>{aba='moedas';mostraRank();e.currentTarget.blur()};

function hud(){
  $('lv').textContent=(nivel+1)+'/'+fases.length+(TREINO?' treino':nivel==BOSS?' BOSS':nivel>=10?' HARDCORE':'');
  $('co').textContent=moedas;
  $('som').textContent=mudo?'Som desligado':'Som ligado';
}
function carregar(){
  fase=novaFase(nivel);mundo=MUNDOS[mundoDe(nivel)];document.body.dataset.mundo=mundoDe(nivel);
  p=novoJogador();ant={x:p.x,y:p.y};
  cam=camAnt=0;parts.length=letras.length=0;squash=parada=0;moedasFase=moedas;hud();
}
function novoJogo(s){
  partida=s?s.id:novoId();nivel=TREINO?pedida-1:s?s.nivel:0;
  moedas=s?s.moedas:0;tempo=s?s.tempo:0;mortes=s?s.mortes:0;
  carregar();estado='jogo';trans=0;salva();
}

function solta(px,py,n,cor,forca,grav=200){
  for(let i=0;i<n;i++){
    const a=Math.random()*Math.PI*2,v=forca*(.4+Math.random()*.6);
    parts.push({x:px,y:py,vx:Math.cos(a)*v,vy:Math.sin(a)*v-forca*.3,vida:.3+Math.random()*.35,cor,grav});
  }
}
const treme=v=>{if(!calmo)tremor=Math.max(tremor,v)};

/* ---------- controles ---------- */
const teclas={}, toque={}; let apertou=false;
const MAPA_TECLAS={ArrowLeft:'esq',KeyA:'esq',ArrowRight:'dir',KeyD:'dir',Space:'pulo',ArrowUp:'pulo',KeyW:'pulo'};
const segura=k=>toque[k]||Object.keys(teclas).some(t=>teclas[t]&&MAPA_TECLAS[t]==k);

function acordaSom(){
  try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch(e){}
}
function confirmar(){
  if(estado=='titulo'||estado=='zerou'&&espera<=0){if(TREINO)novoJogo();else pedeNome();return true}
  if(estado=='pausa'){estado='jogo';return true}
  return false;
}
function alternaSom(){mudo=!mudo;guarda.poe('mudo',mudo?1:0);hud()}
function telaCheia(){
  if(document.fullscreenElement)document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(()=>{});
}
function pausar(){if(estado=='jogo')estado='pausa';else if(estado=='pausa')estado='jogo'}

addEventListener('keydown',e=>{
  if(janelaAberta()){
    if(e.code=='Escape')fechaJanelas();
    return;   // deixa digitar o nome sem acionar os atalhos
  }
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.target.closest?.('button')&&(e.code=='Enter'||e.code=='Space'))return;   // botão focado pelo teclado
  acordaSom();
  const k=MAPA_TECLAS[e.code];
  if(k||e.code=='Enter')e.preventDefault();
  if(e.repeat)return;
  teclas[e.code]=true;
  if(e.code=='KeyM')alternaSom();
  else if(e.code=='KeyF')telaCheia();
  else if(e.code=='KeyP'||e.code=='Escape')pausar();
  else if(e.code=='KeyR'&&estado=='jogo'){moedas=moedasFase;carregar()}
  else if((k=='pulo'||e.code=='Enter')&&!confirmar()&&k=='pulo')apertou=true;
});
addEventListener('keyup',e=>teclas[e.code]=false);
addEventListener('blur',()=>{for(const k in teclas)teclas[k]=false;if(estado=='jogo')estado='pausa'});
addEventListener('hashchange',()=>location.reload());
$('som').onclick=e=>{acordaSom();alternaSom();e.currentTarget.blur()};
$('tela').onclick=e=>{telaCheia();e.currentTarget.blur()};
c.addEventListener('click',()=>{acordaSom();confirmar()});
for(const b of document.querySelectorAll('#touch button')){
  const k=b.dataset.k;
  b.addEventListener('pointerdown',e=>{
    e.preventDefault();b.setPointerCapture(e.pointerId);acordaSom();
    toque[k]=true;b.classList.add('on');
    if(estado!='titulo'&&estado!='zerou'&&!confirmar()&&k=='pulo')apertou=true;
  });
  const larga=()=>{toque[k]=false;b.classList.remove('on')};
  b.addEventListener('pointerup',larga);b.addEventListener('pointercancel',larga);
  b.addEventListener('click',()=>{if(estado=='titulo'||estado=='zerou')confirmar()});
  b.addEventListener('contextmenu',e=>e.preventDefault());
}

/* ---------- atualização em passo fixo ---------- */
function update(){
  relogio+=DT;
  ant.x=p.x;ant.y=p.y;camAnt=cam;
  if(estado=='pausa')return;
  espera-=DT;
  tremor=Math.max(0,tremor-DT*14);
  squash*=Math.exp(-DT*14);
  trans=Math.min(1,trans+(estado=='jogo'?DT*2.5:0));
  for(let i=parts.length-1;i>=0;i--){
    const q=parts[i];q.vida-=DT;q.vy+=q.grav*DT;q.x+=q.vx*DT;q.y+=q.vy*DT;
    if(q.vida<=0)parts.splice(i,1);
  }
  for(let i=letras.length-1;i>=0;i--){const q=letras[i];q.y-=22*DT;if((q.vida-=DT)<=0)letras.splice(i,1)}

  if(estado=='morto'||estado=='venceu'){
    if(estado=='venceu')trans=Math.max(0,trans-DT*1.8);
    if(espera<=0){
      if(estado=='morto'){moedas=moedasFase;carregar();estado='jogo';trans=0}
      else if(nivel+1<fases.length&&!TREINO){nivel++;carregar();estado='jogo';trans=0;salva()}
      else{
        estado='zerou';espera=.8;
        if(!TREINO){
          guarda.tira('salvo');
          if(!recorde||tempo<recorde){recorde=tempo;guarda.poe('recorde',recorde)}
        }
      }
    }
    apertou=false;return;
  }
  if(estado!='jogo'){apertou=false;return}

  tempo+=DT;
  if((salvarEm-=DT)<0){salvarEm=1;salva()}
  if(parada>0){parada-=DT;return}                // congela um instante quando acerta o boss
  const ev=passo(p,fase,{esq:segura('esq'),dir:segura('dir'),pulo:segura('pulo'),apertou});
  apertou=false;
  const meio=p.x+7,pe=p.y+p.h;
  if(ev.pulou){som.pulo();squash=-.25;solta(meio,pe,6,'#fff',45)}
  if(ev.duplo){som.duplo();squash=-.3;solta(meio,pe,14,'#9ef',70,60)}
  if(ev.mola){som.mola();squash=-.4;solta(meio,pe,10,'#fff',70)}
  if(ev.pousou){som.pouso();squash=.3;solta(meio,pe,8,'#e8d8b0',55)}
  if(ev.pisou){som.pisou();squash=-.3;solta(ev.pisou[0],ev.pisou[1],14,'#fff',80)}
  if(p.chao&&Math.abs(p.vx)>60&&++passos%18==0)solta(meio-p.dir*5,pe-1,1,'#e8d8b0',20,40);
  if(ev.moedas)for(const [mx,my] of ev.moedas){moedas++;som.moeda();solta(mx,my,12,'#fd4',80);hud()}
  if(ev.bossPulou)nota(120,.3,'sawtooth',300,0,.06);
  if(ev.tremeu){som.tremor();treme(6);solta(fase.boss.x-28,162,12,'#e8d8b0',90);solta(fase.boss.x+28,162,12,'#e8d8b0',90)}
  if(ev.bipe)(ev.bipe==2?som.abre:som.aviso)();
  if(ev.acertou){
    const [bx,by,n]=ev.acertou;som.acerto(n);treme(4);squash=-.4;parada=.07;solta(bx,by,26,'#fd4',150);
    letras.push({x:bx,y:by-18,t:n>1?n+' SEGUIDOS!':'ACERTOU!',vida:.8,cor:'#ffd76a'});
  }
  if(ev.furia)som.explode();
  if(ev.curou){som.cura();solta(ev.curou[0],ev.curou[1],16,'#f66',80)}
  if(ev.quebrou)solta(ev.quebrou[0],ev.quebrou[1],8,'#c0cbdc',70);
  if(ev.explode){som.explode();treme(4);solta(fase.boss.x+(Math.random()-.5)*60,fase.boss.y-Math.random()*56,22,Math.random()<.5?'#fd4':'#f66',140)}
  if(ev.machucou&&!ev.morreu){som.dano();treme(4);solta(meio,p.y+10,16,'#f66',110)}
  if(ev.morreu){estado='morto';espera=.7;treme(5);mortes++;som.morte();solta(meio,p.y+10,28,'#f66',130,350)}
  else if(ev.fim){estado='venceu';registra();espera=.9;som.fim();solta(meio,p.y,40,'#fd4',140)}

  // câmera suave que olha um pouco à frente
  const alvo=limita(p.x+p.w/2-VW/2+p.dir*28,0,fase.w*T-VW);
  cam+=(alvo-cam)*(1-Math.exp(-DT*5));
}

/* ---------- desenho (interpolado entre passos) ---------- */
function texto(t,y,tam,cor,px=VW/2,lado='center'){
  x.font=tam>13?`bold ${tam}px Pixelify, monospace`:`${Math.round(tam*1.3)}px VT323, monospace`;x.textAlign=lado;x.textBaseline='middle';
  x.lineJoin='round';x.lineWidth=Math.max(2,tam/6);x.strokeStyle='#2b3040';x.strokeText(t,px,y);
  x.fillStyle=cor;x.fillText(t,px,y);
}
function painel(){x.fillStyle='#2b3040b0';x.fillRect(0,0,VW,VH)}

// escolhe o tile de chão pelos vizinhos: topo, meio, base; ponta esquerda, meio, ponta direita
function tileChao(m,i,j){
  const s=(a,b)=>a<0||a>=fase.w||tile(m,a,b)=='#',cima=s(i,j-1)&&j>0,baixo=j==9||s(i,j+1);
  const lado=s(i-1,j)?(s(i+1,j)?2:3):(s(i+1,j)?1:0);
  return cima?(baixo?120:140)+lado:mundo.topo+(baixo?20:0)+lado;
}

function desenhaBoss(b,k,camx){
  const bx=b.ax+(b.x-b.ax)*k-camx,by=b.ay+(b.y-b.ay)*k,falta=faltaJanela(b),j=B.janela[b.furia];
  const aberta=falta!==null&&Math.abs(falta)<=j;
  // sombra no lugar onde ele vai cair
  if(b.estado=='salto'){x.fillStyle='#e6482e88';x.fillRect(snap(b.alvo-34-camx),B.chao-2,68,3)}
  for(const o of b.ondas)for(const [dx,h] of [[-7,6],[-2,11],[3,8]]){
    x.fillStyle='#fff';x.fillRect(snap(o.x+dx-camx),B.chao-h,5,h);x.fillStyle='#ffd76a';x.fillRect(snap(o.x+dx-camx),B.chao-h+3,5,h-3);
  }
  const quadro=b.estado=='cansado'||b.estado=='prepara'||b.estado=='furia'?2:b.estado=='salto'||b.estado=='chega'?1:Math.floor(relogio*6)%2;
  const cor=['','#ffb070','#ff7a7a'][b.furia];
  const img=b.flash>0?pinta('chars','#fff','source-over'):cor?pinta('chars',cor):SHEETS.chars.img;
  const treme_=b.estado=='prepara'||b.estado=='furia'||b.estado=='morrendo'?Math.sin(relogio*70)*1.5:0;
  // espinhos da cabeça: recolhem quando a janela abre
  if(b.estado!='morrendo'){
    const q=falta===null?1:limita((Math.abs(falta)-j)/.08,0,1);
    if(b.estado!='furia'&&q>0)for(const d of [-18,18]){
      const px=bx+d+treme_,py=by-B.cabeca+4+Math.round((1-q)*20);
      x.drawImage(SHEETS.tiles.img,8*19,3*19,18,18,snap(px-18),snap(py-36),36,36);
    }
  }
  const n=3,amassa=b.estado=='prepara'?.9:1;
  x.save();x.translate(snap(bx+treme_),snap(by));x.scale(b.dir>0?-n:n,n*amassa);
  const i=IDX.boss[quadro];x.drawImage(img,(i%9)*25,Math.floor(i/9)*25,24,24,-12,-24,24,24);x.restore();
  // anel que fecha: o momento certo é quando ele encosta no círculo de dentro
  if(falta!==null){
    const cy=by-B.cabeca-2,r=12+Math.max(0,falta)*52;
    x.lineWidth=aberta?4:2;x.strokeStyle=aberta?'#7dff9b':'#fff';
    x.beginPath();x.arc(bx,cy,12,0,7);x.stroke();
    if(falta>0&&falta<1.2){x.lineWidth=2.5;x.strokeStyle=aberta?'#7dff9b':'#ffd76a';x.beginPath();x.arc(bx,cy,r,0,7);x.stroke()}
    if(aberta)texto('AGORA!',cy-24,13,'#7dff9b',bx);
  }
  for(const o of b.pedras){
    if(o.t<.6){x.fillStyle=Math.floor(o.t*12)%2?'#e6482e':'#ffd76a';x.fillRect(snap(o.x-6-camx),0,12,4)}
    else{x.fillStyle='#434a5f';x.fillRect(snap(o.x-7-camx),snap(o.y-7),14,14);x.fillStyle='#c0cbdc';x.fillRect(snap(o.x-5-camx),snap(o.y-5),10,10);x.fillStyle='#8b9bb4';x.fillRect(snap(o.x-5-camx),snap(o.y+1),10,4)}
  }
  for(const o of b.coracoes)spr('tiles',IDX.coracao,o.x-9-camx,o.y-9+Math.sin(relogio*5));
}

function draw(k){
  if(parada>0||estado=='pausa')k=1;
  x.setTransform(S,0,0,S,0,0);
  x.imageSmoothingEnabled=false;
  const camx=snap(camAnt+(cam-camAnt)*k), m=fase.m;
  const px=ant.x+(p.x-ant.x)*k, py=ant.y+(p.y-ant.y)*k;
  const sx=tremor?(Math.random()-.5)*tremor:0, sy=tremor?(Math.random()-.5)*tremor:0;

  // céu, nuvens ou estrelas, e o horizonte do mundo
  const bgs=folhaDoMundo('bgs'),HZ=VH-86;
  x.fillStyle=mundo.ceu;x.fillRect(0,0,VW,VH);
  if(mundo==MUNDOS.noite){
    x.fillStyle='#fff';
    for(let i=0;i<40;i++){x.globalAlpha=.3+.4*Math.abs(Math.sin(relogio+i));x.fillRect((i*83+7)%VW,(i*61+i*i*7)%HZ,1+i%5%2,1+i%5%2)}
    x.globalAlpha=1;x.fillStyle='#fff3d1';x.beginPath();x.arc(250,50,13,0,7);x.fill();
    x.fillStyle=mundo.ceu;x.beginPath();x.arc(244,47,11,0,7);x.fill();
  }else{
    x.fillStyle='#fffc';
    for(let i=0;i<6;i++){
      const nx=((i*97+relogio*6-camx*.15)%(VW+60)+VW+60)%(VW+60)-40, ny=14+(i*37)%52;
      x.fillRect(snap(nx),ny,28,7);x.fillRect(snap(nx+6),ny-5,14,5);
    }
  }
  if(mundo!=MUNDOS.noite)for(let i=0;i<Math.ceil(VW/24)+3;i++){
    const n=i+Math.floor(camx*.4/24);
    spr('bgs',mundo.fundo[(n*7%5+5)%5%2],i*24-(camx*.4%24),HZ,false,1,1,bgs);
  }else for(let i=0;i<16;i++){                    // serras escuras da noite
    const w=70,nx=i*48-(camx*.4%96)-60,h=26+(i%2)*18;
    x.fillStyle='#241f42';x.beginPath();x.moveTo(nx,HZ+24);x.lineTo(nx+w/2,HZ+24-h);x.lineTo(nx+w,HZ+24);x.fill();
  }
  x.fillStyle=mundo.longe;x.fillRect(0,HZ+24,VW,VH);

  x.save();x.translate(snap(sx),snap(sy));
  const chao=folhaDoMundo('tiles');
  for(let j=0;j<m.length;j++)for(let i=Math.max(0,Math.floor(camx/T)-1);i<Math.min(fase.w,camx/T+19);i++){
    const ch=m[j][i],dx=i*T-camx,dy=j*T;
    if(ch==' ')continue;
    if(ch=='#'){
      spr('tiles',tileChao(m,i,j),dx,dy,false,1,1,chao);
      const h=(i*31+j*17+nivel*7)%11;             // enfeite aqui e ali, sem função
      if(h<2&&nivel!=BOSS&&j>0&&tile(m,i,j-1)==' '&&i>2)spr('tiles',mundo.enfeite[(i+j)%mundo.enfeite.length],dx,dy-T,false,1,1,chao);
    }
    else if(ch=='^')spr('tiles',IDX.espinho,dx,dy);
    else if(ch=='o')spr('tiles',IDX.moeda,dx,dy+Math.sin(relogio*5+i*.8)*2,false,Math.max(.25,Math.abs(Math.cos(relogio*2.4+i*.3))),1);
    else if(ch=='F')spr('tiles',IDX.bandeira[Math.floor(relogio*5)%2],dx,dy);
  }
  for(const o of fase.objs){
    const ox=o.ax+(o.x-o.ax)*k-camx,oy=o.ay+(o.y-o.ay)*k;
    if(ox<-50||ox>VW+20)continue;
    if(o.tipo=='M'||o.tipo=='V'){spr('tiles',IDX.nuvem[0],ox,oy);spr('tiles',IDX.nuvem[1],ox+T,oy)}
    else if(o.tipo=='m')spr('tiles',IDX.mola[o.usou!==undefined&&fase.t-o.usou<.25?1:0],ox,oy);
    else if(o.tipo=='s'){if(o.morto<.35)spr('chars',IDX.bicho[o.morto?2:Math.floor(relogio*7)%2],ox-3,oy-6,o.dir>0,1,o.morto?.6:1)}
    else if(o.tipo=='v'){if(!o.morto)spr('chars',IDX.morcego[Math.floor(relogio*9)%3],ox-3,oy-3)}
    else{x.save();x.translate(snap(ox+9),snap(oy+9));x.rotate(relogio*5);x.drawImage(SHEETS.chars.img,8*25,0,24,24,-12,-12,24,24);x.restore()}
  }
  if(fase.boss&&(fase.boss.estado!='morrendo'||fase.boss.t<2.1))desenhaBoss(fase.boss,k,camx);
  if(estado!='morto'&&!(p.intocavel>0&&p.intocavel<5&&Math.floor(relogio*14)%2)){
    const anda=p.chao&&Math.abs(p.vx)>10?Math.floor(relogio*9)%2:(p.chao?0:1);
    spr('chars',IDX.player[anda],px-5-camx,py-4,p.dir>0,1+squash,1-squash);
  }
  for(const q of parts){x.fillStyle=q.cor;x.fillRect(snap(q.x-camx),snap(q.y),2,2)}
  for(const q of letras)texto(q.t,q.y,12,q.cor,q.x-camx);
  x.restore();

  // corações e vida do boss
  if(fase.boss&&estado!='titulo'&&estado!='zerou'){
    for(let i=0;i<3;i++)spr('tiles',i<p.vidas?IDX.coracao:IDX.vazio,6+i*17,4);
    for(let i=0;i<B.vida;i++){
      const bx=VW-8-(B.vida-i)*12-Math.floor((B.vida-1-i)/3)*4;
      x.fillStyle='#2b3040';x.fillRect(bx-1,7,12,10);x.fillStyle=i<fase.boss.vida?'#e6482e':'#6b7390';x.fillRect(bx+1,9,8,6);
    }
    if(fase.boss.estado=='chega')texto('BOSS',70,30,'#ffd76a');
    else if(estado=='jogo'&&fase.boss.vida==B.vida&&fase.boss.estado=='cansado')texto('caia na cabeça quando o anel fechar',30,10,'#fff');
  }

  // transição em círculo
  if(trans<1&&(estado=='jogo'||estado=='venceu'||estado=='pausa')){
    x.fillStyle='#2b3040';x.beginPath();x.rect(0,0,VW,VH);
    x.arc(px+7-camx,py+10,Math.max(0,trans)**1.5*380,0,Math.PI*2,true);x.fill('evenodd');
  }

  const toqueTela=matchMedia('(pointer:coarse)').matches;
  if(estado=='titulo'){
    texto('PULA E PEGA!',50,34,'#ffd76a');
    texto(TREINO?`treino da fase ${pedida} (não conta no ranking)`:'20 fases e um boss no final',80,11,'#fff');
    if(relogio%1<.65||calmo)texto(toqueTela?'toque para jogar':'aperte ESPAÇO para jogar',104,13,'#fff');
    if(recorde&&!TREINO)texto(`seu recorde: ${relogioTexto(recorde)}`,122,10,'#ffd76a');
  }else if(estado=='pausa'){
    painel();texto('PAUSA',76,28,'#fff');texto(toqueTela?'toque para continuar':'P ou ESPAÇO para continuar',108,12,'#ffd76a');
  }else if(estado=='zerou'){
    painel();texto(TREINO?'FASE CONCLUÍDA!':'VOCÊ ZEROU!',48,28,'#ffd76a');
    texto(`moedas: ${moedas}   mortes: ${mortes}`,84,12,'#fff');
    texto(`tempo: ${relogioTexto(tempo)}`+(TREINO?'':`   recorde: ${relogioTexto(recorde)}`),102,12,'#fff');
    if(espera<=0)texto(toqueTela?'toque para jogar de novo':'ESPAÇO para jogar de novo',136,12,'#7dff9b');
  }
  $('tm').textContent=relogioTexto(tempo);
}

// escala inteira que cabe na janela
function ajustar(){
  const r=$('palco').getBoundingClientRect(),dpr=devicePixelRatio||1;
  S=Math.max(1,Math.floor(Math.min((r.width-8)*dpr/VW,(r.height-8)*dpr/VH)));
  c.width=VW*S;c.height=VH*S;
  c.style.width=(VW*S/dpr+8)+'px';c.style.height=(VH*S/dpr+8)+'px';   // +8 = borda
}

// física em 120 Hz: mesma velocidade em monitor de 60, 144 ou 240 Hz
let ultimo, acum=0;
function loop(agora){
  acum+=Math.min((agora-(ultimo??agora))/1000,.1);ultimo=agora;
  while(acum>=DT){update();acum-=DT}
  draw(acum/DT);
  requestAnimationFrame(loop);
}

function mostraTiles(){       // #debug: número de cada tile
  c.width=420;c.height=200;c.style.width='1260px';c.style.height='600px';
  document.documentElement.style.overflow=document.body.style.overflow='auto';
  x.imageSmoothingEnabled=false;x.fillStyle='#345';x.fillRect(0,0,c.width,c.height);
  for(let i=0;i<180;i++){
    const dx=(i%20)*21,dy=Math.floor(i/20)*21;
    spr('tiles',i,dx,dy);x.fillStyle='#fff';x.font='5px monospace';x.fillText(i,dx,dy+6);
  }
}
Promise.all(Object.values(SHEETS).map(s=>new Promise((ok,erro)=>{s.img=new Image();s.img.onload=ok;s.img.onerror=erro;s.img.src=s.src}))).then(()=>{
  document.fonts?.load('20px VT323');document.fonts?.load('bold 20px Pixelify');
  if(DEBUG)return mostraTiles();
  if(TREINO)nivel=pedida-1;
  carregar();
  new ResizeObserver(ajustar).observe($('palco'));
  addEventListener('resize',ajustar);
  ajustar();mostraRank();
  requestAnimationFrame(loop);
}).catch(()=>{$('palco').textContent='Não consegui carregar as imagens da pasta sprites.'});
