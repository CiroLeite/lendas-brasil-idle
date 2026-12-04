// Times recomendados (combos de party). Cada herói aparece em pelo menos um (testado).
// goal: para que serve. when: em que parte do jogo. why: como o time funciona. swap: trocas possíveis.
export const COMPS = {
  primeiros_passos: {
    name: 'Primeiros Passos', goal: 'Campanha inicial', when: 'Estágios 1 a 30, com os heróis iniciais',
    heroes: ['ze_gibao', 'toinha', 'benedita', 'raimundo'],
    why: 'O Zé puxa os ataques com o Aboio, a Toinha aumenta o ataque de todos e quebra a defesa do alvo, a Benedita cura e o Raimundo bate em área e derruba o inimigo mais forte com o Arpão.',
    swap: 'Sem o Raimundo, use o Peão ou o Beatboxer Léo.',
  },
  feira_farm: {
    name: 'Farm da Feira', goal: 'Farmar (idle)', when: 'Campanha até o estágio 40, só com 3★',
    heroes: ['peao', 'beatbox', 'peconheiro', 'chimarreira'],
    why: 'Dois atacantes de área (Léo e Davi) limpam as ondas de inimigos rápido, o Peão segura a frente e a Zulmira cura todo mundo de uma vez. Bom para deixar farmando.',
    swap: 'Zulmira ↔ Benedita; Peão ↔ Zé do Gibão.',
  },
  queimada_inicial: {
    name: 'Aceiro', goal: 'Dano contínuo', when: 'Campanha e masmorras até o estágio 45',
    heroes: ['tonho', 'peconheiro', 'tropeira', 'chimarreira'],
    why: 'Três mateiros espalham queimaduras e espinhos em todos os inimigos; o dano continua mesmo quando eles não estão agindo. A Zulmira cura em grupo enquanto os inimigos derretem.',
    swap: 'Tropeira Ana ↔ Seringueira Chica.',
  },
  caatinga_em_chamas: {
    name: 'Caatinga em Chamas', goal: 'Dano contínuo', when: 'Fim de jogo (estágios 55 a 70)',
    heroes: ['cangaceira', 'tonho', 'seringueira', 'curandeira'],
    why: 'A Rosa queima o inimigo mais forte e quebra a defesa nos críticos; Tonho e Chica queimam todos os outros. A Curandeira segura a party nas lutas longas que o dano contínuo pede.',
    swap: 'Curandeira ↔ Raizeira do Cerrado.',
  },
  desfile_campeao: {
    name: 'Desfile Campeão', goal: 'Velocidade', when: 'Farmar fim de jogo rápido',
    heroes: ['porta_bandeira', 'folia', 'ventania', 'mc'],
    why: 'Porta-Bandeira e Mestra da Folia adiantam a vez da party o tempo todo; Ventania e MC jogam duas vezes antes do inimigo e terminam a luta antes dele reagir. Sem tanque: depende de matar rápido.',
    swap: 'Ventania ↔ Lia da Lapa; MC ↔ Poeta do Slam.',
  },
  caca_ao_chefe: {
    name: 'Caça ao Chefe', goal: 'Chefes', when: 'Chefes e provas dos estágios 40 a 70',
    heroes: ['lanceiro', 'violeiro', 'arpoador', 'curandeira'],
    why: 'O Lanceiro provoca e segura o chefe, o Violeiro marca e quebra a defesa de todos, o Arpoador acerta o golpe mais forte do jogo no inimigo com mais vida e a Curandeira cura em grupo.',
    swap: 'Lanceiro ↔ Boiadeiro Pantaneiro; Curandeira ↔ Benzedeira da Fronteira.',
  },
  muralha_pantanal: {
    name: 'Muralha do Pantanal', goal: 'Masmorras', when: 'Masmorras do Cerrado em diante, sem 5★',
    heroes: ['pantaneiro', 'fronteira', 'garimpeiro', 'gaiteiro'],
    why: 'O Boiadeiro provoca e dá defesa para todos, a Dona Eulália cura e limpa efeitos negativos, o Gaiteiro acelera e cura um pouco, e o Bastião termina os inimigos já feridos.',
    swap: 'Bastião ↔ Lia da Lapa.',
  },
  lua_cheia: {
    name: 'Roda de Lua Cheia', goal: 'Dano crítico', when: 'Campanha do meio para o fim',
    heroes: ['ventania', 'capoeira_lapa', 'nina', 'toinha'],
    why: 'A Nina marca o alvo e a Toinha quebra a defesa e aumenta o ataque; Ventania e Lia, com conjunto Lua Cheia, derrubam um inimigo por vez com críticos.',
    swap: 'Toinha ↔ Payador Antônio.',
  },
  muro_marcado: {
    name: 'Muro Marcado', goal: 'Farmar (idle)', when: 'Fim de jogo, ondas de inimigos',
    heroes: ['muralista', 'nina', 'mc', 'raizeira'],
    why: 'Muralista e Nina marcam os inimigos (+25% de dano recebido) e o MC bate em todos ao mesmo tempo, mais forte em quem está ferido. A Raizeira cura e ainda aumenta o ataque.',
    swap: 'MC ↔ Poeta do Slam; Raizeira ↔ Curandeira.',
  },
  quebrada: {
    name: 'Batalha na Praça', goal: 'Farmar (idle)', when: 'Metrópole (51 a 60) sem 5★',
    heroes: ['slam', 'beatbox', 'dudu', 'velha_guarda'],
    why: 'Time todo da Metrópole: Slam e Léo batem em área, o Dudu abre a defesa do inimigo mais forte e o Seu Nelson acelera e cura com a Roda de Samba.',
    swap: 'Seu Nelson ↔ Catireiro Joaquim.',
  },
  fandango: {
    name: 'Fandango de Guerra', goal: 'Campanha', when: 'Pampa (61 a 70)',
    heroes: ['lanceiro', 'payador', 'gaiteiro', 'tropeira'],
    why: 'O Lanceiro segura e bate em área, o Payador aumenta o ataque e quebra defesa, o Gaiteiro acelera e cura, e a Tropeira desgasta todos com dano contínuo.',
    swap: 'Lanceiro ↔ Peão de Estância.',
  },
  beira_rio: {
    name: 'Beira-Rio', goal: 'Chefes', when: 'Rios e Várzeas (41 a 50), contra a Cobra Grande',
    heroes: ['arpoador', 'toada', 'carimbo', 'raimundo'],
    why: 'O Toada e a Tocadora de Carimbó adiantam a vez e aceleram a party; o Arpoador (Mata, forte contra Água) e o Raimundo derrubam o inimigo com mais vida com arpões.',
    swap: 'Raimundo ↔ Seringueira Chica.',
  },
  mare_contra_fogo: {
    name: 'Maré Contra o Fogo', goal: 'Vantagem de elemento', when: 'Contra a Cabra Cabriola e inimigos de Fogo na campanha',
    heroes: ['severina', 'canoeira', 'slam', 'curandeira'],
    why: 'Todos de Água (+30% de dano contra Fogo). Severina e Canoeira ainda ganham bônus contra Fogo; Slam deixa todos lentos e a Curandeira cura.',
    swap: 'Curandeira ↔ Dona Benedita; Slam ↔ Raimundo.',
  },
  mata_fechada: {
    name: 'Mata Fechada', goal: 'Vantagem de elemento', when: 'Contra a Cobra Grande e inimigos de Água',
    heroes: ['ze_gibao', 'arpoador', 'seringueira', 'raizeira'],
    why: 'Todos de Mata (+30% de dano contra Água). Arpoador e Chica ainda causam dano extra em Água; o Zé segura e a Raizeira cura.',
    swap: 'Zé ↔ Beatboxer Léo (mais dano, menos defesa); Raizeira ↔ Dona Zulmira.',
  },
  sol_contra_lua: {
    name: 'Sol Contra a Lua', goal: 'Vantagem de elemento', when: 'Contra o Lobisomem, a Loira do Banheiro e inimigos de Lua',
    heroes: ['cangaceira', 'garimpeiro', 'toada', 'folia'],
    why: 'Todos de Sol (+30% de dano contra Lua). Toada e Mestra da Folia aceleram e fortalecem; Rosa e Bastião batem. A Folia ainda cura com a Chegada dos Reis.',
    swap: 'Rosa ↔ Peconheiro Davi; Toada ↔ Toinha.',
  },
  folia_vereda: {
    name: 'Folia na Vereda', goal: 'Campanha', when: 'Cerrado (31 a 40)',
    heroes: ['folia', 'catireiro', 'garimpeiro', 'raizeira'],
    why: 'Folia e Joaquim deixam a party muito rápida, o Bastião bate forte e a Raizeira cura e aumenta o ataque de quem cura.',
    swap: 'Mestra da Folia ↔ Violeira Lurdinha.',
  },
  maracatu: {
    name: 'Terno de Maracatu', goal: 'Controle', when: 'Masmorras e campanha do meio do jogo',
    heroes: ['caboclo', 'severina', 'lurdinha', 'benedita'],
    why: 'O Caboclo e a Severina atrasam a vez dos inimigos o tempo todo, então eles quase não agem. A Lurdinha aumenta o ataque e a Benedita cura e protege.',
    swap: 'Lurdinha ↔ Toinha.',
  },
  chula_desafio: {
    name: 'Desafio da Chula', goal: 'Chefes', when: 'Primeiros chefes (10, 20, 30) só com 3★',
    heroes: ['peao', 'chula', 'canoeira', 'dudu'],
    why: 'O Peão provoca e devolve dano, o Dançador de Chula atrasa o chefe e aumenta o ataque, o Dudu quebra a defesa do chefe e a Rosinha termina com o Banzeiro.',
    swap: 'Rosinha ↔ Raimundo; sem cura: troque o Dudu pela Zulmira se a party cair.',
  },
  avenida_samba: {
    name: 'Avenida do Samba', goal: 'Velocidade', when: 'Campanha do meio do jogo',
    heroes: ['porta_bandeira', 'velha_guarda', 'catireiro', 'mc'],
    why: 'Três sambistas giram a vez da party sem parar e curam um pouco a cada Roda de Samba; o MC aproveita e bate em todos várias vezes.',
    swap: 'MC ↔ Muralista da Laje.',
  },
  fronteira_lua: {
    name: 'Noite na Fronteira', goal: 'Vantagem de elemento', when: 'Contra inimigos de Sol (Ema, Quero-quero, Carcará)',
    heroes: ['ventania', 'payador', 'tropeira', 'fronteira'],
    why: 'Todos de Lua (+30% contra Sol). O Payador fortalece, a Tropeira ainda causa dano extra em Sol e Ventania termina; a Dona Eulália cura e limpa.',
    swap: 'Ventania ↔ Grafiteira Nina.',
  },
};
