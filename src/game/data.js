// Dados do jogo. Ficam só no servidor; o cliente recebe a parte pública via /api/catalog.

export const ELEMENTS = {
  fogo: { name: 'Fogo', color: '#e4572e' },
  mata: { name: 'Mata', color: '#3fa34d' },
  agua: { name: 'Água', color: '#2e86de' },
  sol:  { name: 'Sol',  color: '#f2b705' },
  lua:  { name: 'Lua',  color: '#8e7cc3' },
};

// Fogo > Mata > Água > Fogo; Sol e Lua fortes um contra o outro.
export function elementMultiplier(atk, def) {
  const beats = { fogo: 'mata', mata: 'agua', agua: 'fogo' };
  if (beats[atk] === def) return 1.3;
  if (beats[def] === atk) return 0.85;
  if ((atk === 'sol' && def === 'lua') || (atk === 'lua' && def === 'sol')) return 1.3;
  return 1;
}

// Classe define atributos base e a habilidade.
export const CLASSES = {
  vaqueiro:    { name: 'Vaqueiro',    role: 'Tanque',  hp: 1500, atk: 70,  def: 90, spd: 95,
    skill: { id: 'aboio', name: 'Aboio', cd: 3, desc: 'Atrai os ataques inimigos por 2 turnos e aumenta a própria defesa.' } },
  repentista:  { name: 'Repentista',  role: 'Suporte', hp: 1050, atk: 85,  def: 60, spd: 110,
    skill: { id: 'desafio', name: 'Desafio de Viola', cd: 3, desc: 'Rima que aumenta o ataque da party e quebra a defesa do alvo por 2 turnos.' } },
  rezadeira:   { name: 'Rezadeira',   role: 'Cura',    hp: 1000, atk: 80,  def: 60, spd: 105,
    skill: { id: 'benzimento', name: 'Benzimento', cd: 2, desc: 'Cura o aliado mais ferido e tira os efeitos negativos dele.' } },
  capoeirista: { name: 'Capoeirista', role: 'Dano',    hp: 1100, atk: 120, def: 55, spd: 115,
    skill: { id: 'martelo', name: 'Martelo Rodado', cd: 3, desc: 'Dois golpes fortes no mesmo alvo.' } },
  pescador:    { name: 'Pescador',    role: 'Controle', hp: 1050, atk: 100, def: 60, spd: 100,
    skill: { id: 'tarrafa', name: 'Tarrafa', cd: 3, desc: 'Acerta todos os inimigos e deixa eles mais lentos.' } },
  mateiro:     { name: 'Mateiro',     role: 'Dano contínuo', hp: 1050, atk: 105, def: 60, spd: 100,
    skill: { id: 'arapuca', name: 'Arapuca', cd: 3, desc: 'Armadilha que causa dano por 3 turnos em todos os inimigos.' } },
  sambista:    { name: 'Sambista',    role: 'Suporte',  hp: 1050, atk: 82,  def: 62, spd: 112,
    skill: { id: 'roda', name: 'Roda de Samba', cd: 3, desc: 'Acelera a party por 2 turnos e cura um pouco todo mundo.' } },
  mc:          { name: 'MC',          role: 'Dano em área', hp: 1000, atk: 112, def: 55, spd: 108,
    skill: { id: 'rima', name: 'Rima Pesada', cd: 3, desc: 'Ritmo que acerta todos os inimigos; acerta mais forte quem já está ferido.' } },
  grafiteiro:  { name: 'Grafiteiro',  role: 'Debuffs', hp: 1050, atk: 98,  def: 58, spd: 106,
    skill: { id: 'marca', name: 'Marca no Muro', cd: 3, desc: 'Marca o alvo por 3 turnos: ele recebe 25% a mais de dano de todo mundo.' } },
  brincante:   { name: 'Brincante',   role: 'Suporte de grupo', hp: 1100, atk: 85, def: 65, spd: 110,
    skill: { id: 'cortejo', name: 'Cortejo', cd: 4, desc: 'A brincadeira passa pela party: aumenta ataque e velocidade de todos por 2 turnos.' } },
  trapaceiro:  { name: 'Trapaceiro',  role: 'Velocidade e confusão', hp: 1000, atk: 108, def: 55, spd: 122,
    skill: { id: 'redemoinho', name: 'Redemoinho', cd: 3, desc: 'Acerta o inimigo mais fraco (110% do ataque), deixa ele lento e atrasa a vez de todos os inimigos.' } },
  protetor:    { name: 'Protetor da Mata', role: 'Dano contínuo', hp: 1200, atk: 100, def: 70, spd: 104,
    skill: { id: 'mata_viva', name: 'Mata Viva', cd: 3, desc: 'A mata se fecha sobre os inimigos: dano contínuo em todos por 2 turnos e um golpe no alvo.' } },
  aguas:       { name: 'Encantado das Águas', role: 'Cura e controle', hp: 1100, atk: 85, def: 62, spd: 108,
    skill: { id: 'mare', name: 'Maré', cd: 3, desc: 'Cura toda a party e deixa lento o inimigo mais forte.' } },
  fogo:        { name: 'Encantado do Fogo', role: 'Dano em área', hp: 1000, atk: 118, def: 55, spd: 106,
    skill: { id: 'clarao', name: 'Clarão', cd: 3, desc: 'Luz que queima: acerta todos os inimigos e quebra a defesa do mais forte por 2 turnos.' } },
  guardiao:    { name: 'Guardião', role: 'Tanque', hp: 1650, atk: 72, def: 95, spd: 92,
    skill: { id: 'guarda', name: 'Guarda Encantada', cd: 3, desc: 'Puxa os ataques para si e dá +40% de defesa para toda a party por 2 turnos.' } },
  bruxa:       { name: 'Bruxa',       role: 'Feitiçaria', hp: 1150, atk: 125, def: 62, spd: 116,
    skill: { id: 'feitico', name: 'Feitiço da Lua', cd: 3, desc: 'Acerta todos os inimigos e marca todos por 2 turnos: recebem 25% a mais de dano de todo mundo.' } },
};

// Heroínas de edição limitada: sorteio próprio, fora do sorteio normal de 5★.
// active: se pode cair na Invocação agora (as épocas do ano serão definidas depois).
export const LIMITED = { ravenna: { rate: 0.00001, active: true } };

// Atributos e nível máximo dependem das estrelas atuais (a raridade natural é a estrela inicial).
export const STAR_MULT = { 3: 1.0, 4: 1.15, 5: 1.32, 6: 1.5, 7: 1.7 };
export const STAR_MAX_LEVEL = { 3: 30, 4: 35, 5: 40, 6: 45, 7: 50 };
export const MAX_STARS = 7;
// 7★ é a Ascensão: só depois de vencer a campanha original (estágio 70). Herói ascendido abre as expansões.
export const ASCEND_STARS = 7, ASCEND_NEED_STAGE = 70;
export const RARITY_MAX_LEVEL = { 3: 30, 4: 35, 5: 40 };
// Evoluir de N para N+1 estrelas: herói no nível máximo + Fitas + ouro.
export const EVOLVE_COST = { 3: { fitas: 60, gold: 100000 }, 4: { fitas: 200, gold: 600000 }, 5: { fitas: 600, gold: 3000000 }, 6: { fitas: 1500, gold: 15000000 } };
// Raridade natural ainda conta depois de evoluir: +8% de atributos por estrela natural acima de 3.
export const NATURAL_BONUS = 0.08;
// Despertar: gasta 1 cópia do mesmo herói + ouro. 5 níveis.
export const AWAKEN_MAX = 5;
export const AWAKEN_STAT = 0.05; // +5% de vida, ataque e defesa por nível
export const awakenGold = a => 20000 * (a + 1);
// Liberar uma cópia repetida rende Fitas, conforme a raridade natural.
export const RELEASE_FITAS = { 3: 5, 4: 15, 5: 50 };
export const heroStarsOf = h => Math.max(h.stars || 0, HEROES[h.hero_key].rarity);

export const HEROES = {
  ze_gibao:  { name: 'Zé do Gibão', short: 'Zé',            cls: 'vaqueiro',    el: 'mata', rarity: 3, region: 'sertao',
    bio: 'Vaqueiro de gibão de couro que nunca deixou uma rês para trás na caatinga.' },
  toinha:    { name: 'Toinha da Viola', short: 'Toinha',        cls: 'repentista',  el: 'sol',  rarity: 3, region: 'sertao',
    bio: 'Ganhou todas as cantorias da feira de Caruaru rimando de improviso.' },
  benedita:  { name: 'Dona Benedita', short: 'Benedita',          cls: 'rezadeira',   el: 'agua', rarity: 3, region: 'sertao',
    bio: 'Benzedeira do interior; quem passa pela porta dela sai mais leve.' },
  severina:  { name: 'Severina do Velho Chico', short: 'Severina', cls: 'pescador',   el: 'agua', rarity: 4, region: 'sertao',
    bio: 'Pescadora das margens do São Francisco, joga a tarrafa como ninguém.' },
  tonho:     { name: 'Tonho da Caatinga', short: 'Tonho',      cls: 'mateiro',     el: 'fogo', rarity: 4, region: 'sertao',
    bio: 'Conhece cada trilha e cada espinho da caatinga; arma arapucas de olhos fechados.' },
  ventania:  { name: 'Mestre Ventania', short: 'Ventania',        cls: 'capoeirista', el: 'lua',  rarity: 4, region: 'sertao',
    bio: 'Mestre de capoeira que joga na roda de lua cheia; dizem que o vento para pra ver.' },
  // Cerrado e Chapadas
  catireiro: { name: 'Catireiro Joaquim', short: 'Joaquim', cls: 'sambista', el: 'sol', rarity: 3, region: 'cerrado',
    bio: 'Bate palma e bate pé na catira até a poeira da vereda subir.' },
  raizeira:  { name: 'Raizeira do Cerrado', short: 'Raizeira', cls: 'rezadeira', el: 'mata', rarity: 4, region: 'cerrado',
    bio: 'Sabe o nome e o uso de cada raiz do cerrado; garrafada dela levanta qualquer um.' },
  // Rios e Várzeas
  raimundo:  { name: 'Raimundo da Várzea', short: 'Raimundo', cls: 'pescador', el: 'agua', rarity: 3, region: 'rios',
    bio: 'Ribeirinho que lê a subida do rio pela cor da água.' },
  toada:     { name: 'Levantador de Toada', short: 'Toada', cls: 'repentista', el: 'sol', rarity: 4, region: 'rios',
    bio: 'A voz que puxa a galera no festival; quando ele canta, a arena inteira responde.' },
  // Metrópole
  mc:        { name: 'MC da Quebrada', short: 'MC', cls: 'mc', el: 'fogo', rarity: 4, region: 'metropole',
    bio: 'Rima no metrô, na laje e na batalha da praça; a quebrada inteira sabe as letras dela.' },
  nina:      { name: 'Grafiteira Nina', short: 'Nina', cls: 'grafiteiro', el: 'lua', rarity: 4, region: 'metropole',
    bio: 'Transforma muro cinza em painel colorido numa madrugada só.' },
  velha_guarda: { name: 'Sambista da Velha Guarda', short: 'Seu Nelson', cls: 'sambista', el: 'sol', rarity: 3, region: 'metropole',
    bio: 'Quarenta carnavais na avenida e ainda é o primeiro a chegar no ensaio.' },
  // Pampa
  payador:   { name: 'Payador Antônio', short: 'Antônio', cls: 'repentista', el: 'lua', rarity: 4, region: 'pampa',
    bio: 'Payada de improviso ao pé do fogo de chão, com a cuia na mão.' },
  peao:      { name: 'Peão de Estância', short: 'Peão', cls: 'vaqueiro', el: 'fogo', rarity: 3, region: 'pampa',
    bio: 'Laça o touro mais xucro da coxilha e ainda volta a tempo do chimarrão.' },

  // ---------- Heróis 0.4 ----------
  // Sertão
  cangaceira: { name: 'Rosa Cangaceira', short: 'Rosa', cls: 'mateiro', el: 'sol', rarity: 4, region: 'sertao',
    bio: 'Chapéu de meia-lua cravejado de estrelas e pontaria que não perdoa; o sol do sertão anda com ela.' },
  caboclo: { name: 'Caboclo de Lança', short: 'Caboclo', cls: 'brincante', el: 'fogo', rarity: 4, region: 'sertao',
    bio: 'Gola de lantejoula, cravo na boca e lança enfeitada: o maracatu rural passa e o chão treme.' },
  // Cerrado e Chapadas
  folia: { name: 'Mestra da Folia de Reis', short: 'Mestra Folia', cls: 'brincante', el: 'sol', rarity: 4, region: 'cerrado',
    bio: 'Leva a bandeira dos Santos Reis de casa em casa; onde a folia canta, ninguém fica para trás.' },
  violeiro: { name: 'Violeiro Encantado', short: 'Violeiro', cls: 'repentista', el: 'agua', rarity: 4, region: 'cerrado',
    bio: 'Aprendeu a viola caipira à meia-noite, numa encruzilhada; o que ele toca, a mata obedece.' },
  berranteiro: { name: 'Berranteiro da Comitiva', short: 'Berranteiro', cls: 'repentista', el: 'sol', rarity: 4, region: 'cerrado',
    bio: 'Vai na frente da comitiva tocando o berrante: um toque para seguir, outro para parar, outro para atravessar o rio. A boiada inteira obedece.' },
  pantaneiro: { name: 'Boiadeiro Pantaneiro', short: 'Boiadeiro', cls: 'vaqueiro', el: 'agua', rarity: 4, region: 'cerrado',
    bio: 'Atravessa a boiada pelo alagado com o berrante na mão; água pela cintura não assusta ele.' },
  garimpeiro: { name: 'Bastião Garimpeiro', short: 'Bastião', cls: 'capoeirista', el: 'sol', rarity: 4, region: 'cerrado',
    bio: 'Bateia numa mão, picareta na outra; quebra pedra da Chapada e quebra assombração também.' },
  lurdinha: { name: 'Violeira Lurdinha', short: 'Lurdinha', cls: 'repentista', el: 'mata', rarity: 3, region: 'cerrado',
    bio: 'Moda de viola na varanda e no palco da festa do peão; canta e a roça inteira anima.' },
  // Rios e Várzeas
  curandeira: { name: 'Curandeira do Igarapé', short: 'Curandeira', cls: 'rezadeira', el: 'agua', rarity: 4, region: 'rios',
    bio: 'Conhece cada folha da floresta e cada remanso do igarapé; a cura dela vem com a maré.' },
  arpoador: { name: 'Arpoador do Pirarucu', short: 'Arpoador', cls: 'pescador', el: 'mata', rarity: 4, region: 'rios',
    bio: 'Espera imóvel na canoa a hora certa; quando o pirarucu sobe para respirar, o arpão já foi.' },
  seringueira: { name: 'Seringueira Chica', short: 'Chica', cls: 'mateiro', el: 'mata', rarity: 4, region: 'rios',
    bio: 'Corta seringa antes do sol nascer e conhece trilhas que nenhum mapa mostra.' },
  peconheiro: { name: 'Peconheiro Davi', short: 'Davi', cls: 'mateiro', el: 'sol', rarity: 3, region: 'rios',
    bio: 'Sobe no açaizeiro com a peconha nos pés em segundos e desce com o cacho inteiro.' },
  carimbo: { name: 'Tocadora de Carimbó', short: 'Carimbó', cls: 'brincante', el: 'agua', rarity: 3, region: 'rios',
    bio: 'Saia rodada, curimbó batendo e a roda inteira gira junto com ela.' },
  canoeira: { name: 'Canoeira Rosinha', short: 'Rosinha', cls: 'capoeirista', el: 'agua', rarity: 3, region: 'rios',
    bio: 'Rema contra a correnteza desde menina; o remo dela é também arma.' },
  // Metrópole
  muralista: { name: 'Muralista da Laje', short: 'Muralista', cls: 'grafiteiro', el: 'mata', rarity: 4, region: 'metropole',
    bio: 'Pinta prédio inteiro do chão à laje; quando o mural fica pronto, o bairro muda de cara.' },
  porta_bandeira: { name: 'Porta-Bandeira da Escola', short: 'Porta-Bandeira', cls: 'sambista', el: 'lua', rarity: 4, region: 'metropole',
    bio: 'Gira o pavilhão da escola na avenida sem deixar a bandeira enrolar; a comunidade inteira vem atrás.' },
  capoeira_lapa: { name: 'Lia da Lapa', short: 'Lia', cls: 'capoeirista', el: 'fogo', rarity: 4, region: 'metropole',
    bio: 'Joga capoeira debaixo dos arcos de madrugada; é rápida demais para a polícia das assombrações.' },
  slam: { name: 'Poeta do Slam', short: 'Slam', cls: 'mc', el: 'agua', rarity: 4, region: 'metropole',
    bio: 'Três minutos de microfone e a praça inteira em silêncio; palavra dele corta mais que faca.' },
  dudu: { name: 'Grafiteiro Dudu', short: 'Dudu', cls: 'grafiteiro', el: 'fogo', rarity: 3, region: 'metropole',
    bio: 'Aprendeu com a Nina e já tem o próprio estilo: letras de fogo no muro do viaduto.' },
  beatbox: { name: 'Beatboxer Léo', short: 'Léo', cls: 'mc', el: 'mata', rarity: 3, region: 'metropole',
    bio: 'Faz bateria, baixo e scratch só com a boca; a batida dele segura qualquer rima.' },
  // Pampa
  lanceiro: { name: 'Lanceiro da Coxilha', short: 'Lanceiro', cls: 'vaqueiro', el: 'fogo', rarity: 4, region: 'pampa',
    bio: 'Lança comprida e cavalo crioulo; dizem que nunca recuou de uma carga, nem contra o Minuano.' },
  gaiteiro: { name: 'Gaiteiro da Querência', short: 'Gaiteiro', cls: 'sambista', el: 'agua', rarity: 4, region: 'pampa',
    bio: 'Abre a gaita no fandango e ninguém consegue ficar parado; nem as assombrações.' },
  fronteira: { name: 'Benzedeira da Fronteira', short: 'Dona Eulália', cls: 'rezadeira', el: 'lua', rarity: 4, region: 'pampa',
    bio: 'Benze em português e em espanhol, dos dois lados da fronteira; o mal não sabe para onde fugir.' },
  chimarreira: { name: 'Dona Zulmira do Chimarrão', short: 'Zulmira', cls: 'rezadeira', el: 'mata', rarity: 3, region: 'pampa',
    bio: 'A cuia dela passa de mão em mão e cada gole esquenta a alma no frio da coxilha.' },
  chula: { name: 'Dançador de Chula', short: 'Chula', cls: 'brincante', el: 'sol', rarity: 3, region: 'pampa',
    bio: 'Sapateia sobre a lança no chão sem encostar nela; o desafio da chula é dele.' },
  // ---------- Seres do folclore (0.6) ----------
  fulozinha: { name: 'Comadre Fulozinha', short: 'Fulozinha', cls: 'trapaceiro', el: 'mata', rarity: 5, region: 'sertao',
    bio: 'Menina de cabelo comprido que guarda as matas de Pernambuco; assobia, dá nó na crina dos cavalos e some no meio do mato.' },
  caipora: { name: 'Caipora', short: 'Caipora', cls: 'protetor', el: 'sol', rarity: 5, region: 'sertao',
    bio: 'Protetora dos bichos do mato, montada num caititu. Caçador que mata por maldade se perde para sempre na mata dela.' },
  boi: { name: 'Boi Encantado', short: 'Boi', cls: 'guardiao', el: 'lua', rarity: 5, region: 'sertao',
    bio: 'O boi do Bumba-meu-boi, que morre e ressuscita todo ano na festa. Nada derruba um boi que já voltou da morte.' },
  iemanja: { name: 'Iemanjá', short: 'Iemanjá', cls: 'aguas', el: 'agua', rarity: 5, region: 'sertao',
    bio: 'Rainha do mar nas religiões de matriz africana. No 2 de fevereiro, Salvador inteira leva flores para ela.' },
  xango: { name: 'Xangô', short: 'Xangô', cls: 'fogo', el: 'fogo', rarity: 5, region: 'sertao',
    bio: 'Orixá do trovão e da justiça, rei de Oyó. Seu machado de dois gumes corta para os dois lados: a justiça dele não escolhe.' },
  mae_ouro: { name: 'Mãe-do-Ouro', short: 'Mãe-do-Ouro', cls: 'fogo', el: 'sol', rarity: 5, region: 'cerrado',
    bio: 'Bola de fogo que corre pelas serras e mostra onde está o ouro. Protege os veios das minas e castiga o garimpeiro ganancioso.' },
  oxossi: { name: 'Oxóssi', short: 'Oxóssi', cls: 'protetor', el: 'mata', rarity: 5, region: 'cerrado',
    bio: 'Orixá caçador, senhor das matas e da fartura. Tem uma flecha só, e ela nunca erra.' },
  guaraci: { name: 'Guaraci', short: 'Guaraci', cls: 'fogo', el: 'fogo', rarity: 5, region: 'cerrado',
    bio: 'O Sol na tradição tupi, que dá vida a tudo o que cresce. No Cerrado, o calor dele é sentido em cada pedra.' },
  pai_mato: { name: 'Pai do Mato', short: 'Pai do Mato', cls: 'guardiao', el: 'mata', rarity: 4, region: 'cerrado',
    bio: 'Gigante peludo que vive no fundo do mato e cuida dos bichos. Só aparece para quem invade a casa dele.' },
  iara: { name: 'Iara', short: 'Iara', cls: 'aguas', el: 'agua', rarity: 5, region: 'rios',
    bio: 'A mãe-d\'água dos rios da Amazônia. O canto dela encanta quem ouve, e o rio obedece a voz dela.' },
  boto_rosa: { name: 'Boto-cor-de-rosa', short: 'Boto', cls: 'trapaceiro', el: 'lua', rarity: 5, region: 'rios',
    bio: 'Nas noites de festa, sai do rio de chapéu branco, dança a noite inteira e some antes de o dia nascer.' },
  curupira: { name: 'Curupira', short: 'Curupira', cls: 'protetor', el: 'mata', rarity: 5, region: 'rios',
    bio: 'Cabelo de fogo e pés virados para trás: quem segue as pegadas dele anda para o lado errado. Guarda a floresta inteira.' },
  jaci: { name: 'Jaci', short: 'Jaci', cls: 'aguas', el: 'lua', rarity: 5, region: 'rios',
    bio: 'A Lua na tradição tupi, que cuida da noite, das plantas e das águas. Foi ela que transformou Naiá em vitória-régia.' },
  matinta: { name: 'Matinta Perera', short: 'Matinta', cls: 'bruxa', el: 'lua', rarity: 4, region: 'rios',
    bio: 'Velha que vira pássaro à noite e assobia no telhado. Quem promete fumo e café para ela fica em paz.' },
  naia: { name: 'Naiá, a Vitória-régia', short: 'Naiá', cls: 'aguas', el: 'agua', rarity: 4, region: 'rios',
    bio: 'Moça que quis tocar a Lua no reflexo do rio e virou a maior flor das águas. Brilha nas noites de lua cheia.' },
  uirapuru: { name: 'Uirapuru', short: 'Uirapuru', cls: 'brincante', el: 'sol', rarity: 4, region: 'rios',
    bio: 'Pássaro encantado da Amazônia: quando canta, a floresta inteira para para ouvir, e quem ouve tem sorte.' },
  saci: { name: 'Saci-Pererê', short: 'Saci', cls: 'trapaceiro', el: 'fogo', rarity: 5, region: 'metropole',
    bio: 'Uma perna só, gorro vermelho e cachimbo. Vem no redemoinho, esconde as coisas e dá nó em tudo. Se tirar o gorro dele, ele te deve um desejo.' },
  cuca: { name: 'Cuca', short: 'Cuca', cls: 'bruxa', el: 'agua', rarity: 5, region: 'metropole',
    bio: 'A bruxa velha das cantigas de ninar, que dorme uma noite a cada sete anos. Ninguém faz feitiço como ela.' },
  ogum: { name: 'Ogum', short: 'Ogum', cls: 'guardiao', el: 'mata', rarity: 5, region: 'metropole',
    bio: 'Orixá guerreiro, senhor do ferro e dos caminhos. Abre a estrada com a espada para quem vem atrás.' },
  iansa: { name: 'Iansã', short: 'Iansã', cls: 'trapaceiro', el: 'lua', rarity: 5, region: 'metropole',
    bio: 'Orixá dos ventos e das tempestades, guerreira que não tem medo de nada. Onde ela passa, o vento muda.' },
  boitata: { name: 'Boitatá', short: 'Boitatá', cls: 'fogo', el: 'fogo', rarity: 5, region: 'pampa',
    bio: 'A cobra de fogo de olhos enormes que protege os campos. Quem põe fogo no mato para fazer mal encontra ela.' },
  oxum: { name: 'Oxum', short: 'Oxum', cls: 'aguas', el: 'sol', rarity: 5, region: 'pampa',
    bio: 'Orixá das águas doces, do ouro e do amor. Cultuada no Batuque gaúcho e em todo o Brasil, cuida com carinho e protege com firmeza.' },
  tupa: { name: 'Tupã', short: 'Tupã', cls: 'fogo', el: 'agua', rarity: 5, region: 'pampa',
    bio: 'O trovão na tradição tupi-guarani. A voz dele é a tempestade que chega pelo campo e traz a chuva.' },
  gralha: { name: 'Gralha-azul', short: 'Gralha', cls: 'protetor', el: 'mata', rarity: 4, region: 'pampa',
    bio: 'Ave que enterra pinhões para depois e acaba plantando as florestas de araucária do Sul. Quem mata uma gralha-azul tem azar.' },
  jaci_jatere: { name: 'Jaci Jaterê', short: 'Jaci Jaterê', cls: 'trapaceiro', el: 'sol', rarity: 4, region: 'pampa',
    bio: 'Menino guarani de cabelo dourado e varinha mágica, primo do Saci. Aparece na hora da sesta e some quando perde a varinha.' },
  // Edição limitada (homenagem do criador do jogo)
  ravenna: { name: 'Ravenna, a Bruxa da Ilha', short: 'Ravenna', cls: 'bruxa', el: 'lua', rarity: 5, region: 'pampa', limited: true, power: 1.25,
    bio: 'A bruxa mais poderosa da Ilha da Magia. Voa em noite de lua cheia e nenhuma assombração do Brasil ousa cruzar o caminho dela.' },
  tropeira: { name: 'Tropeira Ana', short: 'Ana', cls: 'mateiro', el: 'lua', rarity: 3, region: 'pampa',
    bio: 'Guia tropa de mula pelos caminhos da serra e sabe onde cada perigo se esconde.' },
};

export const STARTER_HEROES = ['ze_gibao', 'toinha', 'benedita'];

export function heroStats(heroKey, level, stars = HEROES[heroKey].rarity, awaken = 0) {
  const h = HEROES[heroKey];
  const c = CLASSES[h.cls];
  const r = STAR_MULT[stars] * (1 + AWAKEN_STAT * awaken) * (1 + NATURAL_BONUS * (h.rarity - 3)) * (h.power || 1);
  const lv = 1 + 0.09 * (level - 1);
  return {
    hp:  Math.round(c.hp * r * lv),
    atk: Math.round(c.atk * r * lv),
    def: Math.round(c.def * r * lv),
    spd: c.spd + Math.floor((stars - 3) * 3),
  };
}

export function xpToNext(level) {
  return Math.round(60 * Math.pow(level, 1.6));
}

// ---------- Mundo: regiões e campanha ----------
// Numeração contínua de estágios. O Sertão tem 3 mapas (1–30); cada região nova tem 1 mapa de 10 estágios.
export const REGIONS = [
  { id: 'sertao',    name: 'Sertão',             macro: 'Nordeste',     from: 1,  to: 30 },
  { id: 'cerrado',   name: 'Cerrado e Chapadas', macro: 'Centro-Oeste', from: 31, to: 40 },
  { id: 'rios',      name: 'Rios e Várzeas',     macro: 'Norte',        from: 41, to: 50 },
  { id: 'metropole', name: 'Metrópole',          macro: 'Sudeste',      from: 51, to: 60 },
  { id: 'pampa',     name: 'Pampa',              macro: 'Sul',          from: 61, to: 70 },
  // Expansões: abrem com um herói ascendido (7★). home = região de cultura e de heróis.
  { id: 'pantanal',  name: 'Pantanal',           macro: 'Centro-Oeste', from: 71, to: 80, expansion: true, home: 'cerrado' },
];

export const MAPS = [
  { id: 1, region: 'sertao',    name: 'Caatinga',             from: 1,  to: 10 },
  { id: 2, region: 'sertao',    name: 'Serra do Sertão',      from: 11, to: 20 },
  { id: 3, region: 'sertao',    name: 'Feira da Meia-Noite',  from: 21, to: 30 },
  { id: 4, region: 'cerrado',   name: 'Veredas e Chapadas',   from: 31, to: 40 },
  { id: 5, region: 'rios',      name: 'Rio e Igapó',          from: 41, to: 50 },
  { id: 6, region: 'metropole', name: 'Centro e Quebrada',    from: 51, to: 60 },
  { id: 7, region: 'pampa',     name: 'Coxilhas do Pampa',    from: 61, to: 70 },
  { id: 8, region: 'pantanal',  name: 'Corixos do Pantanal',  from: 71, to: 80 },
];

export const MOBS = {
  // Sertão
  calango:   { name: 'Calango Brabo',     el: 'mata', hp: 520, atk: 55, def: 30, spd: 95,  region: 'sertao' },
  carcara:   { name: 'Carcará',           el: 'sol',  hp: 440, atk: 70, def: 25, spd: 120, region: 'sertao' },
  cascavel:  { name: 'Cascavel',          el: 'fogo', hp: 480, atk: 65, def: 35, spd: 105, region: 'sertao' },
  assombro:  { name: 'Assombração da Estrada', el: 'lua', hp: 560, atk: 62, def: 40, spd: 100, region: 'sertao' },
  bode:      { name: 'Bode Assombrado',   el: 'agua', hp: 650, atk: 58, def: 45, spd: 90,  region: 'sertao' },
  papa_figo: { name: 'Papa-Figo',         el: 'lua',  hp: 560, atk: 64, def: 36, spd: 104, region: 'sertao' },
  mula:      { name: 'Mula sem Cabeça',   el: 'fogo', hp: 620, atk: 66, def: 40, spd: 112, region: 'sertao' },
  // Cerrado e Chapadas
  ema:       { name: 'Ema Brava',         el: 'sol',  hp: 520, atk: 64, def: 32, spd: 118, region: 'cerrado' },
  cupinzeiro:{ name: 'Cupinzeiro Vivo',   el: 'mata', hp: 720, atk: 52, def: 55, spd: 85,  region: 'cerrado' },
  seriema:   { name: 'Seriema',           el: 'fogo', hp: 470, atk: 70, def: 30, spd: 112, region: 'cerrado' },
  vereda:    { name: 'Assombração da Vereda', el: 'lua', hp: 560, atk: 63, def: 40, spd: 100, region: 'cerrado' },
  romaozinho:{ name: 'Romãozinho',        el: 'fogo', hp: 450, atk: 66, def: 30, spd: 125, region: 'cerrado' },
  minhocao:  { name: 'Minhocão',          el: 'agua', hp: 860, atk: 60, def: 60, spd: 80,  region: 'cerrado' },
  arranca:   { name: 'Arranca-Línguas',   el: 'lua',  hp: 580, atk: 68, def: 38, spd: 106, region: 'cerrado' },
  // Rios e Várzeas
  piranha:   { name: 'Piranha-preta',     el: 'agua', hp: 430, atk: 72, def: 25, spd: 122, region: 'rios' },
  jacare:    { name: 'Jacaré-açu',        el: 'mata', hp: 760, atk: 60, def: 55, spd: 85,  region: 'rios' },
  poraque:   { name: 'Poraquê',           el: 'sol',  hp: 500, atk: 68, def: 32, spd: 105, region: 'rios' },
  boto:      { name: 'Visagem do Igarapé', el: 'lua',  hp: 560, atk: 60, def: 40, spd: 110, region: 'rios' },
  mapinguari:{ name: 'Mapinguari',        el: 'mata', hp: 880, atk: 66, def: 58, spd: 80,  region: 'rios' },
  // Metrópole
  pombo:     { name: 'Pombo do Centro',   el: 'sol',  hp: 420, atk: 64, def: 25, spd: 124, region: 'metropole' },
  rato:      { name: 'Rato de Bueiro',    el: 'agua', hp: 500, atk: 66, def: 30, spd: 115, region: 'metropole' },
  metro:     { name: 'Assombração do Metrô', el: 'lua', hp: 600, atk: 64, def: 42, spd: 100, region: 'metropole' },
  onibus:    { name: 'Ônibus Assombrado', el: 'fogo', hp: 820, atk: 58, def: 60, spd: 80,  region: 'metropole' },
  homem_saco:{ name: 'Homem do Saco',     el: 'lua',  hp: 640, atk: 64, def: 44, spd: 98,  region: 'metropole' },
  pisadeira: { name: 'Pisadeira',         el: 'agua', hp: 560, atk: 66, def: 36, spd: 108, region: 'metropole' },
  // Pampa
  queroquero:{ name: 'Quero-quero Brabo', el: 'sol',  hp: 440, atk: 70, def: 26, spd: 124, region: 'pampa' },
  graxaim:   { name: 'Graxaim',           el: 'mata', hp: 520, atk: 66, def: 34, spd: 112, region: 'pampa' },
  touro:     { name: 'Touro Xucro',       el: 'fogo', hp: 820, atk: 62, def: 58, spd: 82,  region: 'pampa' },
  minuano:   { name: 'Vento Minuano',     el: 'agua', hp: 540, atk: 64, def: 38, spd: 118, region: 'pampa' },
  aho_aho:   { name: 'Ahó-Ahó',           el: 'mata', hp: 760, atk: 64, def: 50, spd: 90,  region: 'pampa' },
  // Pantanal (expansão)
  sucuri:    { name: 'Sucuri',            el: 'agua', hp: 820, atk: 64, def: 52, spd: 86,  region: 'pantanal' },
  queixada:  { name: 'Bando de Queixadas', el: 'mata', hp: 600, atk: 68, def: 40, spd: 110, region: 'pantanal' },
  jacare_pantanal: { name: 'Jacaré-do-Pantanal', el: 'agua', hp: 720, atk: 62, def: 54, spd: 88, region: 'pantanal' },
  piranha_vermelha: { name: 'Piranha-vermelha', el: 'fogo', hp: 440, atk: 74, def: 26, spd: 124, region: 'pantanal' },
};

// guardian: true = guardiã da natureza ou encantada; a luta é uma "prova", não uma caçada.
export const BOSSES = {
  10: { key: 'cabra_cabriola', name: 'Cabra Cabriola', el: 'fogo', hp: 3200, atk: 95,  def: 55, spd: 105, boss: true },
  20: { key: 'corpo_seco',     name: 'Corpo-Seco',     el: 'mata', hp: 3800, atk: 105, def: 70, spd: 100, boss: true },
  30: { key: 'lobisomem',      name: 'Lobisomem',      el: 'lua',  hp: 4600, atk: 120, def: 80, spd: 118, boss: true },
  40: { key: 'pe_de_garrafa',  name: 'Pé de Garrafa',  el: 'mata', hp: 4600, atk: 120, def: 80, spd: 110, boss: true },
  50: { key: 'cobra_grande',   name: 'Cobra Grande',   el: 'agua', hp: 5000, atk: 115, def: 85, spd: 100, boss: true, guardian: true },
  60: { key: 'loira',          name: 'Loira do Banheiro', el: 'lua', hp: 4600, atk: 125, def: 75, spd: 120, boss: true },
  70: { key: 'teiniagua',      name: 'Teiniaguá',      el: 'fogo', hp: 5000, atk: 125, def: 80, spd: 115, boss: true, guardian: true },
  80: { key: 'minhocao_pari',  name: 'Minhocão do Pari', el: 'agua', hp: 5600, atk: 120, def: 90, spd: 95, boss: true },
};
export const MAX_STAGE = 80;

export function regionOf(n) { return REGIONS.find(r => n >= r.from && n <= r.to); }

// Até o estágio 30 a curva é a do Sertão; depois cresce mais devagar,
// calibrada para um time no máximo (nível, refino +20, patuás +12) vencer o estágio 70.
export let LATE_GROWTH = 14.83; // quanto o estágio 70 é mais forte que o 30 (calibrado por scripts/calibrate.mjs)
export function _setLateGrowthForCalibration(v) { LATE_GROWTH = v; }
// Expansões (depois do 70): cada 10 estágios ficam EXP_GROWTH vezes mais fortes,
// calibrado para um time ascendido (7★, nível 50) vencer o estágio 80 (scripts/calibrate.mjs).
export let EXP_GROWTH = 1.563;
export function _setExpGrowthForCalibration(v) { EXP_GROWTH = v; }
// Curva original sem o limite do 70 (a Serra do Roncador continua nela, para não mudar a temporada).
export function lateScale(n) {
  if (n <= 30) return Math.pow(1 + 0.1 * (n - 1), 1.95);
  return Math.pow(1 + 0.1 * 29, 1.95) * Math.pow(LATE_GROWTH, (n - 30) / 40);
}
export function stageScale(n) {
  if (n <= 30) return Math.pow(1 + 0.1 * (n - 1), 1.95);
  const late = Math.pow(1 + 0.1 * 29, 1.95) * Math.pow(LATE_GROWTH, (Math.min(n, 70) - 30) / 40);
  return n <= 70 ? late : late * Math.pow(EXP_GROWTH, (n - 70) / 10);
}

export function mobsOf(region) { return Object.keys(MOBS).filter(k => MOBS[k].region === region); }

// Masmorra: o andar 1 equivale ao estágio `from`, o andar 10 ao estágio `to`, com um guardião no meio.
export function dungeonEnemies(d, floor) {
  const eq = d.from + ((d.to - d.from) * (floor - 1)) / 9;
  const s = stageScale(eq);
  const mobs = d.mobs.map(k => scaleMob({ ...MOBS[k], key: k, el: d.el }, s * 1.15));
  const guardian = scaleMob({ key: null, name: d.guardian, el: d.el, hp: 1900, atk: 85, def: 50, spd: 104, boss: true }, s * 0.75);
  return [mobs[0], guardian, mobs[1]];
}

export function stageInfo(n) {
  const map = MAPS.find(m => n >= m.from && n <= m.to);
  const region = regionOf(n);
  const scale = stageScale(n);
  const pool = mobsOf(region.id);
  let enemies;
  if (BOSSES[n]) {
    const b = BOSSES[n];
    // dois inimigos da própria região acompanham o chefe
    const escort = region.id === 'sertao' ? ['assombro', 'carcara'] : pool.slice(-2);
    // chefes das regiões novas um pouco mais leves: a curva já sobe mais rápido depois do 30
    const bm = n <= 30 ? 0.55 : 0.32, em = n <= 30 ? 0.8 : 0.6;
    enemies = [scaleMob(b, scale * bm), ...escort.map(k => scaleMob({ ...MOBS[k], key: k }, scale * em))];
  } else {
    const count = n < 4 ? 2 : n < 12 ? 3 : 4;
    enemies = [];
    for (let i = 0; i < count; i++) {
      const key = pool[(n * 7 + i * 3) % pool.length];
      enemies.push(scaleMob({ ...MOBS[key], key }, scale));
    }
  }
  const late = Math.max(0, n - 30);
  return {
    n, map: map.name, region: region.id, regionName: region.name, boss: !!BOSSES[n], guardian: !!BOSSES[n]?.guardian,
    enemies,
    // ganhos por minuto quando a party farma aqui
    rate: {
      gold: Math.round(12 * Math.pow(1.11, Math.min(n, 30) - 1) * Math.pow(1.035, late)),
      xp: Math.round(10 * Math.pow(1.12, Math.min(n, 30) - 1) * Math.pow(1.05, late)),
      minerio: +(0.15 + 0.02 * n).toFixed(2),
      fitas: +((1 + Math.floor(n / 10)) / 60).toFixed(4), // por minuto: 1 + estágio/10 por hora
    },
    firstClear: { patacas: BOSSES[n] ? 300 : 30, gold: Math.round(150 * scale) },
  };
}

export function scaleMob(m, s) {
  return { key: m.key, name: m.name, el: m.el, boss: !!m.boss, guardian: !!m.guardian,
    hp: Math.round(m.hp * s * 1.5), atk: Math.round(m.atk * Math.pow(s, 0.75) * 1.3), def: Math.round(m.def * Math.sqrt(s)), spd: m.spd };
}

// ---------- Gacha ----------
export const SUMMON_COST = 100;      // patacas por invocação
export const SUMMON10_COST = 900;    // 10 por 9
export const NOVATO_COST = 50;       // banner de novato: preço reduzido
export const NOVATO_LIMIT = 30;
export const RATES = { 5: 0.02, 4: 0.10, 3: 0.88 };
export const PITY_5 = 70;
export const STARTING_PATACAS = 1500;
export const OFFLINE_CAP_MS = 12 * 60 * 60 * 1000;
