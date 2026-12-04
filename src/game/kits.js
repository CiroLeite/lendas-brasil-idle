import { EXTRA_KITS } from './kits-extra.js';
import { FOLK_KITS } from './kits-folclore.js';
// Kit de cada herói: história, habilidades e build recomendada.
// As habilidades são DADOS que o simulador de combate (combat.js) executa no servidor.
//
// Efeitos (campo `fx`) que o combate entende:
//   dmg    { to: 'target'|'lowest'|'highest'|'all', mult }      dano (x ataque)
//   heal   { to: 'lowest'|'all'|'self', mult }                   cura (x ataque)
//   buff   { to: 'allies'|'self', type: 'atk_up'|'def_up'|'spd_up'|'taunt', turns }
//   debuff { to: 'target'|'all', type: 'slow'|'def_break'|'marked'|'dot', turns, mult? }   ('target' = último atingido)
//   cleanse{ to: 'allies' }                                       tira efeitos negativos
//   gauge  { to: 'allies'|'enemies'|'target', amount }            empurra (+) ou atrasa (-) a barra de turno (1000 = um turno)
//
// Passivas (`passive.kind`) que o combate entende:
//   thorns {pct}      devolve parte do dano recebido
//   el_bonus {el,pct} dano extra contra um elemento
//   low_hp {pct}      dano extra contra inimigos abaixo de 50% de vida
//   heal_boost {pct}  cura mais
//   start_buff {to, type, turns}   aplica um efeito no começo da luta
//   last_stand {pct}  uma vez por luta, ao cair abaixo de 30% de vida, cura % da vida máxima
//   ginga_fast {pct}  enche a barra de Ginga mais rápido
//   dodge {pct}       chance de desviar de um golpe
//   crit_debuff {type, turns}      crítico aplica um efeito no alvo

export const KITS = {
  // ---------------- Sertão ----------------
  ze_gibao: {
    lore: 'Zé nasceu numa fazenda perto de Serra Talhada e aprendeu a montar antes de aprender a ler. Vestido no gibão de couro curtido pelo pai, entra na caatinga fechada atrás da rês fugida e não volta sem ela. Na party, é ele quem segura a pancada para os outros brilharem.',
    basic: { name: 'Laçada', desc: 'Joga o laço e puxa o inimigo mais fraco: 100% do ataque.' },
    s2: { name: 'Derrubada de Boi', cd: 4, desc: 'Agarra o inimigo com mais vida pelos chifres e derruba: 140% do ataque e deixa o alvo lento (-30% de velocidade) por 2 turnos.',
      fx: [{ do: 'dmg', to: 'highest', mult: 1.4 }, { do: 'debuff', to: 'target', type: 'slow', turns: 2 }] },
    passive: { name: 'Couro Curtido', kind: 'thorns', pct: 15, desc: 'O gibão devolve 15% de todo dano que o Zé recebe para quem bateu.' },
    ginga: { name: 'Estouro da Boiada', desc: 'Puxa a boiada inteira para cima dos inimigos: 160% do ataque em todos.',
      fx: [{ do: 'dmg', to: 'all', mult: 1.6 }] },
    build: { role: 'Tanque: fica na frente puxando os ataques com o Aboio.', sets: ['couro', 'mandacaru', 'chimarrao'],
      mains: { 2: 'hp_pct', 4: 'def_pct', 6: 'hp_pct' }, subs: ['hp_pct', 'def_pct', 'spd'], stickers: ['cupinzeiro', 'corpo_seco', 'jacare'],
      tip: 'Quanto mais vida e defesa, mais tempo a party sobrevive. Velocidade ajuda o Aboio a sair antes do inimigo atacar.' },
  },
  toinha: {
    lore: 'Toinha aprendeu a viola com a avó e ganhou a primeira cantoria aos 14 anos, na feira de Caruaru, rimando de improviso contra um cantador de 60. Desde então, desafio de viola é com ela: a rima levanta a party e desmonta a defesa de qualquer assombração.',
    basic: { name: 'Ponteado', desc: 'Um ponteado afiado na viola: 100% do ataque no inimigo mais fraco.' },
    s2: { name: 'Martelo Agalopado', cd: 5, desc: 'Verso rápido que acerta todos os inimigos (60% do ataque) e quebra a defesa de todos (-40%) por 2 turnos.',
      fx: [{ do: 'dmg', to: 'all', mult: 0.6 }, { do: 'debuff', to: 'all', type: 'def_break', turns: 2 }] },
    passive: { name: 'Plateia Animada', kind: 'start_buff', to: 'allies', type: 'atk_up', turns: 2, desc: 'A luta já começa com a plateia animada: toda a party ganha +30% de ataque nos 2 primeiros turnos.' },
    ginga: { name: 'Peleja de Improviso', desc: 'Uma peleja inteira de uma vez: toda a party ganha +30% de ataque e +30% de velocidade por 3 turnos.',
      fx: [{ do: 'buff', to: 'allies', type: 'atk_up', turns: 3 }, { do: 'buff', to: 'allies', type: 'spd_up', turns: 3 }] },
    build: { role: 'Suporte: deixa a party mais forte e os inimigos mais frágeis.', sets: ['asabranca', 'couro'],
      mains: { 2: 'spd', 4: 'hp_pct', 6: 'hp_pct' }, subs: ['spd', 'hp_pct', 'def_pct'], stickers: ['ema', 'boto', 'queroquero'],
      tip: 'Velocidade é tudo: quanto antes o Desafio de Viola sair, mais cedo a party bate forte.' },
  },
  benedita: {
    lore: 'Dona Benedita benze com ramo de arruda e reza baixinho; a fila na porta da casa dela começa antes do sol. Ninguém sabe a idade dela, e ela não conta. Na luta, é a cura que segura a party de pé.',
    basic: { name: 'Galho de Arruda', desc: 'Uma galhada de arruda: 100% do ataque no inimigo mais fraco.' },
    s2: { name: 'Reza de Proteção', cd: 4, desc: 'Fecha o corpo da party: todos ganham +40% de defesa por 2 turnos e perdem os efeitos negativos (lentidão, quebra de defesa, dano contínuo).',
      fx: [{ do: 'buff', to: 'allies', type: 'def_up', turns: 2 }, { do: 'cleanse', to: 'allies' }] },
    passive: { name: 'Mão Abençoada', kind: 'heal_boost', pct: 20, desc: 'Todas as curas da Benedita curam 20% a mais.' },
    ginga: { name: 'Reza Forte', desc: 'A reza mais forte que ela sabe: cura toda a party em 220% do ataque.',
      fx: [{ do: 'heal', to: 'all', mult: 2.2 }] },
    build: { role: 'Cura: mantém a party viva nas lutas longas.', sets: ['vitoria', 'mandacaru'],
      mains: { 2: 'spd', 4: 'atk_pct', 6: 'hp_pct' }, subs: ['spd', 'atk_pct', 'hp_pct'], stickers: ['vereda', 'cobra_grande', 'touro'],
      tip: 'A cura sai do ataque dela: ataque% e velocidade fazem a cura chegar maior e mais cedo.' },
  },
  severina: {
    lore: 'Severina cresceu nas barrancas do São Francisco, entre carrancas e vapores velhos. Joga a tarrafa num giro só e conhece o rio tão bem que sabe onde o peixe vai estar antes dele. Contra criatura de fogo, o rio é dela.',
    basic: { name: 'Anzol', desc: 'Fisga o inimigo mais fraco: 100% do ataque.' },
    s2: { name: 'Puxada de Rede', cd: 4, desc: 'Puxa a rede e embola os inimigos: 80% do ataque no inimigo mais fraco e atrasa a vez de todos os inimigos em 30%.',
      fx: [{ do: 'dmg', to: 'lowest', mult: 0.8 }, { do: 'gauge', to: 'enemies', amount: -300 }] },
    passive: { name: 'Conhece o Rio', kind: 'el_bonus', el: 'fogo', pct: 20, desc: 'Causa 20% a mais de dano em inimigos de Fogo.' },
    ginga: { name: 'Cheia do Velho Chico', desc: 'O rio sobe de uma vez: 140% do ataque em todos os inimigos e deixa todos lentos por 2 turnos.',
      fx: [{ do: 'dmg', to: 'all', mult: 1.4 }, { do: 'debuff', to: 'all', type: 'slow', turns: 2 }] },
    build: { role: 'Controle: atrasa e deixa lentos os inimigos.', sets: ['asabranca', 'facao'],
      mains: { 2: 'spd', 4: 'atk_pct', 6: 'atk_pct' }, subs: ['spd', 'atk_pct', 'crit'], stickers: ['ema', 'piranha', 'minuano'],
      tip: 'Agindo antes de todo mundo, ela faz os inimigos quase não jogarem.' },
  },
  tonho: {
    lore: 'Tonho se criou no mato e conhece cada trilha, cada espinho e cada toca da caatinga. Arma arapuca de olhos fechados e faz aceiro antes da queimada. Quando um inimigo começa a fraquejar, ele não perdoa.',
    basic: { name: 'Facão de Mato', desc: 'Um golpe de facão: 100% do ataque no inimigo mais fraco.' },
    s2: { name: 'Fogo no Aceiro', cd: 5, desc: 'Ateia fogo controlado no aceiro: 40% do ataque em todos e queima todos os inimigos por 2 turnos (120% do ataque por turno).',
      fx: [{ do: 'dmg', to: 'all', mult: 0.4 }, { do: 'debuff', to: 'all', type: 'dot', turns: 2, mult: 1.2 }] },
    passive: { name: 'Olho de Mateiro', kind: 'low_hp', pct: 20, desc: 'Causa 20% a mais de dano em inimigos com menos da metade da vida.' },
    ginga: { name: 'Caatinga em Chamas', desc: '130% do ataque em todos os inimigos e queimadura por 3 turnos (90% do ataque por turno).',
      fx: [{ do: 'dmg', to: 'all', mult: 1.3 }, { do: 'debuff', to: 'all', type: 'dot', turns: 3, mult: 0.9 }] },
    build: { role: 'Dano contínuo: desgasta todos os inimigos ao mesmo tempo.', sets: ['facao', 'pequi', 'gaviao'],
      mains: { 2: 'atk_pct', 4: 'crit', 6: 'atk_pct' }, subs: ['atk_pct', 'crit', 'spd'], stickers: ['romaozinho', 'piranha', 'metro'],
      tip: 'O dano das queimaduras sai do ataque: ataque% primeiro, crítico depois.' },
  },
  ventania: {
    lore: 'Mestre Ventania joga capoeira desde menino nas rodas de lua cheia. Dizem que o vento para pra ver quando ele entra na roda, e que ninguém nunca encostou nele de verdade. É o golpe final da party.',
    basic: { name: 'Meia-Lua de Frente', desc: 'Uma meia-lua certeira: 100% do ataque no inimigo mais fraco.' },
    s2: { name: 'Rasteira', cd: 3, desc: 'Rasteira no inimigo mais fraco: 120% do ataque, deixa o alvo lento por 2 turnos e atrasa a vez dele em 20%.',
      fx: [{ do: 'dmg', to: 'lowest', mult: 1.2 }, { do: 'debuff', to: 'target', type: 'slow', turns: 2 }, { do: 'gauge', to: 'target', amount: -200 }] },
    passive: { name: 'Ginga Solta', kind: 'dodge', pct: 15, desc: '15% de chance de desviar de qualquer golpe.' },
    ginga: { name: 'Aú Ventania', desc: 'Um aú que vira tornado: 320% do ataque no inimigo mais fraco.',
      fx: [{ do: 'dmg', to: 'lowest', mult: 3.2 }] },
    build: { role: 'Dano: termina os inimigos um por um.', sets: ['luacheia', 'facao'],
      mains: { 2: 'atk_pct', 4: 'cdmg', 6: 'atk_pct' }, subs: ['crit', 'cdmg', 'atk_pct'], stickers: ['loira', 'lobisomem', 'teiniagua'],
      tip: 'Lua Cheia só vale a pena com chance crítica alta: procure crítico nos atributos secundários.' },
  },
  // ---------------- Cerrado e Chapadas ----------------
  catireiro: {
    lore: 'Joaquim aprendeu catira com os tios em Goiás: bate palma, bate pé, e a poeira da vereda sobe junto. Na roda dele, todo mundo acelera sem perceber.',
    basic: { name: 'Palmada de Catira', desc: 'Uma palmada no ritmo: 100% do ataque no inimigo mais fraco.' },
    s2: { name: 'Bate-Pé', cd: 4, desc: 'O sapateado faz o chão tremer: 50% do ataque em todos os inimigos e deixa todos lentos por 1 turno.',
      fx: [{ do: 'dmg', to: 'all', mult: 0.5 }, { do: 'debuff', to: 'all', type: 'slow', turns: 1 }] },
    passive: { name: 'Ritmo da Vereda', kind: 'ginga_fast', pct: 30, desc: 'A barra de Ginga do Joaquim enche 30% mais rápido.' },
    ginga: { name: 'Catira de Mutirão', desc: 'Toda a party entra na catira: +30% de velocidade e +30% de ataque por 2 turnos, e a vez de todos é adiantada em 20%.',
      fx: [{ do: 'buff', to: 'allies', type: 'spd_up', turns: 2 }, { do: 'buff', to: 'allies', type: 'atk_up', turns: 2 }, { do: 'gauge', to: 'allies', amount: 200 }] },
    build: { role: 'Suporte de velocidade: faz a party agir mais vezes.', sets: ['asabranca', 'chimarrao'],
      mains: { 2: 'spd', 4: 'hp_pct', 6: 'hp_pct' }, subs: ['spd', 'hp_pct', 'def_pct'], stickers: ['ema', 'pombo', 'queroquero'],
      tip: 'Velocidade máxima: ele precisa ser o primeiro a agir.' },
  },
  raizeira: {
    lore: 'A raizeira sabe o nome e o uso de cada raiz do cerrado: casca de barbatimão, folha de arnica, raiz de pacari. Faz a garrafada certa para cada mal, e na luta a cura dela ainda deixa a pessoa mais forte.',
    basic: { name: 'Cajado de Pequizeiro', desc: 'Uma cajadada firme: 100% do ataque no inimigo mais fraco.' },
    s2: { name: 'Garrafada', cd: 3, desc: 'Dá a garrafada certa para o aliado mais ferido: cura 250% do ataque e ele ganha +30% de ataque por 2 turnos.',
      fx: [{ do: 'heal', to: 'lowest', mult: 2.5 }, { do: 'buff', to: 'target', type: 'atk_up', turns: 2 }] },
    passive: { name: 'Saber de Raiz', kind: 'heal_boost', pct: 25, desc: 'Todas as curas dela curam 25% a mais.' },
    ginga: { name: 'Bênção do Cerrado', desc: 'Cura toda a party em 200% do ataque e tira todos os efeitos negativos.',
      fx: [{ do: 'heal', to: 'all', mult: 2.0 }, { do: 'cleanse', to: 'allies' }] },
    build: { role: 'Cura: cura e ainda fortalece quem recebe.', sets: ['vitoria', 'chimarrao'],
      mains: { 2: 'spd', 4: 'atk_pct', 6: 'hp_pct' }, subs: ['spd', 'atk_pct', 'hp_pct'], stickers: ['vereda', 'cobra_grande', 'touro'],
      tip: 'Cura sai do ataque: ataque% deixa a Garrafada muito mais forte.' },
  },
  // ---------------- Rios e Várzeas ----------------
  raimundo: {
    lore: 'Raimundo é ribeirinho do Amazonas: lê a subida do rio pela cor da água e sabe quando a pororoca vem. Com o arpão, não erra o pirarucu, nem o bicho grande que aparece no caminho do barco.',
    basic: { name: 'Remada', desc: 'Uma remada na cabeça: 100% do ataque no inimigo mais fraco.' },
    s2: { name: 'Arpão', cd: 4, desc: 'Arremessa o arpão no inimigo com mais vida: 150% do ataque.',
      fx: [{ do: 'dmg', to: 'highest', mult: 1.5 }] },
    passive: { name: 'Leitura do Rio', kind: 'el_bonus', el: 'fogo', pct: 15, desc: 'Causa 15% a mais de dano em inimigos de Fogo.' },
    ginga: { name: 'Pororoca', desc: 'A onda do encontro do rio com o mar: 150% do ataque em todos e deixa todos lentos por 2 turnos.',
      fx: [{ do: 'dmg', to: 'all', mult: 1.5 }, { do: 'debuff', to: 'all', type: 'slow', turns: 2 }] },
    build: { role: 'Controle e dano: derruba os inimigos grandes.', sets: ['facao', 'gaviao', 'mandacaru'],
      mains: { 2: 'atk_pct', 4: 'crit', 6: 'atk_pct' }, subs: ['atk_pct', 'crit', 'spd'], stickers: ['piranha', 'metro', 'romaozinho'],
      tip: 'O Arpão mira o inimigo mais forte: ataque% e crítico fazem ele derrubar chefes.' },
  },
  toada: {
    lore: 'É a voz que puxa a galera do festival de Parintins: quando ele levanta a toada, a arena inteira responde. Na party, faz todo mundo agir mais cedo e com mais vontade.',
    basic: { name: 'Toada Curta', desc: 'Um verso puxado no grito: 100% do ataque no inimigo mais fraco.' },
    s2: { name: 'Galera Responde', cd: 5, desc: 'A galera responde a toada: adianta a vez de toda a party em 30% e dá +30% de ataque por 2 turnos.',
      fx: [{ do: 'gauge', to: 'allies', amount: 300 }, { do: 'buff', to: 'allies', type: 'atk_up', turns: 2 }] },
    passive: { name: 'Voz de Arena', kind: 'start_buff', to: 'allies', type: 'spd_up', turns: 2, desc: 'A luta começa com a party +30% mais rápida por 2 turnos.' },
    ginga: { name: 'Toada da Vitória', desc: 'A toada que fecha a noite: +30% de ataque e +40% de defesa para toda a party por 3 turnos.',
      fx: [{ do: 'buff', to: 'allies', type: 'atk_up', turns: 3 }, { do: 'buff', to: 'allies', type: 'def_up', turns: 3 }] },
    build: { role: 'Suporte: adianta os turnos e fortalece a party.', sets: ['asabranca', 'couro'],
      mains: { 2: 'spd', 4: 'hp_pct', 6: 'def_pct' }, subs: ['spd', 'hp_pct', 'def_pct'], stickers: ['ema', 'boto', 'queroquero'],
      tip: 'Com Asa-Branca e velocidade, a party toda age duas vezes antes do inimigo.' },
  },
  // ---------------- Metrópole ----------------
  mc: {
    lore: 'Rima no metrô, na laje e na batalha da praça. Começou no sarau da escola e hoje a quebrada inteira sabe as letras dela. Na luta, cada verso acerta todo mundo, e acerta mais quem já está caindo.',
    basic: { name: 'Punchline', desc: 'Uma frase que dói: 100% do ataque no inimigo mais fraco.' },
    s2: { name: 'Batalha de Rima', cd: 4, desc: 'Encara o inimigo mais forte numa batalha: 160% do ataque e quebra a defesa dele (-40%) por 2 turnos.',
      fx: [{ do: 'dmg', to: 'highest', mult: 1.6 }, { do: 'debuff', to: 'target', type: 'def_break', turns: 2 }] },
    passive: { name: 'Flow Contínuo', kind: 'low_hp', pct: 25, desc: 'Causa 25% a mais de dano em inimigos com menos da metade da vida.' },
    ginga: { name: 'Cypher da Quebrada', desc: 'A roda inteira rimando junto: 200% do ataque em todos os inimigos.',
      fx: [{ do: 'dmg', to: 'all', mult: 2.0 }] },
    build: { role: 'Dano em área: limpa grupos de inimigos.', sets: ['luacheia', 'grafite'],
      mains: { 2: 'atk_pct', 4: 'cdmg', 6: 'atk_pct' }, subs: ['crit', 'cdmg', 'atk_pct'], stickers: ['loira', 'teiniagua', 'lobisomem'],
      tip: 'Dano em área com crítico: busque chance crítica nos secundários para aproveitar o dano crítico.' },
  },
  nina: {
    lore: 'Nina transforma muro cinza em painel colorido numa madrugada só. A tinta dela marca o alvo, e o que ela marca, a party inteira acerta mais forte.',
    basic: { name: 'Jato de Tinta', desc: 'Um jato de spray no rosto: 100% do ataque no inimigo mais fraco.' },
    s2: { name: 'Painel Coletivo', cd: 5, desc: 'Pinta um painel no meio da luta: 50% do ataque em todos os inimigos e quebra a defesa de todos (-40%) por 2 turnos.',
      fx: [{ do: 'dmg', to: 'all', mult: 0.5 }, { do: 'debuff', to: 'all', type: 'def_break', turns: 2 }] },
    passive: { name: 'Olho de Artista', kind: 'crit_debuff', type: 'marked', turns: 2, desc: 'Todo golpe crítico da Nina marca o alvo por 2 turnos (+25% de dano recebido).' },
    ginga: { name: 'Mural da Madrugada', desc: '120% do ataque em todos e marca todos os inimigos por 2 turnos.',
      fx: [{ do: 'dmg', to: 'all', mult: 1.2 }, { do: 'debuff', to: 'all', type: 'marked', turns: 2 }] },
    build: { role: 'Debuffs: deixa os inimigos frágeis para o resto da party.', sets: ['gaviao', 'grafite', 'facao'],
      mains: { 2: 'atk_pct', 4: 'crit', 6: 'atk_pct' }, subs: ['crit', 'spd', 'atk_pct'], stickers: ['seriema', 'graxaim', 'poraque'],
      tip: 'Crítico ativa a passiva: quanto mais crítico, mais marcas espalhadas.' },
  },
  velha_guarda: {
    lore: 'Seu Nelson tem quarenta carnavais na avenida e ainda é o primeiro a chegar no ensaio. Conhece todo samba de roda antigo e, quando a coisa aperta, segura a party com a calma de quem já viu de tudo.',
    basic: { name: 'Partido-Alto', desc: 'Um verso de partido-alto: 100% do ataque no inimigo mais fraco.' },
    s2: { name: 'Samba de Roda Antigo', cd: 4, desc: 'Puxa um samba das antigas: cura toda a party em 120% do ataque.',
      fx: [{ do: 'heal', to: 'all', mult: 1.2 }] },
    passive: { name: 'Quarenta Carnavais', kind: 'last_stand', pct: 35, desc: 'Uma vez por luta, ao cair abaixo de 30% da vida, recupera 35% da vida máxima.' },
    ginga: { name: 'Desfile da Velha Guarda', desc: 'A velha guarda passa: toda a party ganha +40% de defesa por 3 turnos e cura 100% do ataque.',
      fx: [{ do: 'buff', to: 'allies', type: 'def_up', turns: 3 }, { do: 'heal', to: 'all', mult: 1.0 }] },
    build: { role: 'Suporte e cura de grupo: resiste e segura a party.', sets: ['vitoria', 'chimarrao'],
      mains: { 2: 'spd', 4: 'hp_pct', 6: 'hp_pct' }, subs: ['spd', 'hp_pct', 'atk_pct'], stickers: ['touro', 'cobra_grande', 'vereda'],
      tip: 'Vida alta deixa a passiva ainda mais forte.' },
  },
  // ---------------- Pampa ----------------
  payador: {
    lore: 'Antônio paya de improviso ao pé do fogo de chão, com a cuia na mão e o violão no colo. Cada verso desafia o inimigo e anima a peonada.',
    basic: { name: 'Verso de Fogo de Chão', desc: 'Um verso quente: 100% do ataque no inimigo mais fraco.' },
    s2: { name: 'Payada de Contraponto', cd: 4, desc: 'Responde o inimigo à altura: 100% do ataque, quebra a defesa do alvo por 2 turnos e ganha +30% de ataque por 2 turnos.',
      fx: [{ do: 'dmg', to: 'lowest', mult: 1.0 }, { do: 'debuff', to: 'target', type: 'def_break', turns: 2 }, { do: 'buff', to: 'self', type: 'atk_up', turns: 2 }] },
    passive: { name: 'Mate Amargo', kind: 'start_buff', to: 'allies', type: 'def_up', turns: 2, desc: 'A luta começa com a party +40% de defesa por 2 turnos.' },
    ginga: { name: 'Payada Lendária', desc: '80% do ataque em todos os inimigos e +30% de ataque para toda a party por 3 turnos.',
      fx: [{ do: 'dmg', to: 'all', mult: 0.8 }, { do: 'buff', to: 'allies', type: 'atk_up', turns: 3 }] },
    build: { role: 'Suporte: protege no começo e fortalece no meio da luta.', sets: ['asabranca', 'chimarrao'],
      mains: { 2: 'spd', 4: 'hp_pct', 6: 'def_pct' }, subs: ['spd', 'hp_pct', 'def_pct'], stickers: ['queroquero', 'ema', 'cupinzeiro'],
      tip: 'Velocidade para a Payada sair cedo; vida e defesa para aguentar.' },
  },
  peao: {
    lore: 'O peão laça o touro mais xucro da coxilha e ainda volta a tempo do chimarrão. Forte como o minuano, ele segura a frente e devolve cada pancada.',
    basic: { name: 'Boleadeira', desc: 'Gira a boleadeira e solta: 100% do ataque no inimigo mais fraco.' },
    s2: { name: 'Laço de Tiro', cd: 4, desc: 'Laça o inimigo com mais vida: 120% do ataque, deixa lento por 2 turnos e atrasa a vez dele em 30%.',
      fx: [{ do: 'dmg', to: 'highest', mult: 1.2 }, { do: 'debuff', to: 'target', type: 'slow', turns: 2 }, { do: 'gauge', to: 'target', amount: -300 }] },
    passive: { name: 'Couro Gaúcho', kind: 'thorns', pct: 12, desc: 'Devolve 12% de todo dano recebido para quem bateu.' },
    ginga: { name: 'Rodeio', desc: '150% do ataque em todos e atrai os ataques inimigos por 2 turnos.',
      fx: [{ do: 'dmg', to: 'all', mult: 1.5 }, { do: 'buff', to: 'self', type: 'taunt', turns: 2 }] },
    build: { role: 'Tanque: segura a frente e controla o inimigo mais perigoso.', sets: ['couro', 'chimarrao', 'mandacaru'],
      mains: { 2: 'hp_pct', 4: 'def_pct', 6: 'hp_pct' }, subs: ['hp_pct', 'def_pct', 'spd'], stickers: ['cupinzeiro', 'jacare', 'pe_de_garrafa'],
      tip: 'Igual ao Zé do Gibão: vida e defesa acima de tudo.' },
  },
};

// Habilidade de classe (s1) e sua descrição já vêm de CLASSES em data.js.

Object.assign(KITS, EXTRA_KITS, FOLK_KITS);

export const CLASS_INFO = {
  trapaceiro: 'Trapaceiros são os encantados brincalhões: rápidos, difíceis de acertar, atrasam a vez dos inimigos e bagunçam a luta. Velocidade é tudo para eles.',
  protetor: 'Protetores da Mata cuidam da floresta e dos bichos. Espalham dano contínuo em todos e aguentam mais pancada que outros atacantes.',
  aguas: 'Os Encantados das Águas curam a party com a força dos rios e do mar e deixam os inimigos lentos. A cura cresce com o ataque.',
  fogo: 'Os Encantados do Fogo, do Ouro e do Trovão causam dano em área e quebram a defesa do inimigo mais forte.',
  guardiao: 'Guardiões ficam na frente, puxam os ataques e deixam a party inteira mais resistente.',
  bruxa: 'Bruxas lançam feitiços em todos os inimigos e deixam todos vulneráveis. Classe rara: só existe em heroínas de edição limitada.',
  vaqueiro: 'Os vaqueiros ficam na frente. Atraem os ataques para si e aguentam muito dano. Toda party precisa de um tanque nas regiões mais difíceis.',
  repentista: 'Os repentistas cantam para a party: aumentam o ataque de todos e enfraquecem a defesa dos inimigos. Precisam ser rápidos.',
  rezadeira: 'Rezadeiras e raizeiras curam. A cura cresce com o ataque delas, então ataque% e velocidade são os melhores atributos.',
  capoeirista: 'Capoeiristas batem forte e rápido num alvo só. São quem termina a luta.',
  pescador: 'Pescadores controlam: deixam inimigos lentos e atrasam a vez deles.',
  mateiro: 'Mateiros desgastam: armadilhas e queimaduras que causam dano em todos ao longo dos turnos.',
  sambista: 'Sambistas aceleram a party e curam um pouco todo mundo. Ótimos para lutas longas.',
  mc: 'MCs causam dano em todos os inimigos ao mesmo tempo, e mais em quem já está ferido.',
  grafiteiro: 'Grafiteiros marcam os inimigos: o alvo marcado recebe mais dano de toda a party.',
  brincante: 'Brincantes dos folguedos fortalecem a party inteira de uma vez. Herói desta classe chega numa próxima região.',
};
