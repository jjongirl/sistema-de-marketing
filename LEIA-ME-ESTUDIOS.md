# Creative Studio e Conversor de arquivos dentro do sistema

Duas abas novas no menu, em **Estúdios de Criação**. Esta pasta já é o sistema completo, com tudo no lugar.

## Como subir

São mais de 200 arquivos novos, então use o **GitHub Desktop** (o site do GitHub só aceita 100 por vez):

1. Abra a pasta do repositório no computador (no GitHub Desktop: *Repository > Show in Explorer*).
2. Copie **todo o conteúdo** desta pasta por cima e confirme a substituição.
3. Confira a lista de mudanças. Só devem aparecer como alterados `index.html`, `sw.js` e `vercel.json`. Se aparecer outro arquivo alterado, a versão do repositório é mais nova que a do ZIP: não envie esse arquivo.
4. **Commit** e **Push**. A Vercel publica sozinha.

## Importante: não abra pelo arquivo

Clicar duas vezes no `index.html` abre o sistema, mas o navegador bloqueia o Creative Studio e o Conversor.
Os dois só funcionam pelo endereço publicado (https://...).

Para testar sem mexer no site da equipe: no GitHub Desktop, crie um *branch* (**Branch > New branch**), faça o commit nele e publique.
A Vercel costuma gerar um endereço de teste só para esse branch. Se estiver tudo certo, junte com o principal (*merge*).

## Ligar a busca do Magnific (opcional)

1. Na Vercel: projeto > **Settings > Environment Variables**.
2. Nome: `MAGNIFIC_API_KEY`. Valor: a chave. Marque como *Sensitive* e salve.
3. **Deployments > Redeploy**.

Nunca escreva a chave em um arquivo. Não precisa mais de `CODIGO_EQUIPE`: quem está logado no sistema já tem acesso.
Sem a chave, o resto do Creative Studio funciona normalmente.

## O que mudou

| Arquivo | |
|---|---|
| `index.html` | **alterado**: dois itens no menu, duas abas e os arquivos `estudios` |
| `sw.js` | **alterado**: não guarda o conversor no modo offline, porque é pesado |
| `vercel.json` | **alterado**: configuração da função do Magnific. O e-mail diário continua igual |
| `estudios.js` / `.css` | novo: abre as duas ferramentas nas abas |
| `ponte-tema.js` | novo: leva cores, letras e cantos do painel Aparência para elas |
| `studio/` | novo: Creative Studio |
| `conversor/` | novo: conversor, com as licenças dos programas usados |
| `api/magnific.py` | novo: busca do Magnific, confere o login antes de usar a chave |

Nada muda no Firebase nem nas regras do Firestore.

## Bom saber

- Os projetos do Creative Studio ficam **no navegador de cada pessoa**, não no Firebase. Faça backup em Configurações.
- Projetos criados na versão antiga (página do Claude) não vêm sozinhos: exporte lá e use **Importar** aqui.
- O conversor não envia arquivos para servidor nenhum.
