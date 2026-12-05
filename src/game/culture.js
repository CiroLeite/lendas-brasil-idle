// Cultura de cada região: lugares, festas, comidas, música, dança, artes e jeito de falar.
// Também o calendário de festas, que vira eventos com bônus no jogo.
import { dayKey } from './routine.js';

export const CULTURE = {
  sertao: {
    states: 'Interior do Nordeste, do Maranhão à Bahia',
    intro: 'Terra seca e gente forte. A caatinga parece morta na seca e vira verde em poucos dias de chuva. É a terra do vaqueiro de gibão, do repente, do cordel e da maior festa do ano: o São João.',
    places: [
      { name: 'Caruaru (PE)', desc: 'A feira mais famosa do Nordeste e um dos maiores São João do país. No Alto do Moura, os bonecos de barro do Mestre Vitalino viraram tradição.' },
      { name: 'Juazeiro do Norte (CE)', desc: 'Cidade de romarias e de cordel, com xilogravuras vendidas nas feiras.' },
      { name: 'Serra da Capivara (PI)', desc: 'Pinturas nas pedras feitas há milhares de anos pelos primeiros povos do Brasil.' },
      { name: 'Rio São Francisco', desc: 'O Velho Chico: atravessa o sertão levando água, peixe e as carrancas na proa dos barcos.' },
      { name: 'São Luís (MA)', desc: 'Casarões de azulejo e o Bumba-meu-boi de vários sotaques: matraca, zabumba, orquestra.' },
    ],
    festas: ['São João (junho): fogueira, quadrilha, forró e milho', 'Bumba-meu-boi (junho a agosto, Maranhão)', 'Festa de Iemanjá (2 de fevereiro, Salvador)', 'Cantorias de viola e pegas de repente'],
    comidas: ['Baião de dois', 'Carne de sol com macaxeira', 'Cuscuz', 'Tapioca', 'Rapadura', 'Umbu', 'Pamonha e canjica do São João'],
    musica: ['Forró pé-de-serra (sanfona, zabumba e triângulo)', 'Baião e xote', 'Repente e cantoria', 'Aboio dos vaqueiros', 'Coco de roda'],
    danca: ['Quadrilha', 'Xaxado', 'Coco', 'Ciranda'],
    artes: ['Literatura de cordel e xilogravura', 'Renda de bilro', 'Bonecos de barro', 'Carrancas do São Francisco'],
    fala: ['"Oxente!"', '"Arretado"', '"Vixe!"', '"Cabra da peste"'],
  },
  cerrado: {
    states: 'Goiás, Mato Grosso, Mato Grosso do Sul, Distrito Federal, Tocantins e o oeste de Minas',
    intro: 'O coração do Brasil: savana de árvores tortas, ipês amarelos, chapadas de pedra e o Pantanal alagado. Onde a viola caipira e o sertanejo raiz nasceram, e onde as festas misturam fé, cavalos e fogos.',
    places: [
      { name: 'Chapada dos Veadeiros (GO)', desc: 'Cachoeiras, cristais e o Vale da Lua, com pedras moldadas pela água.' },
      { name: 'Pirenópolis (GO)', desc: 'Cidade do ouro antigo onde acontecem as Cavalhadas, com mouros e cristãos mascarados a cavalo.' },
      { name: 'Pantanal (MT/MS)', desc: 'A maior planície alagada do mundo: onças, tuiuiús e boiadas atravessando a água.' },
      { name: 'Jalapão (TO)', desc: 'Dunas laranjas e fervedouros onde ninguém afunda, e o capim dourado que vira artesanato.' },
      { name: 'Chapada dos Guimarães (MT)', desc: 'Paredões vermelhos e o centro geodésico da América do Sul.' },
    ],
    festas: ['Cavalhadas e Festa do Divino (maio/junho)', 'Folia de Reis (dezembro e janeiro)', 'Romaria do Divino Pai Eterno (Trindade, GO)', 'Festas de peão e rodeio'],
    comidas: ['Arroz com pequi', 'Galinhada', 'Empadão goiano', 'Pamonha', 'Chipa e sopa paraguaia (MS)', 'Peixe do Pantanal'],
    musica: ['Moda de viola', 'Catira', 'Cururu e siriri (MT)', 'Chamamé (MS)', 'Sertanejo raiz'],
    danca: ['Catira', 'Siriri', 'Cururu', 'Chamamé'],
    artes: ['Capim dourado do Jalapão', 'Máscaras das Cavalhadas', 'Viola de cocho (MT)'],
    fala: ['"Uai"', '"Trem" para qualquer coisa', '"Ocê"', '"Nó!"'],
  },
  pantanal: {
    states: 'Mato Grosso e Mato Grosso do Sul',
    intro: 'Metade do ano é cheia e metade é seca. Na cheia, as fazendas viram ilhas e a boiada atravessa a água guiada pelo berrante; na seca, os bichos se juntam nas baías e o Pantanal mostra a maior concentração de fauna das Américas.',
    places: [
      { name: 'Estrada Parque Transpantaneira (MT)', desc: 'Estrada de terra com mais de cem pontes de madeira, onde se vê jacaré, capivara e tuiuiú da janela.' },
      { name: 'Porto Jofre (MT)', desc: 'Na beira do rio Cuiabá, um dos lugares do mundo onde mais se vê onça-pintada.' },
      { name: 'Corumbá (MS)', desc: 'Cidade na barranca do rio Paraguai, porta de entrada do Pantanal sul e do Carnaval pantaneiro.' },
      { name: 'Bonito (MS)', desc: 'Rios de água tão transparente que parecem aquário, grutas e o Abismo Anhumas.' },
      { name: 'Cuiabá (MT)', desc: 'Capital quente onde nasceram o siriri, o cururu e a lenda do Minhocão do Pari.' },
    ],
    festas: ['Festa de São Benedito (Cuiabá, julho)', 'Banho de São João (Corumbá, 23 e 24 de junho)', 'Festival América do Sul (Corumbá)', 'Comitivas e queima do alho nas fazendas'],
    comidas: ['Arroz carreteiro', 'Pacu assado', 'Caldo de piranha', 'Maria-isabel', 'Furrundu', 'Tereré gelado'],
    musica: ['Toque do berrante', 'Viola de cocho', 'Cururu', 'Chamamé', 'Polca paraguaia'],
    danca: ['Siriri', 'Cururu', 'Chamamé'],
    artes: ['Viola de cocho, entalhada num tronco só', 'Couro trançado das comitivas', 'Cerâmica do povo Kadiwéu'],
    fala: ['"Tchá por Deus!" (espanto cuiabano)', '"Ixi"', '"Pô-pô-pô!"', '"Ocê" e "uai" da comitiva'],
  },
  rios: {
    states: 'Amazonas, Pará, Acre, Rondônia, Roraima, Amapá e o norte do Tocantins',
    intro: 'A floresta e os rios que parecem mar. A vida segue a cheia e a vazante, o barco é o ônibus e as lendas indígenas e caboclas estão em cada curva do rio.',
    places: [
      { name: 'Encontro das Águas (AM)', desc: 'O Rio Negro e o Solimões correm lado a lado por quilômetros sem se misturar.' },
      { name: 'Parintins (AM)', desc: 'Ilha que se divide entre o boi vermelho e o boi azul no maior festival de boi-bumbá do mundo.' },
      { name: 'Belém (PA)', desc: 'O mercado Ver-o-Peso, o açaí de verdade e o Círio de Nazaré, uma das maiores procissões do mundo.' },
      { name: 'Ilha de Marajó (PA)', desc: 'Búfalos nas ruas, cerâmica marajoara e o carimbó na beira da praia de rio.' },
      { name: 'Alter do Chão (PA)', desc: 'Praias de areia branca no rio Tapajós e a festa do Sairé.' },
    ],
    festas: ['Festival de Parintins (fim de junho)', 'Círio de Nazaré (outubro, Belém)', 'Sairé (setembro, Alter do Chão)', 'Rodas de carimbó'],
    comidas: ['Tacacá', 'Pato no tucupi', 'Maniçoba', 'Açaí com peixe frito', 'Tambaqui e pirarucu', 'Cupuaçu e bacuri'],
    musica: ['Carimbó', 'Toadas de boi-bumbá', 'Guitarrada', 'Tecnobrega', 'Lundu marajoara'],
    danca: ['Carimbó', 'Siriá', 'Dança do boi'],
    artes: ['Cerâmica marajoara', 'Grafismos indígenas', 'Cuias pintadas de Santarém'],
    fala: ['"Égua!"', '"Mana" e "mano"', '"Pai d\'égua" (muito bom)'],
  },
  metropole: {
    states: 'São Paulo, Rio de Janeiro, Minas Gerais e Espírito Santo',
    intro: 'Cidades enormes e interior caipira lado a lado. Do barroco de Ouro Preto às batalhas de rima da periferia, do samba de roda no quintal ao Carnaval na avenida.',
    places: [
      { name: 'Ouro Preto (MG)', desc: 'Igrejas barrocas, ladeiras de pedra e as histórias do ciclo do ouro.' },
      { name: 'Lapa e Pedra do Sal (RJ)', desc: 'Berço do samba carioca, com rodas de samba e capoeira debaixo dos arcos.' },
      { name: 'Centro de São Paulo', desc: 'Metrô lotado, prédios grafitados e batalhas de rima nas praças.' },
      { name: 'Vitória (ES)', desc: 'As bandas de congo e as panelas de barro das paneleiras de Goiabeiras.' },
      { name: 'Interior caipira (SP/MG)', desc: 'Festas juninas de roça, moda de viola e o Saci correndo nos canaviais.' },
    ],
    festas: ['Carnaval (escolas de samba e blocos de rua)', 'Réveillon na praia, com flores para Iemanjá', 'Congado e Folia de Reis (MG)', 'Dia do Saci (31 de outubro)'],
    comidas: ['Feijoada', 'Pão de queijo', 'Moqueca capixaba', 'Virado à paulista', 'Pastel de feira', 'Coxinha', 'Tutu de feijão'],
    musica: ['Samba e choro', 'Bossa nova', 'Funk carioca', 'Rap e slam', 'Congado', 'Música caipira'],
    danca: ['Samba no pé', 'Passinho', 'Jongo', 'Congada'],
    artes: ['Grafite e pichação como arte de rua', 'Barroco mineiro', 'Panelas de barro capixabas'],
    fala: ['"Mano" e "meu"', '"Uai, sô"', '"Caraca!"', '"Firmeza"'],
  },
  pampa: {
    states: 'Rio Grande do Sul, Santa Catarina e Paraná',
    intro: 'Campos abertos a perder de vista, coxilhas, araucárias, vento Minuano e chimarrão. Gaúchos, povos guaranis, imigrantes e a Ilha da Magia: o Sul tem lendas de fogo, de bruxas e de tesouros escondidos.',
    places: [
      { name: 'São Miguel das Missões (RS)', desc: 'Ruínas das reduções guaranis, onde nasceram muitas lendas do Sul.' },
      { name: 'Ilha de Santa Catarina (SC)', desc: 'A Ilha da Magia: renda de bilro, pesca da tainha e as histórias de bruxas dos pescadores.' },
      { name: 'Cerro do Jarau (RS)', desc: 'Onde fica a Salamanca, a caverna encantada da Teiniaguá.' },
      { name: 'Campos de Cima da Serra (RS)', desc: 'Cânions, geada no inverno e fazendas de gado nos campos altos.' },
      { name: 'Cataratas do Iguaçu (PR)', desc: 'Centenas de quedas d\'água na fronteira, com lendas guaranis sobre a sua origem.' },
    ],
    festas: ['Semana Farroupilha (setembro)', 'Fandangos nos CTGs', 'Boi de Mamão (SC)', 'Festa da Uva e festas da colheita', 'Batuque gaúcho'],
    comidas: ['Churrasco de chão', 'Chimarrão', 'Arroz carreteiro', 'Pinhão', 'Barreado (PR)', 'Sequência de camarão (SC)', 'Cuca, o bolo de farofa'],
    musica: ['Vaneira e vanerão', 'Milonga', 'Chamamé', 'Música nativista', 'Gaita de oito baixos'],
    danca: ['Chula', 'Pezinho', 'Chimarrita', 'Vanerão'],
    artes: ['Renda de bilro da Ilha', 'Cuias e bombas de chimarrão', 'Artesanato em couro'],
    fala: ['"Bah!"', '"Tchê"', '"Barbaridade!"', '"Guri" e "guria"'],
  },
};

// ---------- Calendário de festas ----------
// Datas no horário de Brasília. Festas móveis (Carnaval, Pentecostes) são calculadas pela Páscoa.
function easter(y) { // algoritmo anônimo gregoriano
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(y, month - 1, day);
}
const D = 86400000;
const ymd = t => new Date(t).toISOString().slice(0, 10);
const fixed = (m1, d1, m2, d2) => y => [`${y}-${m1}-${d1}`, `${y}-${m2}-${d2}`];
const fromEaster = (a, b) => y => [ymd(easter(y) + a * D), ymd(easter(y) + b * D)];

// bonus: idle (ouro, XP e Fitas) quando a party farma na região da festa (ou em qualquer região, se nacional).
// featured: heróis com chance dobrada dentro da raridade deles na Invocação.
export const FESTAS = [
  { id: 'carnaval', name: 'Carnaval', region: null, when: fromEaster(-51, -46), bonus: 0.3,
    desc: 'O Brasil inteiro na rua: escolas de samba, blocos, frevo, maracatu e axé. Idle rende 30% a mais em todas as regiões.',
    featured: ['porta_bandeira', 'caboclo', 'velha_guarda', 'muralista'] },
  { id: 'iemanja', name: 'Festa de Iemanjá', region: 'sertao', when: fixed('01', '31', '02', '03'), bonus: 0.5,
    desc: 'No 2 de fevereiro, Salvador leva flores e presentes ao mar. Idle no Sertão rende 50% a mais.',
    featured: ['iemanja', 'oxum', 'severina'] },
  { id: 'divino', name: 'Cavalhadas e Festa do Divino', region: 'cerrado', when: fromEaster(46, 52), bonus: 0.5,
    desc: 'Em Pirenópolis, cavaleiros mascarados encenam a batalha de mouros e cristãos. Idle no Cerrado rende 50% a mais.',
    featured: ['mae_ouro', 'folia', 'catireiro', 'oxossi'] },
  { id: 'sao_joao', name: 'São João', region: 'sertao', when: fixed('06', '01', '06', '30'), bonus: 0.5,
    desc: 'Fogueira, quadrilha, forró e milho em todo o Nordeste; no Maranhão, o Bumba-meu-boi toma as ruas. Idle no Sertão rende 50% a mais.',
    featured: ['boi', 'fulozinha', 'toinha', 'caipora'] },
  { id: 'parintins', name: 'Festival de Parintins', region: 'rios', when: fixed('06', '24', '07', '02'), bonus: 0.5,
    desc: 'A ilha se divide entre os dois bois-bumbás e a floresta inteira canta toadas. Idle em Rios e Várzeas rende 50% a mais.',
    featured: ['boto_rosa', 'iara', 'toada', 'curupira'] },
  { id: 'folclore', name: 'Dia do Folclore', region: null, when: fixed('08', '18', '08', '24'), bonus: 0.3,
    desc: '22 de agosto: dia de lembrar as lendas do Brasil inteiro. Idle rende 30% a mais em todas as regiões.',
    featured: ['saci', 'curupira', 'cuca', 'boitata', 'iara', 'mae_ouro'] },
  { id: 'farroupilha', name: 'Semana Farroupilha', region: 'pampa', when: fixed('09', '14', '09', '20'), bonus: 0.5,
    desc: 'Acampamentos, fandango, churrasco e cavalgadas pelo Rio Grande do Sul. Idle no Pampa rende 50% a mais.',
    featured: ['lanceiro', 'payador', 'gaiteiro', 'boitata'] },
  { id: 'cirio', name: 'Círio de Nazaré', region: 'rios', when: y => { // segundo domingo de outubro
      const first = new Date(Date.UTC(y, 9, 1)); const sun = 1 + ((7 - first.getUTCDay()) % 7) + 7;
      return [ymd(Date.UTC(y, 9, sun - 3)), ymd(Date.UTC(y, 9, sun + 1))];
    }, bonus: 0.5,
    desc: 'Belém se enche de gente, de flores e de comida típica. Idle em Rios e Várzeas rende 50% a mais.',
    featured: ['naia', 'uirapuru', 'jaci', 'raimundo'] },
  { id: 'saci', name: 'Dia do Saci', region: 'metropole', when: fixed('10', '28', '11', '03'), bonus: 0.5,
    desc: '31 de outubro é o Dia do Saci, celebrado com as lendas brasileiras. Idle na Metrópole rende 50% a mais.',
    featured: ['saci', 'jaci_jatere', 'cuca'] },
  { id: 'santa_barbara', name: 'Festa de Santa Bárbara e Iansã', region: 'sertao', when: fixed('12', '01', '12', '06'), bonus: 0.5,
    desc: 'Em 4 de dezembro, Salvador se veste de vermelho e branco e celebra Santa Bárbara e Iansã, juntas no sincretismo baiano. Idle no Sertão rende 50% a mais.',
    featured: ['iansa', 'xango', 'ogum'] },
  { id: 'reis', name: 'Folia de Reis', region: 'cerrado', when: y => [`${y}-12-24`, `${y + 1}-01-06`], bonus: 0.5,
    desc: 'Do Natal ao Dia de Reis, as folias cantam de casa em casa pelo interior. Idle no Cerrado rende 50% a mais.',
    featured: ['folia', 'violeiro', 'lurdinha'] },
];

// Festas ativas agora (considera o ano anterior para festas que viram o ano).
export function activeFestas(now) {
  const today = dayKey(now), y = Number(today.slice(0, 4));
  const out = [];
  for (const f of FESTAS) {
    for (const yy of [y - 1, y]) {
      const [a, b] = f.when(yy);
      if (today >= a && today <= b) { out.push({ ...f, from: a, to: b }); break; }
    }
  }
  return out;
}

export function nextFesta(now) {
  const today = dayKey(now), y = Number(today.slice(0, 4));
  let best = null;
  for (const f of FESTAS) for (const yy of [y, y + 1]) {
    const [a, b] = f.when(yy);
    if (a > today && (!best || a < best.from)) best = { ...f, from: a, to: b };
  }
  return best;
}

// Multiplicador do idle para uma região, somando as festas ativas que valem para ela.
export function festaIdleBonus(region, now) {
  return activeFestas(now).filter(f => !f.region || f.region === region).reduce((s, f) => s + f.bonus, 0);
}

export function festaFeatured(now) {
  return [...new Set(activeFestas(now).flatMap(f => f.featured))];
}

export const festaView = f => f && ({ id: f.id, name: f.name, region: f.region, desc: f.desc, featured: f.featured, from: f.from, to: f.to });
