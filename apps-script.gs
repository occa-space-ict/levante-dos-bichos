/**
 * Levante dos Bichos: planilha como banco de dados.
 * 1) Crie uma planilha no Google Sheets. 2) Extensões > Apps Script > cole este código.
 * 3) Implantar > Nova implantação > Aplicativo da Web: executar como "Eu", acesso "Qualquer pessoa".
 * 4) Copie a URL (termina em /exec) e cole em config.js, em window.LEVANTE_PLANILHA.
 * Abas criadas sozinhas: inscricoes, contatos, votos. Cada linha: id | atualizado | json.
 * "contatos" (e-mail e telefone dos responsáveis) nunca é devolvido pelo GET: só você vê, na planilha.
 */
var PUBLICAS = ["inscricoes", "votos"];
var TODAS = ["inscricoes", "contatos", "votos"];
function aba_(nome){
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(nome);
  if (!sh){ sh = ss.insertSheet(nome); sh.appendRow(["id", "atualizado", "json"]); sh.setFrozenRows(1); }
  return sh;
}
function resp_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet(e){
  var col = e && e.parameter && e.parameter.col;
  if (PUBLICAS.indexOf(col) < 0) return resp_({ok:false, erro:"coleção não permitida", docs:[]});
  var v = aba_(col).getDataRange().getValues(), docs = [];
  for (var i = 1; i < v.length; i++){ try { docs.push({id:String(v[i][0]), data:JSON.parse(v[i][2])}); } catch(err){} }
  return resp_({ok:true, docs:docs});
}
function doPost(e){
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var b = JSON.parse(e.postData.contents), col = b.col, id = String(b.id||"");
    if (TODAS.indexOf(col) < 0 || !/^[A-Za-z0-9_-]{3,60}$/.test(id)) return resp_({ok:false, erro:"pedido inválido"});
    var json = JSON.stringify(b.data); if (json.length > 40000) return resp_({ok:false, erro:"dados grandes demais"});
    var sh = aba_(col), ids = sh.getRange(1, 1, Math.max(1, sh.getLastRow()), 1).getValues(), linha = -1;
    for (var i = 1; i < ids.length; i++){ if (String(ids[i][0]) === id){ linha = i + 1; break; } }
    var cel = [id, new Date(), json];
    if (linha > 0) sh.getRange(linha, 1, 1, 3).setValues([cel]); else sh.appendRow(cel);
    return resp_({ok:true});
  } catch(err){ return resp_({ok:false, erro:String(err)}); } finally { lock.releaseLock(); }
}
