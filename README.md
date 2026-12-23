# CleanUp Pro

## Executar localmente
Como o app usa Service Worker e APIs web seguras, rode por um servidor local (não abra o HTML diretamente como `file://`).

Com Python:
```bash
python3 -m http.server 8080
```
Abra `http://localhost:8080`.

## Publicar
Pode ser publicado no GitHub Pages. Envie todos os arquivos da pasta para a raiz do repositório e habilite Pages para a branch/pasta correta. HTTPS é necessário para instalação e Service Worker fora do localhost.

## Instalar no iPhone
1. Abra a URL publicada no Safari.
2. Toque em Compartilhar.
3. Escolha "Adicionar à Tela de Início".

## Ao publicar uma atualização
Se adicionar ou renomear arquivos, atualize a lista `CORE` e o número da versão em `sw.js`.

## Limitações do iOS
- A seleção de arquivos depende da permissão e da seleção manual do usuário.
- A PWA não tem acesso geral ao armazenamento do iPhone nem aos dados privados de outros apps.
- Não pode apagar automaticamente fotos da biblioteca nem arquivos internos do WhatsApp.
- Nesta versão, os arquivos selecionados são analisados na sessão; nada é enviado a um servidor.
- A remoção definitiva deve ser feita no app de origem (Fotos, Arquivos ou WhatsApp).


## Fontes
DM Sans e Manrope, incluídas em `fonts/` sob a licença SIL Open Font License.
