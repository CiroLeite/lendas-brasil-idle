# Lendas do Brasil Idle

RPG idle de navegador inspirado na cultura brasileira. Capítulo I: **o Sertão**.
Código aberto (AGPL-3.0), sem anúncios, rodando de graça na Cloudflare.

## O que já tem (protótipo 0.1)

- Contas com senha protegida (PBKDF2), sessões seguras, limite de tentativas de login.
- 6 heróis do Sertão, 6 classes, 5 elementos com vantagem (Fogo > Mata > Água > Fogo; Sol ⇄ Lua).
- Campanha de 30 estágios em 3 mapas, com chefes: Cabra Cabriola, Corpo-Seco e Lobisomem.
- Combate automático por turnos com habilidades e barra de Ginga.
- Party farma sozinha, inclusive offline, até 12 horas.
- Invocação justa: chances públicas, 5★ garantido até a 70ª, banner de novato com 5★ garantido até a 30ª, 10× garante um 4★.

**Segurança:** tudo (dano, sorteio, recompensas, saldo) é calculado no servidor. O navegador só mostra.
Não dá para editar o save, nem forjar uma vitória ou um 5★.

## Estrutura

```
src/worker.js        servidor: rotas da API
src/auth.js          senhas, sessões, limite de tentativas
src/game/            regras do jogo (dados, combate, gacha, progresso)
migrations/          banco de dados (SQL)
public/              o que o navegador baixa (telas e arte provisória)
test/                testes automáticos e servidor local de teste
```

## Como publicar (uma vez só, tudo pelo navegador)

1. **Cloudflare** (grátis): crie conta em dash.cloudflare.com.
2. Em *Storage & Databases → D1*, crie um banco chamado `lendas` e copie o **Database ID**.
3. Em *My Profile → API Tokens → Create Token*, use o modelo **Edit Cloudflare Workers**
   e adicione a permissão **D1: Edit**. Copie o token.
4. Copie o **Account ID** (aparece na lateral da página inicial da conta).
5. No GitHub, no repositório: *Settings → Secrets and variables → Actions → New repository secret*.
   Crie três segredos: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `D1_DATABASE_ID`.
6. Pronto: cada atualização na branch `main` testa e publica o jogo sozinha
   em `https://lendas-brasil-idle.<seu-subdominio>.workers.dev`.

## Rodar os testes

Só precisa de Node 22: `npm test`. Para jogar localmente: `node test/dev-server.js` e abra http://localhost:8787.
