# RetomaDia

Uma agenda local para quem envia orçamentos e precisa lembrar quando falar de novo com cada cliente. Você pode usar o aplicativo offline ou integrar a lógica de triagem a um ERP.

O [levantamento do Sebrae sobre comunicação no setor de serviços](https://agenciasebrae.com.br/cultura-empreendedora/whatsapp-e-o-principal-meio-de-comunicacao-para-80-dos-negocios-de-servico/) ajuda a contextualizar esse uso. O RetomaDia prepara o texto para você revisar e copiar. O envio é sempre manual.

## Abrir sem instalar

Abra [RetomaDia.html](docs/RetomaDia.html) no GitHub e clique em **Download raw file** para salvar o arquivo. Abra a cópia no navegador, mesmo sem conexão. No celular, use o navegador em vez do visualizador de arquivos.

![Agenda com retornos atrasados, de hoje, próximos e encerrados](docs/exemplo.png)

## Gerar a partir do código

Use Node.js 22.14 ou superior e npm na raiz do projeto.

```sh
npm ci
npm test
npm run build
```

Abra **dist/index.html**. Esse arquivo contém toda a interface e funciona sem servidor.

1. Experimente **Ver demonstração**. Os exemplos são fictícios e descartados ao sair da demonstração.
2. Na sua agenda, selecione **Novo retorno**. Digite um apelido, o serviço, a próxima data e, se quiser, um valor como `250,50`.
3. Use os filtros para priorizar os atrasados e os de hoje. Em **Mensagem**, ajuste e copie o texto. Se a cópia automática falhar, copie a seleção manualmente.
4. Em **Editar**, reagende ou exclua o retorno. Troque **Em aberto** por **Ganho** ou **Perdido** para encerrá-lo. Volte a **Em aberto** para reabrir.

### Dados e limites

A agenda usa o armazenamento local do navegador, sem conta ou sincronização. O acesso aos dados de arquivos locais varia entre navegadores. Mover o HTML, abrir outra cópia ou limpar os dados do navegador pode tornar sua agenda inacessível. Se a gravação falhar, um aviso informa que as mudanças estão apenas na aba atual.

Quando duas abas compartilham a agenda, o navegador coordena as gravações. Se outra aba salvar primeiro, a versão gravada é preservada. A aba desatualizada mantém suas alterações em memória e avisa para exportar um backup antes de sair. Se o navegador não oferecer a coordenação, as alterações ficam só na aba atual.

Use **Backup → Exportar JSON** regularmente. O arquivo contém dados em texto simples. Guarde-o em local seguro. Para restaurar, selecione o JSON de até 2 MiB na mesma janela e escolha **Importar backup**. O aplicativo valida o formato e pede confirmação antes de substituir toda a agenda.

O limite é de 1.000 retornos, incluindo encerrados. Use apelidos de até 60 caracteres e serviços de até 100. Valores vão de R$ 0,00 a R$ 9.999.999,99. Digite sem separador de milhar. As datas usam o calendário local do aparelho. Não há notificações automáticas.

## Integrar ao ERP

O núcleo [src/agenda.mjs](src/agenda.mjs) é um módulo ESM independente da interface e do armazenamento. Ele não requer compilação nem dependências. Gere o pacote com `npm pack` na raiz do RetomaDia. Copie o arquivo gerado para o projeto consumidor e instale ali com `npm install ./retomadia-0.1.0.tgz`. O pacote é local, sem publicação no npm.

Um ERP pode manter seus próprios identificadores e passar apenas a data do retorno e a situação, além dos campos que quiser preservar.

```js
import { triage, message } from 'retomadia'

const quotes = [
  { ref: 'OS-14', date: '2028-03-05', status: 'aberto' },
  { ref: 'OS-11', date: '2028-02-28', status: 'aberto' },
  { ref: 'OS-09', date: '2028-02-10', status: 'ganho' }
]
const agenda = triage(quotes, '2028-02-29')
console.log(agenda.map(row => [row.ref, row.category]))
// [['OS-11', 'atrasado'], ['OS-14', 'proximo'], ['OS-09', 'encerrado']]

const text = message({ client: 'Ateliê Ipê', service: 'pintura' })
// Olá, Ateliê Ipê! Tudo bem? Queria saber se você conseguiu avaliar o orçamento de pintura. Se tiver alguma dúvida, estou à disposição!
```

- `triage(records, today)` aceita até 1.000 registros com `date` no formato local `AAAA-MM-DD` e `status` igual a `aberto`, `ganho` ou `perdido`. Anos permitidos vão de 1000 a 9999. Sem `today`, usa a data local do ambiente de execução. Em um servidor, passe a data do calendário da empresa explicitamente.
- A função devolve novas cópias rasas com o campo `category` calculado. A ordem é `atrasado`, `hoje`, `proximo` e `encerrado`. Dentro de cada grupo, vale a data crescente e, em caso de empate, a ordem de entrada. Ganhos e perdidos ficam sempre em `encerrado`.
- `message({client, service})` devolve uma string. Ambos os campos devem ser preenchidos, sem espaços nas pontas ou caracteres de controle e dentro dos limites de tamanho da agenda.
- Entradas inválidas nessas funções lançam `Error`. Os [testes](tests/agenda.test.mjs) cobrem a API, mudanças de situação, datas, valores e backups.

Para atualizar a cópia de distribuição após editar o código, execute `npm run build -- --portable`.

Para rodar os testes de salvamento no Chromium, gere `dist/index.html`, instale o navegador com `npx playwright install chromium` e execute `npm run test:browser`. Os testes abrem o HTML local em abas do mesmo perfil temporário.

## Licença

[MIT](LICENSE)
