# Levante dos Bichos: pacote para o Vercel

Páginas
- `/` site principal (index.html)
- `/parceiros` Chamada de Espécies (parceiros/index.html)
- `/convocacao` mesma Chamada de Espécies, endereço para divulgar às comunidades (rewrite em vercel.json)
- Para criar mais páginas: crie `pasta/index.html`. Ela vira `/pasta` automaticamente.

## 1. Publicar no Vercel
Na pasta deste pacote, no terminal:
    npm i -g vercel
    vercel login
    vercel --prod
Na pergunta do nome do projeto use `levante-dos-bichos`. O endereço será levante-dos-bichos.vercel.app (se estiver livre). Domínio próprio: Vercel > Projeto > Settings > Domains.

## 2. Ligar as inscrições à planilha
1. Crie uma planilha no Google Sheets.
2. Extensões > Apps Script, cole o conteúdo de `apps-script.gs`.
3. Implantar > Nova implantação > Aplicativo da Web. Executar como: Eu. Quem tem acesso: Qualquer pessoa.
4. Copie a URL que termina em `/exec` e cole em `config.js`, em `window.LEVANTE_PLANILHA = "..."`.
5. Rode `vercel --prod` de novo.
A planilha ganha as abas `inscricoes`, `contatos` e `votos`. A aba `contatos` (e-mail e telefone) nunca aparece no site.
Enquanto `config.js` estiver vazio, cada visitante só vê as próprias inscrições, guardadas no navegador dele.
