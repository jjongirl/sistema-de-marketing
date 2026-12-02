# Atualização: aba Protocolos

Nova aba **Protocolos** no menu lateral (logo abaixo de Verba), com dois modelos:

- **Aniversário**: lista os aniversariantes por mês (vem da planilha "Aniversário clientes Impresul"). Clique no cliente e o protocolo já sai preenchido com agência, nome, endereço e material.
- **Entrega**: o mesmo recibo do `PROTOCOLO.html` (À, A/c, Endereço, Boletim nº, Data e assinatura).

Os dois saem em A4 deitado, com o protocolo na metade esquerda e o **logo da Impresul sempre**.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | **alterado**: item no menu, página nova, coleção `protClientes` |
| `protocolos.js` / `protocolos.css` | **novo**: a aba inteira |
| `protocolos-dados.js` | **novo**: a planilha (397 clientes) e o logo da Impresul embutido |

Não precisa mexer no `firestore.rules`: a coleção nova já fica liberada para a equipe pela regra que existe.

## Como subir

Igual às outras vezes: no GitHub, **Add file → Upload files**, arraste estes arquivos, confirme a substituição do `index.html` e faça o **Commit**. A Vercel publica sozinha. Se aparecer a versão antiga, use **Ctrl + F5**.

## Primeira vez que abrir a aba

A lista começa vazia. Clique em **Carregar planilha de aniversários**: os 397 clientes vão para o Firebase e aparecem para todo mundo da equipe. Só precisa fazer isso **uma vez**. Se alguém clicar de novo, nada é duplicado.

## Como usar

1. Escolha **Aniversário** ou **Entrega** no topo.
2. Clique nos clientes: cada clique coloca o protocolo na fila da direita. Clicando de novo, ele sai da fila. **Todos na fila** pega a lista inteira do mês.
3. Na fila, dá para mudar qualquer campo daquele protocolo (o Boletim nº, por exemplo). Isso **não altera o cadastro**.
4. Para mudar o cadastro do cliente, use o lápis ✎ na lista. **Novo cliente** cadastra alguém que não está na planilha (o aniversário é opcional, então serve também para clientes só de entrega).
5. **Imprimir** sai uma folha por protocolo. **Baixar PDF** gera um PDF com todos.
6. Depois de imprimir ou baixar, o cliente ganha o selo **✓ gerado** no ano e entra na contagem de "Protocolos gerados".

**Protocolo em branco** abre um protocolo vazio para preencher à mão.

---

# Atualização 2: e-mail de aniversário

No modo **Aniversário**:

- O botão **✉** de cada cliente abre o e-mail de aniversário já com o nome do cliente.
- O botão **E-mail para todos**, no topo da lista, abre a mesma janela com todos os aniversariantes do mês. Há a opção **Marcar todos**, e quem já recebeu o e-mail este ano começa desmarcado. Para quem não tem e-mail, dá para digitar na própria lista, e o endereço fica salvo no cadastro.

## Como enviar

- **Abrir no e-mail**: abre uma mensagem nova no programa de e-mail do computador (o padrão do Windows, como o Thunderbird), já com o destinatário e o assunto. O e-mail é copiado na hora: clique no corpo da mensagem e aperte **Ctrl+V**. Com vários clientes, o botão passa para o próximo a cada clique ("Abrir no e-mail · Ana (2 de 8)").
- **Enviar direto**: envia na hora pelo e-mail do sistema, cada um com o nome do próprio cliente.

Depois do envio, o botão ✉ fica verde até o fim do ano.

## Modelos

O botão **Modelos**, na janela do e-mail, serve para adicionar um modelo novo (um arquivo .html ou o código colado), escolher qual é o padrão e excluir modelos. O modelo original continua disponível, com o texto editável.

Nos modelos novos, escreva **{{nome}}** onde entra o primeiro nome do cliente. Também funcionam {{nome_completo}} e {{agencia}}. Se o arquivo tiver um "Olá, Fulano!", o sistema troca pelo nome sozinho. As imagens precisam estar dentro do arquivo (como no modelo atual) ou ser links da internet. O limite é de 900 KB por modelo.

## Arquivos desta atualização

| Arquivo | O que é |
|---|---|
| `index.html` | **alterado** |
| `protocolos.js` / `protocolos.css` | **alterados** |
| `protocolos-email.js` | **novo** |
| `email/aniversario-assoprando.gif` e `email/logo-impresul-email.png` | **novos**: imagens do modelo original, dentro de uma pasta `email` |
| `api/send-email.js` | **alterado**: o envio direto agora coloca as imagens dentro do e-mail |

## Correção: imagens do e-mail

As imagens do modelo original agora ficam dentro do arquivo `protocolos-email-imagens.js` (novo). Assim o e-mail sempre sai com elas, sem depender da pasta `email` nem de esperar carregar.
Arquivos: `index.html` (alterado), `protocolos-email.js` (alterado), `protocolos-email-imagens.js` (novo) e `api/send-email.js`.
