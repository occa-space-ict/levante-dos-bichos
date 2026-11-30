/* Camada de dados: fala com a planilha (Google Apps Script).
   - O Bichário mostra só espécies aprovadas na planilha (mais as fundadoras abaixo).
   - Cada navegador tem um código próprio (uid) que nunca aparece para os outros.
   - Inscrição: db.inscrever(entrada, contato) -> {status:"pendente"|"aprovada"}. */
(function(){
"use strict";
var URL_ = (window.LEVANTE_PLANILHA||"").trim(), LS = "levante:";
var SEED = {inscricoes:{fundadores:{atualizado:1,entradas:[
 {tipo:"comunidade",nome:"DSE",bicho:"Tubarão",cor:"#1f4fd1",descricao:"",historia:"",link:"",angustia:"",tamanho:"",tracos:{r:1,s:-2,e:-1,a:2},em:1},
 {tipo:"comunidade",nome:"RFEQ",bicho:"Caranguejo",cor:"#d6332b",descricao:"",historia:"",link:"",angustia:"",tamanho:"",tracos:{r:-1,s:2,e:1,a:0},em:2},
 {tipo:"comunidade",nome:"OCCA",bicho:"Polvo",cor:"#fbf6ee",descricao:"Associação civil de Olinda que atua em educação, inovação aberta, economia criativa, tecnologia, cultura e patrimônio, e sustentabilidade. Fundada em 2020.",historia:"",link:"",angustia:"",tamanho:"",tracos:{r:0,s:-1,e:2,a:1},em:3}]}}};
function lerLS(k, d){ try { var v = localStorage.getItem(LS+k); return v ? JSON.parse(v) : d; } catch(e){ return d; } }
function gravaLS(k, v){ try { localStorage.setItem(LS+k, JSON.stringify(v)); } catch(e){} }
var uid = lerLS("uid", null);
if (!uid){ uid = "u"+Date.now().toString(36)+Math.random().toString(36).slice(2,10); gravaLS("uid", uid); }
var cache = {}, ouvintes = {}, carregado = {};
function erro(code){ var e = new Error(code); e.code = code; return e; }

/* "Minhas" inscrições: o que a planilha devolveu para este navegador, ou a cópia local enquanto não carrega. */
function minhas(){ return lerLS("minhas", []); }
function docsDe(col){
  var m = {}; var seed = SEED[col]||{}; Object.keys(seed).forEach(function(id){ m[id] = seed[id]; });
  var remoto = cache[col]||{}; Object.keys(remoto).forEach(function(id){ m[id] = remoto[id]; });
  if (col === "inscricoes"){
    m[uid] = {entradas: minhas()};
    /* Sem planilha ligada (só visualização): mostra no próprio aparelho o que entrou direto. */
    if (!URL_) m["local-aprovadas"] = {entradas: minhas().filter(function(e){ return e.status === "aprovada"; })};
  }
  if (col === "votos" && !remoto[uid]){ var v = lerLS("voto", null); if (v) m[uid] = v; }
  return Object.keys(m).map(function(id){ return {id:id, data:function(){ return m[id]; }}; });
}
function avisa(col){ (ouvintes[col]||[]).forEach(function(cb){ try { cb({metadata:{fromCache:!carregado[col] && !!URL_}, docs:docsDe(col)}); } catch(e){} }); }
async function busca(col){
  if (!URL_) return;
  try {
    var r = await fetch(URL_+"?col="+encodeURIComponent(col)+"&uid="+encodeURIComponent(uid), {redirect:"follow"});
    var j = await r.json(); if (!j || !j.ok) return;
    var m = {}; (j.docs||[]).forEach(function(d){ m[d.id] = d.data; });
    cache[col] = m;
    if (col === "inscricoes" && Array.isArray(j.minhas)) gravaLS("minhas", j.minhas);
    carregado[col] = true; avisa(col);
  } catch(e){}
}
async function post(corpo){
  var r = await fetch(URL_, {method:"POST", redirect:"follow", headers:{"Content-Type":"text/plain;charset=utf-8"}, body: JSON.stringify(corpo)});
  var j = await r.json(); if (!j || !j.ok) throw erro((j && j.erro) || "falha_ao_salvar");
  return j;
}
var db = {
  collection: function(col){ return { onSnapshot: function(cb){
    (ouvintes[col] = ouvintes[col]||[]).push(cb);
    cb({metadata:{fromCache:!!URL_}, docs:docsDe(col)});
    busca(col);
    if (URL_) setInterval(function(){ if (!document.hidden) busca(col); }, 20000);
    return function(){}; } }; },
  doc: function(path){ var p = path.split("/"), col = p[0], id = p[1];
    return {
      set: async function(data){
        if (col !== "votos" || id !== uid) throw erro("invalid_argument");
        gravaLS("voto", data);
        if (URL_) await post({col:"votos", id:uid, data:data});
        (cache.votos = cache.votos||{})[uid] = data; avisa("votos");
      },
      get: async function(){ var d = (cache[col]||{})[id]; return {exists: !!d, data: function(){ return d; }}; } }; },
  /* Nova inscrição. Comunidade entra como "pendente" até a organização aprovar; pessoa entra direto. */
  inscrever: async function(entrada, contato){
    var origem = location.pathname.replace(/^\/+|\/+$/g, "") || "inicio";
    var res = URL_ ? await post({acao:"inscrever", uid:uid, entrada:entrada, contato:contato||null, origem:origem})
                   : {id:"local"+Date.now(), status: entrada.tipo === "comunidade" ? "pendente" : "aprovada"};
    var nova = Object.assign({}, entrada, {id:res.id, status:res.status});
    gravaLS("minhas", minhas().concat([nova]));
    avisa("inscricoes"); busca("inscricoes");
    return nova;
  }
};
var user = { id: async function(){ return uid; }, can: async function(){ return true; } };
window.claude = { use: async function(n){ return n==="db" ? db : n==="user" ? user : null; } };
})();
