# Revisão de entrega: status do sistema

**Veredito: Implementado com ressalvas.** A issue #74 entrega uma página interna e API protegidas por `status-sistema.view`, inicialmente concedida ao perfil Admin pela migração. Outros perfis podem receber a permissão na gestão de permissões. O link no rodapé é exibido apenas para perfis autorizados.

A consulta sob demanda verifica o banco, resume a última execução dos jobs e falhas de integração nas últimas 24 horas. Jobs diários ativos sem execução registrada ou cuja última execução começou há mais de 48 horas recebem atenção; este critério não verifica diretamente o agendador. A lista de ocorrências mostra até cinco falhas de integração, sem mensagens ou payloads. Autenticação, e-mail e backups são apresentados como sem informação; a ausência de falhas registradas não comprova disponibilidade.

A página depende da aplicação, do banco e da autenticação para funcionar. O monitoramento externo independente ficou para a [issue #75](https://github.com/pisandelli-language-school/financee/issues/75). Coletas periódicas, histórico de estados e novas fontes confiáveis ficaram para a [issue #76](https://github.com/pisandelli-language-school/financee/issues/76). A migração precisa ser aplicada no ambiente de implantação; não há comprovação de configuração ou execução em produção nesta revisão.
