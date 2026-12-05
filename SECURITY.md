# Segurança — Lendas do Brasil Idle

Regra de ouro: **o navegador nunca decide nada.** Ele só pede e mostra. Toda regra de jogo, sorteio, saldo
e permissão é calculada e conferida no servidor (Cloudflare Worker), e o estado vive só no banco (Cloudflare D1).

## Confidencialidade (ninguém vê o que não deve)

| Proteção | Como |
|---|---|
| Senhas | PBKDF2-SHA256, 100 mil iterações, sal aleatório por conta; nunca guardadas em texto. Senhas comuns, repetidas ou com o nome do jogador são recusadas. |
| Sessões | Token aleatório de 256 bits; o banco guarda só o hash. Cookie `__Host-sid` com `HttpOnly`, `Secure`, `SameSite=Strict`. Máximo de 10 aparelhos por conta; “Sair de todos os aparelhos”. |
| ADM | Verificação em 2 etapas (TOTP, app autenticador) obrigatória para o painel e o modo livre; vale 12 h por sessão; código não pode ser reaproveitado; 6 tentativas a cada 15 min. |
| Painel ADM | O código da tela não vai para os jogadores: o servidor só entrega `/api/admin/ui.js` para ADM com 2 etapas em dia. |
| IP | Nunca guardado: o limite de tentativas usa um apelido (hash). |
| Transporte | Só HTTPS (HSTS de 2 anos). |
| Segredos | O único segredo (token da Cloudflare) fica nos segredos do GitHub, com permissão mínima. Os IDs da conta e do banco não são segredos. |

## Integridade (ninguém altera o que não deve)

| Proteção | Como |
|---|---|
| Servidor autoritativo | Dano, drops, gacha, refino, XP, idle e saldo calculados no servidor com aleatoriedade criptográfica. |
| Corrida/duplicação | Toda alteração de jogador usa trava otimista (`version`) em lote atômico: dois pedidos simultâneos não duplicam itens nem gastam duas vezes. Cadastro também é atômico. |
| Validação | Todo dado recebido é conferido (tipo, faixa, posse do item/herói). Corpo máximo de 4 KB; só JSON. |
| CSRF | Cookie `SameSite=Strict` + bloqueio de `Sec-Fetch-Site` de outro site + conferência de `Origin` + JSON obrigatório. |
| XSS / injeção | Tela monta tudo com `textContent`; CSP `script-src 'self'` sem inline; SQL sempre com parâmetros (`?`). |
| Clickjacking | `frame-ancestors 'none'` e `X-Frame-Options: DENY`. |
| Auditoria | `summon_log` (invocações), `refine_log` (refinos), `admin_log` (toda ação de ADM). |
| Código e publicação | Só o dono (e o Claude autorizado) altera o repositório. Ações do GitHub fixadas por hash; fluxo com permissão só de leitura; testes de segurança precisam passar antes de publicar. |

## Disponibilidade (o jogo continua no ar)

| Proteção | Como |
|---|---|
| Ataques de volume | Proteção DDoS da Cloudflare + limitador de 120 pedidos/min por IP (memória da rede, sem gastar banco). |
| Força bruta | Login: bloqueio por erros (por IP, por conta+IP e por conta) sem travar o dono em outro aparelho. Cadastro: 5 por hora por IP. |
| Custo de CPU | Lutas limitadas (intervalo de 2,5 s, máximo 10 por pedido, ~0,3 ms cada). |
| Banco | Faxina diária agendada (sessões vencidas, contadores velhos). Mochila limitada a 200 itens. |
| Backup | D1 Time Travel: dá para voltar o banco a qualquer minuto dos últimos 7 dias (Cloudflare → D1 → lendas → Time Travel). |

## Procedimentos

**Perdi o celular do app autenticador (ADM):** no painel da Cloudflare → D1 → `lendas` → Console, rode
`UPDATE users SET totp_secret = NULL, totp_pending = NULL, totp_last = 0 WHERE username = 'cirok4';`
e configure de novo no Painel ADM.

**Desconfio que alguém entrou na minha conta:** use “Sair de todos os aparelhos” e troque a senha.

**O token da Cloudflare vazou:** Cloudflare → Meu perfil → API Tokens → apague o token; crie outro igual e
atualize o segredo `CLOUDFLARE_API_TOKEN` no GitHub.

**Algo deu errado no banco:** Cloudflare → D1 → `lendas` → Time Travel → restaurar para um momento anterior.

## Riscos que continuam existindo (honestamente)

Nenhum sistema é 100% invulnerável. Os principais pontos que ficam:
- Se a sua conta da Cloudflare ou do GitHub for invadida, o jogo também é. **Ative a verificação em 2 etapas nas duas.**
- Senha de jogador fraca (mas fora da lista de comuns) ainda pode ser adivinhada aos poucos; o bloqueio por erros reduz muito isso.
- Um ataque de volume gigante pode passar das cotas do plano gratuito e deixar o jogo lento até o dia seguinte.
- Se o banco vazar, as senhas estão protegidas por PBKDF2, mas senhas fracas podem ser quebradas offline com tempo.

## Testes

`npm test` roda os testes de jogo e de segurança (`test/security.test.js`): cookie, senha fraca, hash,
corrida no cadastro, força bruta, CSRF, cabeçalhos, sair de todos os aparelhos, 2 etapas (incluindo o
vetor oficial da RFC 6238) e entrega do painel só para ADM.

## Pausa temporária das 2 etapas (04/12/2026)
A pedido do dono (sem o celular), a conta **cirok4** entrou no Painel ADM sem o código de 04/12 a 05/12/2026; **encerrada em 05/12** a pedido dele (`MFA_PAUSED_UNTIL = 0`).
A pausa vale só para essa conta, acaba sozinha no prazo (`MFA_PAUSED_UNTIL` em `src/auth.js`) e é coberta por teste.
Para encerrar antes: pôr `0` em `MFA_PAUSED_UNTIL` e publicar.
