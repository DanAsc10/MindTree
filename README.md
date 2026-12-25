# MindTree 1.1 — Editor Hierárquico

## Atualização 1.1
- Blocos organizados por hierarquia (pai e filho).
- Criar bloco principal, filho e irmão.
- Arrastar um bloco sobre outro para transformá-lo em filho.
- Arrastar para uma área vazia para voltar ao nível principal.
- Recolher e expandir ramificações individualmente.
- Recolher todas / expandir todas.
- Editor de título, descrição, etiqueta e cor.
- Modelos prontos e salvamento local automático.
- Exportação da estrutura em JSON.

## Instalação manual
Substitua os arquivos `index.html`, `style.css` e `app.js` do repositório pelos desta pasta. O `README.md` também pode ser atualizado.

## Publicação
No GitHub: Settings → Pages → Deploy from a branch → `main` → `/ (root)` → Save.

## Observação
A versão 1.1 utiliza uma nova chave de armazenamento local (`mindtree_v11`). Os mapas criados na versão anterior não são convertidos automaticamente. Exporte-os em JSON antes de substituir, caso queira preservar os dados.

## Versão 1.2
- Arraste de um bloco até outro para juntar; o mapa se reorganiza.
- Temas: Padrão, Claro, Floresta e Meia-noite.
- Atalhos: Tab (filho), Enter (irmão), Espaço (recolher), Delete (excluir), F2 (editar), Ctrl+Z (desfazer).
- Exportação em PNG e JSON.
- Os dados continuam na chave `mindtree_v11`.
