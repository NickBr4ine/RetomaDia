# Como contribuir

Abra um PR com uma mudança por vez. Descreva o problema, confira a [especificação](SPEC.md) e inclua um teste de regressão ao corrigir um defeito. Atualize o README ao alterar o contrato. Use dados fictícios e siga a [política de segurança](SECURITY.md).

Com Node.js 22.14 ou superior, execute na raiz. Se a interface mudar, regenere a distribuição com `npm run build -- --portable` antes de comparar.


```sh
npm ci --ignore-scripts
npm audit --audit-level=high
npm test
npm run build
cmp dist/index.html docs/RetomaDia.html
```

Use dados fictícios para exportar e restaurar um backup. Confira o isolamento da demonstração e o aviso quando o navegador impede gravar.
