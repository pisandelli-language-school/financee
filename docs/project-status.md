# Estado do escopo do Financee

Atualizado em 1º/12/2026 a partir do código, das revisões de encerramento e das
issues do repositório. A presença de implementação não comprova implantação ou
configuração em produção; esta atualização não executou testes nem QA manual.

## Entregue

As revisões registram os oito domínios centrais como implementados; Lançamentos,
Contratos, Relatórios, Notificações, Jobs e Integrações foram encerrados com
ressalvas ou decisões de escopo aceitas.

- **Cadastros:** contatos, categorias, contas e carteiras, centros de custo,
  tags, formas de pagamento e dias não úteis.
- **Acesso e auditoria:** autenticação via Google Workspace/Supabase, papéis e
  permissões, gestão de usuários e consulta de eventos. Há controle das visões
  do dashboard por papel, boas-vindas para usuários sem perfil e perfis de
  teste somente para leitura.
- **Lançamentos:** entradas, saídas, transferências, recorrências, parcelas,
  pagamento, cancelamento e regras de vencimento.
- **Contratos:** gestão, renovações encadeadas, histórico e geração manual de
  lançamentos com prévia. A visualização da cadeia recebeu detalhes financeiros
  após sua revisão inicial.
- **Relatórios e dashboards:** fluxo de caixa, DRE, inadimplência e contratos;
  visões financeira e operacional, filtros, gráficos, DRE anual, exportação
  CSV/XLSX/PDF e impressão.
- **Notificações e automações:** central persistente, regras pré-configuradas,
  alertas e suporte a e-mail interno.
- **Jobs:** execução automática e manual, histórico, proteção dos endpoints e
  tarefas como extensão de recorrências e retenção de notificações e logs.
- **Integrações:** administração de clientes e credenciais, API autenticada
  somente leitura para contatos e contratos, escopos e logs; base para futuros
  adapters e webhooks.

## Pendências e ressalvas atuais

- **Operação:** confirmar e configurar o agendamento externo de jobs, as
  credenciais e os serviços necessários durante o deploy. O repositório não
  comprova a configuração nem a execução efetiva em produção.
- **Segurança e acesso:** a [issue #66](https://github.com/pisandelli-language-school/financee/issues/66)
  foi validada pela pessoa responsável e continua aberta no GitHub.
- **Integrações:** o endpoint para `financial_status.read` foi registrado como
  melhoria posterior na [issue #72](https://github.com/pisandelli-language-school/financee/issues/72).
  OAuth completo e o consumo efetivo pelo Classtime também são evoluções futuras.
  A base de adapters não significa que os providers futuros estejam integrados.
- **Notificações:** a atualização é incremental; não há canal dedicado de push
  em tempo real conforme a revisão do módulo.
- **Dashboards:** a avaliação da rosca de inadimplência foi registrada como
  melhoria posterior na [issue #71](https://github.com/pisandelli-language-school/financee/issues/71).
  Os cartões de contas mostram saldo inicial, não saldo atual calculado a
  partir das movimentações.
- **Continuidade operacional:** segundo o responsável, a hospedagem realiza
  backups recorrentes do MySQL, considerados suficientes por enquanto. A
  documentação da retenção e a validação da restauração foram registradas como
  melhoria posterior. Gestão de anexos e documentos ainda requer especificação
  própria.
- **Qualidade:** manter a cobertura e realizar regressão dos fluxos relevantes
  após mudanças. Os resultados numéricos das revisões são históricos, não uma
  execução atual da suíte.

## Evoluções fora do MVP

O [backlog de evolução](../../docs/SPECS/02-BACKLOG_EVOLUCAO.md) reúne ideias
que ainda dependem de priorização e definição: cartões e faturas, rateio,
pagamentos parciais, anexos e assinatura, backup e recuperação, integração completa com Classtime,
PIX e boleto/PagBank, régua de cobrança, conciliação bancária/Open Finance,
NFS-e, IA e analytics, workflows e processamento avançados. Não há prazo nem
ordem de entrega definidos nesse registro.

As revisões em `docs/spec-*-closure-review.md` preservam o histórico de cada
fechamento. Em caso de divergência, verificar o código e mudanças posteriores;
o índice de specs também descreve decisões de escopo, não implantação.
