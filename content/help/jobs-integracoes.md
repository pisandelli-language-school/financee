---
title: Jobs e integrações
description: Acompanhe rotinas agendadas e o acesso de sistemas externos.
---

## Jobs

Em **Configurações → Jobs**, administradores autorizados podem consultar a situação das rotinas, seu modo e histórico. A tela oferece ativação ou desativação e, para rotinas que permitem execução manual, a ação de executar agora. Abra o histórico para investigar status, duração e erros.

Rotinas incluem verificações de contratos, inadimplência e fluxo, extensão de recorrências e retenção de dados. Jobs automáticos dependem da configuração do agendador no ambiente; uma rotina habilitada na tela não garante, sozinha, que o agendador externo esteja ativo. Falhas críticas podem gerar alertas internos e e-mail quando configurado.

## Integrações

Em **Configurações → Integrações**, usuários autorizados podem administrar clientes consumidores, seus escopos e credenciais. A API atual expõe consultas de contatos e contratos em modo somente leitura, sujeitas aos escopos concedidos.

Ao emitir um token, guarde-o em local seguro: o valor é exibido no momento da emissão. Credenciais podem expirar ou ser revogadas; revise o acesso concedido antes de distribuir uma credencial. Na área de logs, filtre e abra os registros de integração para investigar chamadas e falhas.

A existência da API não significa que um sistema externo já esteja conectado. A ativação e a configuração de cada consumidor são uma etapa própria.
