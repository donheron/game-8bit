/* Ranking: geral (Supabase) quando js/config.js está preenchido; senão, só deste navegador. */
const guarda={
  le(k,padrao){try{return JSON.parse(localStorage.getItem(k))??padrao}catch(e){return padrao}},
  poe(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},
  tira(k){try{localStorage.removeItem(k)}catch(e){}}
};
function novoId(){
  const b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;
  const h=[...b].map(v=>v.toString(16).padStart(2,'0')).join('');
  return h.replace(/(.{8})(.{4})(.{4})(.{4})/,'$1-$2-$3-$4-');
}
const Rank=(()=>{
  const online=!!(CONFIG.SUPABASE_URL&&CONFIG.SUPABASE_KEY);
  let eu=guarda.le('jogadorId',null);
  if(!eu){eu=novoId();guarda.poe('jogadorId',eu)}
  const ORDEM={
    tempo:(a,b)=>b.fases-a.fases||a.tempo-b.tempo,     // quem foi mais longe; empate = mais rápido
    moedas:(a,b)=>b.moedas-a.moedas||a.tempo-b.tempo
  };

  async function chama(fn,corpo){
    const corta=new AbortController(),relogio=setTimeout(()=>corta.abort(),8000);
    try{
      const r=await fetch(CONFIG.SUPABASE_URL.replace(/\/+$/,'')+'/rest/v1/rpc/'+fn,{
        method:'POST',signal:corta.signal,
        headers:{apikey:CONFIG.SUPABASE_KEY,'Content-Type':'application/json'},
        body:JSON.stringify(corpo)});
      if(!r.ok){const e=new Error('banco respondeu '+r.status);e.status=r.status;throw e}
      const t=await r.text();return t?JSON.parse(t):null;
    }finally{clearTimeout(relogio)}
  }

  // o que não chegou ao banco fica guardado e é reenviado depois
  let enviando=null,tentaDeNovo=0;
  function envia(){
    if(!online)return Promise.resolve();
    return enviando||(enviando=(async()=>{
      await null;                                      // garante que 'enviando' já foi guardado
      try{
        for(;;){
          const fila=guarda.le('pendentes',{}),id=Object.keys(fila)[0];
          if(!id)return;
          const r=fila[id];
          try{
            const ok=await chama('registrar_partida',{p_id:id,p_jogador:eu,p_nome:r.nome,p_fases:r.fases,
              p_tempo:+r.tempo.toFixed(2),p_moedas:r.moedas});
            if(ok===false){                            // cedo demais para o banco: espera um pouco
              clearTimeout(tentaDeNovo);tentaDeNovo=setTimeout(()=>envia().catch(()=>{}),4500);return;
            }
          }catch(e){if(e.status!=400)throw e}          // 400 = recusado de vez, não adianta repetir
          const agora=guarda.le('pendentes',{});        // pode ter avançado durante o envio
          if(agora[id]&&agora[id].fases==r.fases){delete agora[id];guarda.poe('pendentes',agora)}
        }
      }finally{enviando=null}
    })());
  }
  function registra(r){
    let l=guarda.le('ranking',[]).filter(v=>v.id!=r.id);l.push(r);
    const top=new Set(Object.values(ORDEM).flatMap(o=>[...l].sort(o).slice(0,20)));
    guarda.poe('ranking',l.filter(v=>top.has(v)));
    if(online){const f=guarda.le('pendentes',{});f[r.id]=r;guarda.poe('pendentes',f)}
    return envia().catch(()=>{});
  }
  const locais=o=>guarda.le('ranking',[]).sort(ORDEM[o]).slice(0,20)
    .map((r,i)=>({posicao:i+1,nome:r.nome,fases:r.fases,tempo:r.tempo,moedas:r.moedas}));
  async function busca(ordem){
    if(!online)return{geral:false,aviso:'Ranking só deste navegador: o banco online ainda não foi ligado.',linhas:locais(ordem)};
    try{
      await envia().catch(()=>{});
      return{geral:true,aviso:'Todos os jogadores, melhor partida de cada um.',linhas:await chama('ranking_geral',{p_ordem:ordem,p_jogador:eu})};
    }catch(e){
      return{geral:false,aviso:'Sem conexão com o ranking geral. Mostrando só este navegador.',linhas:locais(ordem)};
    }
  }
  return{online,registra,busca};
})();
