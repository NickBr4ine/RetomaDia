# Priorizar retornos sem enviar mensagens

A agenda usa a data local e classifica até 1.000 orçamentos. O módulo triage ordena atrasados, retornos de hoje, próximos e encerrados. Empates de data preservam a ordem de entrada.

## Critérios de aceite

Um orçamento aberto de ontem aparece antes de um de hoje. Marcar como ganho leva o item aos encerrados. Importar backup inválido deve preservar os dados anteriores. A demonstração deve permanecer separada da agenda real.

Quando duas abas começarem com a mesma versão da agenda e tentarem gravar alterações, apenas a primeira gravação deve persistir. A outra aba deve avisar e manter suas alterações disponíveis para exportação. Onde o navegador não puder coordenar as gravações, a agenda deve manter as novas alterações em memória com aviso.

[Uso e limites](README.md) · [Segurança](SECURITY.md)
