/* Camada de dados: fala com a planilha (Google Apps Script) usando a mesma interface que as páginas já usavam. */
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
if (!uid){ uid = "u"+Date.now().toString(36)+Math.random().toString(36).slice(2,8); gravaLS("uid", uid); }
var cache = {}, ouvintes = {};
function docsDe(col){
  var m = {}; var seed = SEED[col]||{}; Object.keys(seed).forEach(function(id){ m[id] = seed[id]; });
  var remoto = cache[col]||{}; Object.keys(remoto).forEach(function(id){ m[id] = remoto[id]; });
  var local = lerLS("local:"+col, {}); Object.keys(local).forEach(function(id){ if (!remoto[id]) m[id] = local[id]; });
  return Object.keys(m).map(function(id){ return {id:id, data:function(){ return m[id]; }}; });
}
function avisa(col){ (ouvintes[col]||[]).forEach(function(cb){ try { cb({metadata:{fromCache:false}, docs:docsDe(col)}); } catch(e){} }); }
async function busca(col){
  if (!URL_) return;
  try {
    var r = await fetch(URL_+"?col="+encodeURIComponent(col), {redirect:"follow"});
    var j = await r.json(); var m = {};
    (j.docs||[]).forEach(function(d){ m[d.id] = d.data; });
    cache[col] = m; avisa(col);
  } catch(e){}
}
async function envia(col, id, data){
  var local = lerLS("local:"+col, {}); local[id] = data; gravaLS("local:"+col, local);
  if (!URL_){ avisa(col); return; }
  var r = await fetch(URL_, {method:"POST", redirect:"follow", headers:{"Content-Type":"text/plain;charset=utf-8"}, body: JSON.stringify({col:col, id:id, data:data})});
  var j = await r.json(); if (!j || !j.ok){ var e = new Error((j&&j.erro)||"falha ao salvar"); throw e; }
  (cache[col] = cache[col]||{})[id] = data; avisa(col);
}
var db = {
  collection: function(col){ return { onSnapshot: function(cb, errCb){
    (ouvintes[col] = ouvintes[col]||[]).push(cb);
    cb({metadata:{fromCache:!!URL_}, docs:docsDe(col)});
    busca(col);
    if (URL_) setInterval(function(){ if (!document.hidden) busca(col); }, 20000);
    return function(){}; } }; },
  doc: function(path){ var p = path.split("/"), col = p[0], id = p[1];
    return { set: function(data){ return envia(col, id, data); },
      get: async function(){ var d = (cache[col]||{})[id] || lerLS("local:"+col, {})[id]; return {exists: !!d, data: function(){ return d; }}; } }; }
};
var user = { id: async function(){ return uid; }, can: async function(){ return true; } };
window.claude = { use: async function(n){ return n==="db" ? db : n==="user" ? user : null; } };
})();
