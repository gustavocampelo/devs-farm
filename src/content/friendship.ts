export const thresholds = [5, 20, 50, 100] as const;
export const ranks = [
  'Primeiros encontros',
  'Boa companhia',
  'Amizade',
  'Confiança',
  'Amizade de coração',
] as const;
export const friendshipLevel = (points: number) =>
  thresholds.filter((min) => points >= min).length;
export const readyGift = (points: number, opened: number) =>
  friendshipLevel(points) > opened;
export type Interaction = 'talk' | 'play' | 'hug';
type Voice = {
  trait: string;
  invite?: string;
  hello: string[];
  talk: string[];
  story: string[];
  play: string[];
  hug: string[];
  gift: string;
};
const workers: Record<string, Voice> = {
  grow: {
    trait: 'Paciente e curiosa',
    hello: [
      'Brotou mais uma!',
      'Já olhou sob as folhas?',
      'Vamos ver a horta?',
    ],
    talk: [
      'Repara nas joaninhas. Elas patrulham melhor que eu!',
      'Sempre planto uma fileira meio torta. Dá sorte.',
      'Um broto novo antes do café já faz meu dia.',
    ],
    story: [
      'Quando eu era pequena, plantava feijões no algodão.',
      'Minha avó me ensinou a ouvir a chuva nas folhas.',
      'Guardo as primeiras sementes de cada safra num envelope.',
      'Escrevi o nome da nossa fazenda num dos envelopes.',
      'Quero plantar um pomar com você. Daqueles que duram gerações.',
    ],
    play: [
      'Entre os canteiros vale gol?',
      'Quase acertei a couve!',
      'A bola quicou feito uma ervilha!',
    ],
    hug: [
      'Cheiro de terra molhada!',
      'Que bom criar raízes aqui.',
      'Assim até eu floresço.',
    ],
    gift: 'Separei um pouco da minha colheita pra você.',
  },
  fish: {
    trait: 'Sossegado e contador de causos',
    hello: ['Olha a boia!', 'Tem tempo pra um causo?', 'O vento virou!'],
    talk: [
      'O peixe era deste tamanho. A vara que era pequena!',
      'Tem um sapo no lago que só canta quando erro o arremesso.',
      'Pescaria boa é aquela em que a gente esquece as horas.',
    ],
    story: [
      'Aprendi a pescar com uma linha de costura.',
      'Na primeira pescaria fisguei o meu próprio chapéu.',
      'Ainda guardo a primeira boia que meu pai fez.',
      'Você é a única pessoa que sabe do chapéu.',
      'Se um dia eu sumir, procure dois banquinhos à beira do lago. Um é seu.',
    ],
    play: ['Essa veio nadando!', 'Fisguei! Agora pega!', 'Quase caiu no lago!'],
    hug: [
      'Esse abraço vale um troféu!',
      'Hoje a sorte veio em terra firme.',
      'Que maré boa!',
    ],
    gift: 'Trouxe um mimo da minha última pescaria.',
  },
  feed: {
    trait: 'Protetora e brincalhona',
    hello: [
      'Ouviu esse piado?',
      'Já deu carinho hoje?',
      'Vem conhecer a turma!',
    ],
    talk: [
      'O burrinho sabe abrir meu bolso com o focinho.',
      'Se eu assobio duas vezes, até as galinhas vêm ver.',
      'Um coelho dormindo parece um pãozinho com orelhas.',
    ],
    story: [
      'Aprendi a andar seguindo os patinhos.',
      'Quando criança, dei nome a cada galinha do sítio.',
      'A mais valente se chamava Pipoca. Cabia na minha mão!',
      'Até hoje eu assobio a música da Pipoca.',
      'Os bichinhos ficam tranquilos perto de você. É assim que eu sei em quem confiar.',
    ],
    play: [
      'Corre que o cachorro vem!',
      'Pula feito coelho!',
      'Belo salto! Dez patinhas!',
    ],
    hug: [
      'Abraço de urso!',
      'Até o gatinho ia ronronar.',
      'Fica mais um pouquinho?',
    ],
    gift: 'A turma do curral ajudou a escolher!',
  },
  keep: {
    trait: 'Caprichoso e acolhedor',
    hello: ['Já comeu hoje?', 'Sente o cheirinho?', 'O café tá passando!'],
    talk: [
      'Pão bom faz barulho quando a gente aperta a casca.',
      'Sempre conto os pratos duas vezes. Vai que aparece visita!',
      'Minha colher de pau tem mais histórias do que eu.',
    ],
    story: [
      'Minha primeira sopa ficou salgada demais.',
      'Foi a minha irmã que salvou a sopa com duas batatas.',
      'Até hoje deixo uma batata de reserva junto ao fogão.',
      'Escrevi nossa receita no caderno da família.',
      'O melhor tempero desta casa é ter com quem dividir a mesa.',
    ],
    play: [
      'Lá vai a batata quente!',
      'Essa passou raspando na panela!',
      'Se cair, você lava a louça!',
    ],
    hug: [
      'Quentinho como pão novo.',
      'A casa fica alegre com você.',
      'Faz bem parar um pouco.',
    ],
    gift: 'Embrulhei com cuidado. Ainda tá fresquinho!',
  },
  giovanni: {
    trait: 'Vigilante e bem-humorado',
    hello: [
      'Tudo em paz por aí?',
      'Porteira sob controle!',
      'Ouvi passos… Ah, é você!',
    ],
    talk: [
      'Reconheço cada passo daqui. Menos os do gato.',
      'De madrugada a porteira range em dó maior.',
      'Revista de rotina! Tem um sorriso aí no bolso?',
    ],
    story: [
      'Vim de longe com este poncho e uma flauta.',
      'Minha mãe teceu a faixa azul do meu poncho.',
      'O azul me lembra o céu da serra onde cresci.',
      'Às vezes toco flauta na ronda. Achei que só a lua ouvia.',
      'Já não conto os dias pra voltar à serra. Aqui também é casa.',
    ],
    play: [
      'Defendi! Treino de guarda.',
      'Essa passou pela porteira!',
      'Agora é minha vez de atacar!',
    ],
    hug: [
      'Pode baixar a guarda comigo.',
      'Meu poncho dá pra dois!',
      'Que bom ter você por perto.',
    ],
    gift: 'Levei isso comigo na ronda. Agora é seu!',
  },
};
const villagers: Voice[] = [
  {
    trait: 'Coleciona flores',
    invite: 'Posso conhecer seu jardim?',
    hello: [
      'Olha aquela abelha!',
      'Trouxe histórias do pomar!',
      'Vamos ver as flores?',
    ],
    talk: [
      'Tenho um livro inteiro de folhas secas.',
      'Adoro o barulhinho das sementes no bolso.',
      'Queria guardar o cheiro desta manhã num frasco.',
    ],
    story: [
      'Minha primeira flor foi uma margarida.',
      'Deixei uma margarida secando num livro de receitas.',
      'Minha mãe quase misturou as pétalas na massa!',
      'Desde então marco as páginas com flores da estação.',
      'Guardei uma página só para as flores daqui.',
    ],
    play: [
      'Sem pisar nas pétalas!',
      'Girou feito girassol!',
      'Joga alto como o pólen!',
    ],
    hug: [
      'Cheirinho de jardim!',
      'Ganhei um buquê de carinho!',
      'Até a primavera ficou com ciúme.',
    ],
    gift: 'Escolhi a dedo pra você.',
  },
  {
    trait: 'Vive em busca de aventuras',
    invite: 'Tem trilha por aqui? Posso entrar?',
    hello: ['Vamos explorar?', 'Descobri um atalho!', 'Que vista daqui!'],
    talk: [
      'Como será a fazenda vista de cima?',
      'Pela posição do sol, o norte fica… ali?',
      'Quem precisa de mapa quando tem um bom par de botas?',
    ],
    story: [
      'Uma vez segui pegadas até a serra.',
      'As pegadas davam numa gruta.',
      'Lá dentro achei um filhote dormindo.',
      'Carreguei o bichinho de volta no meu chapéu.',
      'Da próxima vez quero você comigo na trilha.',
    ],
    play: ['Até o alto do morro!', 'Vai longe!', 'Aposto uma corrida!'],
    hug: [
      'Melhor parada da viagem.',
      'Que saudade de casa!',
      'Aqui é meu porto seguro.',
    ],
    gift: 'Achei pelo caminho e lembrei de você.',
  },
  {
    trait: 'Inventa receitas',
    invite: 'Podemos trocar receitas?',
    hello: ['Hora do lanche?', 'Tem receita nova?', 'Que cheirinho bom!'],
    talk: [
      'Canela no café. Já experimentou?',
      'Não tem coisa melhor que raspar a panela.',
      'Qual era seu lanche favorito na infância?',
    ],
    story: [
      'Comecei a cozinhar num fogão de barro.',
      'Um dia assei um bolo sem açúcar.',
      'Minha tia cobriu o bolo de geleia.',
      'Virou tradição no meu aniversário!',
      'A fatia com mais geleia agora é sua.',
    ],
    play: ['Bateu como pipoca!', 'Cuidado com o bolo!', 'Joga a laranja!'],
    hug: [
      'Abraço com açúcar!',
      'Doce na medida.',
      'Tão bom quanto um café juntinho.',
    ],
    gift: 'Fiz uma porção extra pra você.',
  },
  {
    trait: 'Observa as estrelas',
    invite: 'Posso ver o céu do seu campo?',
    hello: [
      'Olha lá no alto!',
      'Como vão seus sonhos?',
      'Vi uma estrela cadente!',
    ],
    talk: [
      'Nuvens parecem ilhas flutuantes daqui.',
      'O céu muda de cor num piscar de olhos.',
      'A lua hoje cabe na palma da mão.',
    ],
    story: [
      'Eu contava estrelas antes de dormir.',
      'Inventei uma constelação em forma de regador.',
      'Ela aparece logo depois do pôr do sol.',
      'A estrela da ponta tem o seu nome.',
      'Mesmo longe, é só olhar pra cima pra lembrar de nós.',
    ],
    play: ['Pra órbita!', 'Que cometa veloz!', 'Voltou feito lua!'],
    hug: [
      'Um abraço do tamanho do céu!',
      'Até perdi a conta das estrelas.',
      'Que paz aqui.',
    ],
    gift: 'Abre e faz um pedido.',
  },
  {
    trait: 'Faz amizade com os bichos',
    invite: 'Posso dar uma espiada nos bichinhos?',
    hello: ['Viu aquelas pegadas?', 'Ouvi um assobio!', 'Quem tá piando?'],
    talk: [
      'Os passarinhos já sabem meu horário de almoço.',
      'Acho que entendo um pouco de pato.',
      'Você também conversa com os bichos?',
    ],
    story: [
      'Um pardal me seguia até a escola.',
      'Chamei o pardal de Fubá.',
      'Fubá um dia trouxe um graveto na janela.',
      'Agora tem um ninho inteiro lá.',
      'Ensinei os filhotes a reconhecer seu assobio.',
    ],
    play: ['Pega, pega!', 'Cadê a bolinha?', 'Pulou igual um cabrito!'],
    hug: ['Abraço de asa!', 'Que aconchego.', 'Até o pardal gostou!'],
    gift: 'Trouxe um agrado lá de casa.',
  },
  {
    trait: 'Conserta e inventa coisas',
    invite: 'Posso conhecer suas construções?',
    hello: ['Tudo nos eixos?', 'Tive uma ideia!', 'Que belo telhado!'],
    talk: [
      'Já fiz um apito com um talo de capim.',
      'Um parafuso no bolso sempre acaba sendo útil.',
      'Você também guarda pedacinhos de madeira?',
    ],
    story: [
      'Meu primeiro invento foi um catavento.',
      'Usei as folhas do caderno de matemática.',
      'A professora pediu um pra ela também!',
      'Agora quero fazer um que cante com o vento.',
      'Quero ouvir a primeira nota dele aqui com você.',
    ],
    play: ['Que precisão!', 'Calculei a curva!', 'Foi quase uma parábola!'],
    hug: [
      'Agora tá tudo no lugar.',
      'Apertinho na medida!',
      'Recarreguei as pilhas.',
    ],
    gift: 'Guardei isso na minha caixa de ferramentas.',
  },
  {
    trait: 'Encontra música em tudo',
    invite: 'Posso ouvir os sons da sua fazenda?',
    hello: ['Ouviu esse ritmo?', 'Canta comigo?', 'Hoje tem cantoria!'],
    talk: [
      'As cigarras ensaiam sempre na mesma hora.',
      'O som da enxada dá uma boa marcação.',
      'A chuva no telhado é minha bateria favorita.',
    ],
    story: [
      'Comecei batucando numa lata de biscoito.',
      'Meu irmão tocava colher na mesa.',
      'Montamos uma banda de cozinha.',
      'Falta alguém pra cantar o refrão.',
      'Escrevi uma canção sobre nós. Quer cantar comigo?',
    ],
    play: ['Um, dois, já!', 'No compasso!', 'Bis! Bis!'],
    hug: [
      'Até o coração marcou o ritmo.',
      'Soou bonito aqui dentro.',
      'Harmonia perfeita!',
    ],
    gift: 'Um presente pra embalar seu dia.',
  },
];
export function voice(key: string): Voice {
  return (
    workers[key] ??
    villagers[Number(key.slice(4)) % villagers.length] ??
    workers.grow!
  );
}
export function speech(
  key: string,
  action: Interaction | 'hello',
  points: number,
  turn: number,
) {
  const v = voice(key),
    rank = friendshipLevel(points);
  if (action === 'talk' && turn % 4 === 0) return v.story[rank]!;
  const options = v[action];
  const offset = key.startsWith('npc-')
    ? Math.floor(Number(key.slice(4)) / villagers.length)
    : 0;
  return options[
    (turn + offset + (action === 'talk' ? 0 : rank)) % options.length
  ]!;
}
