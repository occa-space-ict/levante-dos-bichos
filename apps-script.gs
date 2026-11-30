/**
 * Levante dos Bichos: planilha como banco de dados, com aprovação de espécies.
 *
 * COMO LIGAR (uma vez só)
 * 1) Crie uma planilha no Google Sheets com a conta da OCCA.
 * 2) Extensões > Apps Script. Apague o que houver e cole este código. Salve.
 * 3) No menu de funções, escolha "configurar" e clique em Executar. Autorize (é a sua própria conta).
 *    Isso cria as abas, a lista de status e as cores.
 * 4) Implantar > Nova implantação > tipo "Aplicativo da Web".
 *    Executar como: Eu. Quem pode acessar: Qualquer pessoa. Implantar.
 * 5) Copie a URL que termina em /exec e cole em config.js (window.LEVANTE_PLANILHA).
 *
 * COMO APROVAR
 * - Aba "especies": cada comunidade inscrita chega como "pendente" e você recebe um e-mail.
 * - Troque a coluna "status" para "aprovada" e em até 1 minuto ela aparece no Bichário.
 * - "recusada" tira do ar. Para corrigir algo (nome, bicho, descrição), edite a célula direto.
 * - Aba "pessoas": pessoas avulsas entram direto como "aprovada". Para tirar alguém, troque para "removida".
 * - responsavel, contato e uid nunca saem da planilha: o site não recebe essas colunas.
 *
 * ATUALIZAR O CÓDIGO DEPOIS: Implantar > Gerenciar implantações > editar (lápis) > Versão: Nova versão.
 * Assim a URL /exec continua a mesma.
 */

var CONFIG = {
  // Vazio = o e-mail da conta que implantou o script (a conta da OCCA).
  EMAIL_AVISO: "",
  MAX_COMUNIDADES_POR_PESSOA: 3,
  MAX_PESSOAS_POR_PESSOA: 10,
  CACHE_SEGUNDOS: 30
};

var COLS = {
  especies: ["id", "recebido_em", "status", "observacao", "nome", "bicho", "cor", "tamanho", "descricao",
             "historia", "link", "angustia", "responsavel", "contato", "venda", "venda_txt", "tracos", "origem", "uid"],
  pessoas:  ["id", "recebido_em", "status", "nome", "comunidade", "bicho", "angustia", "uid"],
  votos:    ["uid", "atualizado", "json"]
};
var STATUS_ESPECIE = ["pendente", "aprovada", "recusada"];
var STATUS_PESSOA = ["aprovada", "removida"];

/* ---------- configuração das abas ---------- */
function configurar(){
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(COLS).forEach(function(nome){ aba_(nome); });
  formataStatus_(ss.getSheetByName("especies"), STATUS_ESPECIE,
    {pendente:"#fff4c2", aprovada:"#d4f5e4", recusada:"#fbd5d5"});
  formataStatus_(ss.getSheetByName("pessoas"), STATUS_PESSOA, {aprovada:"#d4f5e4", removida:"#fbd5d5"});
  var padrao = ss.getSheetByName("Página1") || ss.getSheetByName("Sheet1");
  if (padrao && padrao.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(padrao);
  ss.setActiveSheet(ss.getSheetByName("especies"));
}
function aba_(nome){
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(nome);
  if (!sh){
    sh = ss.insertSheet(nome);
    sh.getRange(1, 1, 1, COLS[nome].length).setValues([COLS[nome]]).setFontWeight("bold");
    sh.setFrozenRows(1);
    var iUid = COLS[nome].indexOf("uid");
    if (iUid >= 0 && nome !== "votos") sh.hideColumns(iUid + 1);
    var iTr = COLS[nome].indexOf("tracos");
    if (iTr >= 0) sh.hideColumns(iTr + 1);
  }
  return sh;
}
function formataStatus_(sh, opcoes, cores){
  var col = COLS[sh.getName()].indexOf("status") + 1;
  var faixa = sh.getRange(2, col, sh.getMaxRows() - 1, 1);
  faixa.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(opcoes, true).setAllowInvalid(false).build());
  var regras = Object.keys(cores).map(function(s){
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(s).setBackground(cores[s]).setRanges([faixa]).build();
  });
  sh.setConditionalFormatRules(regras);
}

/* ---------- utilidades ---------- */
function resp_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function limpa_(s, max){ return String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max); }
// Grava sempre como texto: impede fórmulas (=IMPORTXML etc.) e que "11-50" vire data.
function celula_(s){ s = String(s == null ? "" : s); return s === "" ? "" : "'" + s; }
function chave_(s){ return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, ""); }
function uidOk_(u){ return typeof u === "string" && /^[A-Za-z0-9_-]{6,60}$/.test(u); }
function novoId_(){ return "id" + Utilities.getUuid().replace(/-/g, "").slice(0, 10); }
function linhas_(nome){
  var sh = aba_(nome), v = sh.getDataRange().getValues(), cab = v[0], out = [];
  for (var i = 1; i < v.length; i++){
    var o = {}; for (var j = 0; j < cab.length; j++) o[cab[j]] = v[i][j];
    if (o[cab[0]] !== "") { o._linha = i + 1; out.push(o); }
  }
  return out;
}
function ms_(d){ return d instanceof Date ? d.getTime() : (Number(d) || 0); }
function tracos_(s){ try { var t = JSON.parse(s); return (t && typeof t === "object") ? t : {}; } catch(e){ return {}; } }
function limpaCache_(){ CacheService.getScriptCache().removeAll(["pub:inscricoes"]); }

/* ---------- leitura ---------- */
function publicas_(){
  var cache = CacheService.getScriptCache(), c = cache.get("pub:inscricoes");
  if (c) return JSON.parse(c);
  var docs = [], aprovadas = {};
  linhas_("especies").forEach(function(r){
    if (String(r.status).toLowerCase() !== "aprovada") return;
    aprovadas[chave_(r.nome)] = true;
    docs.push({id: "c" + r.id, data: {entradas: [publicaEspecie_(r)]}});
  });
  linhas_("pessoas").forEach(function(r){
    if (String(r.status).toLowerCase() !== "aprovada" || !aprovadas[chave_(r.comunidade)]) return;
    docs.push({id: "p" + r.id, data: {entradas: [publicaPessoa_(r)]}});
  });
  try { cache.put("pub:inscricoes", JSON.stringify(docs), CONFIG.CACHE_SEGUNDOS); } catch(e){}
  return docs;
}
function publicaEspecie_(r){
  return {tipo: "comunidade", nome: String(r.nome), bicho: String(r.bicho), cor: String(r.cor), tamanho: String(r.tamanho),
          descricao: String(r.descricao), historia: String(r.historia), link: String(r.link), angustia: String(r.angustia),
          venda: String(r.venda), vendaTxt: String(r.venda_txt), tracos: tracos_(r.tracos), em: ms_(r.recebido_em)};
}
function publicaPessoa_(r){
  return {tipo: "pessoa", nome: String(r.nome), comunidade: String(r.comunidade), bicho: String(r.bicho),
          angustia: String(r.angustia), em: ms_(r.recebido_em)};
}
function minhas_(uid){
  if (!uidOk_(uid)) return [];
  var out = [];
  linhas_("especies").forEach(function(r){
    if (r.uid === uid){ var e = publicaEspecie_(r); e.status = String(r.status).toLowerCase() || "pendente"; e.id = r.id; out.push(e); }
  });
  linhas_("pessoas").forEach(function(r){
    if (r.uid === uid){ var e = publicaPessoa_(r); e.status = String(r.status).toLowerCase() || "aprovada"; e.id = r.id; out.push(e); }
  });
  return out.sort(function(a, b){ return a.em - b.em; });
}
function votos_(uid){
  var docs = [], i = 0;
  linhas_("votos").forEach(function(r){
    var data; try { data = JSON.parse(r.json); } catch(e){ return; }
    docs.push({id: (uidOk_(uid) && r.uid === uid) ? uid : "v" + (i++), data: data});
  });
  return docs;
}
function doGet(e){
  var p = (e && e.parameter) || {};
  if (p.col === "inscricoes") return resp_({ok: true, docs: publicas_(), minhas: minhas_(p.uid)});
  if (p.col === "votos") return resp_({ok: true, docs: votos_(p.uid)});
  return resp_({ok: false, erro: "coleção não permitida", docs: []});
}

/* ---------- escrita ---------- */
function doPost(e){
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var b = JSON.parse(e.postData.contents);
    if (b.acao === "inscrever") return resp_(inscrever_(b));
    if (b.col === "votos") return resp_(votar_(b));
    return resp_({ok: false, erro: "pedido inválido"});
  } catch(err){ return resp_({ok: false, erro: String(err)}); }
  finally { lock.releaseLock(); }
}
function inscrever_(b){
  var uid = b.uid, en = b.entrada || {};
  if (!uidOk_(uid)) return {ok: false, erro: "pedido inválido"};
  var agora = new Date(), id = novoId_();
  if (en.tipo === "comunidade"){
    var nome = limpa_(en.nome, 60), bicho = limpa_(en.bicho, 30), descricao = limpa_(en.descricao, 400);
    if (!nome || !bicho || descricao.length < 20) return {ok: false, erro: "dados incompletos"};
    var especies = linhas_("especies"), k = chave_(nome);
    if (especies.some(function(r){ return chave_(r.nome) === k && String(r.status).toLowerCase() !== "recusada"; }))
      return {ok: false, erro: "nome_em_uso"};
    if (especies.filter(function(r){ return r.uid === uid; }).length >= CONFIG.MAX_COMUNIDADES_POR_PESSOA)
      return {ok: false, erro: "limite"};
    var tr = {}; ["r", "s", "e", "a"].forEach(function(x){
      var v = Number(en.tracos && en.tracos[x]); tr[x] = isFinite(v) ? Math.max(-2, Math.min(2, Math.round(v))) : 0; });
    var c = b.contato || {};
    var linha = {
      id: id, recebido_em: agora, status: "pendente", observacao: "", nome: nome, bicho: bicho,
      cor: /^#[0-9a-f]{6}$/i.test(en.cor || "") ? en.cor : "#fbf6ee", tamanho: limpa_(en.tamanho, 20),
      descricao: descricao, historia: limpa_(en.historia, 240), link: limpa_(en.link, 80), angustia: limpa_(en.angustia, 140),
      responsavel: limpa_(c.responsavel, 60), contato: limpa_(c.contato, 100), venda: limpa_(en.venda, 20),
      venda_txt: limpa_(en.vendaTxt, 140), tracos: JSON.stringify(tr), origem: limpa_(b.origem, 20), uid: uid
    };
    aba_("especies").appendRow(COLS.especies.map(function(col){ return col === "recebido_em" ? agora : col === "status" ? linha.status : celula_(linha[col]); }));
    avisa_(linha);
    return {ok: true, id: id, status: "pendente"};
  }
  if (en.tipo === "pessoa"){
    var nomeP = limpa_(en.nome, 60), com = limpa_(en.comunidade, 60);
    if (!nomeP || !com) return {ok: false, erro: "dados incompletos"};
    var esp = linhas_("especies").filter(function(r){
      return chave_(r.nome) === chave_(com) && String(r.status).toLowerCase() === "aprovada"; })[0];
    if (!esp) return {ok: false, erro: "especie_inexistente"};
    if (linhas_("pessoas").filter(function(r){ return r.uid === uid; }).length >= CONFIG.MAX_PESSOAS_POR_PESSOA)
      return {ok: false, erro: "limite"};
    var lp = {id: id, status: "aprovada", nome: nomeP, comunidade: String(esp.nome), bicho: String(esp.bicho),
              angustia: limpa_(en.angustia, 140), uid: uid};
    aba_("pessoas").appendRow(COLS.pessoas.map(function(col){ return col === "recebido_em" ? agora : col === "status" ? lp.status : celula_(lp[col]); }));
    limpaCache_();
    return {ok: true, id: id, status: "aprovada"};
  }
  return {ok: false, erro: "pedido inválido"};
}
function votar_(b){
  var uid = String(b.id || "");
  if (!uidOk_(uid)) return {ok: false, erro: "pedido inválido"};
  var d = b.data || {}, slots = Array.isArray(d.slots) ? d.slots.slice(0, 50).map(function(s){ return limpa_(s, 20); }) : [];
  var json = JSON.stringify({slots: slots, especie: limpa_(d.especie, 60), em: Date.now()});
  var sh = aba_("votos"), alvo = linhas_("votos").filter(function(r){ return r.uid === uid; })[0];
  var cel = [celula_(uid), new Date(), celula_(json)];
  if (alvo) sh.getRange(alvo._linha, 1, 1, 3).setValues([cel]); else sh.appendRow(cel);
  return {ok: true};
}
function avisa_(l){
  try {
    var para = CONFIG.EMAIL_AVISO || Session.getEffectiveUser().getEmail();
    if (!para) return;
    var url = SpreadsheetApp.getActiveSpreadsheet().getUrl();
    var corpo = [
      "Uma comunidade quer fundar uma espécie no Levante dos Bichos.", "",
      "Comunidade: " + l.nome, "Bicho: " + l.bicho, "Tamanho: " + l.tamanho, "",
      "Quem são: " + l.descricao,
      l.historia ? "História: " + l.historia : "", l.link ? "Link: " + l.link : "", "",
      "Responsável: " + (l.responsavel || "(não informado)"), "Contato: " + (l.contato || "(não informado)"), "",
      "Para aprovar, abra a planilha, aba \"especies\", e troque o status para \"aprovada\":", url
    ].filter(function(x, i, a){ return x !== "" || a[i - 1] !== ""; }).join("\n");
    MailApp.sendEmail({to: para, subject: "Nova espécie no Levante: " + l.nome + " (" + l.bicho + ")", body: corpo, name: "Levante dos Bichos"});
  } catch(e){ /* o e-mail é só aviso; a inscrição já foi salva */ }
}
