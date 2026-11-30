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

## 2. Ligar as inscrições à planilha (com aprovação)
1. Com a conta da OCCA, crie uma planilha no Google Sheets.
2. Extensões > Apps Script. Apague o que houver, cole o conteúdo de `apps-script.gs` e salve.
3. Escolha a função `configurar` e clique em Executar. Autorize. Isso cria as abas `especies`, `pessoas` e `votos`.
4. Implantar > Nova implantação > Aplicativo da Web. Executar como: Eu. Quem pode acessar: Qualquer pessoa.
5. Copie a URL que termina em `/exec` e cole em `config.js`, em `window.LEVANTE_PLANILHA = "..."`. O site atualiza sozinho ao enviar para o `main`.

### Como funciona
- Comunidade inscrita chega na aba `especies` como **pendente** e a conta da OCCA recebe um e-mail.
- Troque o status para **aprovada** e em até 1 minuto ela aparece no Bichário. **recusada** tira do ar.
- Para corrigir nome, bicho ou descrição, edite a célula direto na planilha.
- Pessoas avulsas entram direto na aba `pessoas` (status **aprovada**). Para tirar alguém: **removida**.
- `responsavel`, `contato` e `uid` nunca saem da planilha.
- Quem se inscreveu vê o status em "Suas inscrições". Mudanças são pedidas à organização.
- Ao mudar o `apps-script.gs`: Implantar > Gerenciar implantações > editar > Nova versão (a URL continua a mesma).

Enquanto `config.js` estiver vazio, as inscrições ficam só no navegador de quem preencheu.
