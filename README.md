# Lendas do Brasil Idle

RPG idle de navegador inspirado na cultura brasileira. Capítulo I: **o Sertão**.
Código aberto (AGPL-3.0), sem anúncios, rodando de graça na Cloudflare.

## O que já tem (protótipo 0.2)

- Contas com senha protegida (PBKDF2), sessões seguras, limite de tentativas de login.
- 6 heróis do Sertão, 6 classes, 5 elementos com vantagem (Fogo > Mata > Água > Fogo; Sol ⇄ Lua).
- Campanha de 30 estágios em 3 mapas, com chefes: Cabra Cabriola, Corpo-Seco e Lobisomem.
- Combate automático por turnos com habilidades e barra de Ginga.
- Party farma sozinha, inclusive offline, até 12 horas.
- Invocação justa: chances públicas, 5★ garantido até a 70ª, banner de novato com 5★ garantido até a 30ª, 10× garante um 4★.
- **Patuás** (estilo runas): 6 encaixes, 6 conjuntos (Mandacaru, Couro, Facão, Gavião, Asa-Branca, Lua Cheia), atributos sorteados, melhoria até +12.
- **Masmorras**: Gruta do Mandacaru, Serra do Couro e Açude da Lua, 10 andares cada, gastam Fôlego e dão patuás.
- **Ferreiro**: arma, armadura e acessório refinados até +20; a partir do +10 pode falhar e perder nível; Pedra de Proteção evita a perda. Chances públicas.
- **Figurinhas**: cada inimigo tem a sua; colar no álbum dá bônus para a conta, cópias extras encaixam no equipamento.
- Patuás, equipamentos e figurinhas nunca saem no gacha: só jogando.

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

## Como publicar

O ID da conta e o do banco já estão em `wrangler.toml` (não são segredos).
O único segredo é o token da Cloudflare, guardado no GitHub em
*Settings → Secrets and variables → Actions* com o nome `CLOUDFLARE_API_TOKEN`
(modelo **Edit Cloudflare Workers** + permissão **D1: Edit**).

Cada atualização na branch `main` roda os testes e publica o jogo sozinha.

## Rodar os testes

Só precisa de Node 22: `npm test`. Para jogar localmente: `node test/dev-server.js` e abra http://localhost:8787.
