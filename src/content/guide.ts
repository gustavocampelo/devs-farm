import type { IconName } from '../app/ToolArt';
type Lesson = readonly [
  title: string,
  description: string,
  icon: IconName,
  tip: string,
];
// The number at the start of each film name follows the order of this guide.
export const lessons: readonly Lesson[] = [
  [
    'Sua fazenda começa aqui',
    'O número no retrato é seu nível. O raio mostra a energia e a estrela acompanha o XP. Suas moedas e seus cristais ficam à direita.',
    'Casa',
    'Toque no ícone da casa para reabrir este guia.',
  ],
  [
    'Um passeio pelo campo',
    'Escolha a bota e toque onde quer chegar. Arraste o campo para olhar ao redor. Use + e − para aproximar e afastar a câmera.',
    'Mapa',
    'Dois toques num objeto abrem as opções de edição.',
  ],
  [
    'Seu primeiro canteiro',
    'Abra Casa e escolha Canteiro. Toque em um espaço livre por vez. Quando terminar a fileira, toque em Concluir.',
    'Loja',
    'Em Loja → Horta, o canteiro custa 2 moedas e o remédio, 5.',
  ],
  [
    'Da terra ao broto',
    'Use a enxada para arar. Escolha Plantar e depois Regar no mesmo canteiro. Arraste sobre uma fileira para cuidar de várias plantas.',
    'plant',
    'Se a semente acabar, outra da mochila entra no lugar.',
  ],
  [
    'Hora da colheita',
    'O relógio mostra quanto falta. Quando aparecer Colher, use o cesto. Chuva e neve forte aceleram o crescimento.',
    'water',
    'A planta apodrece se ficar madura por mais de 96 horas. Use o remédio da mochila para recuperá-la.',
  ],
  [
    'Da loja para a mochila',
    'Busque um item na Loja, escolha a quantidade e confira o total. Na Mochila, selecione sementes para plantar ou colheitas para vender.',
    'Mochila',
    'Deslize pelas categorias ou use as setas para ver mais.',
  ],
  [
    'Energia e missões',
    'Toque na energia para pausar a fila ou cancelar uma tarefa pendente. Ao voltar, confira o trabalho feito com a energia disponível.',
    'Missões',
    'Toque na barra de XP para ver missões e receber prêmios. As diárias mudam às 21h de Brasília.',
  ],
  [
    'Frutas e caminhos',
    'Escolha uma muda em Casa e reserve 2 × 2 espaços. Quando a árvore der frutos, toque duas vezes nela e escolha Chacoalhar para ganhar moedas.',
    'Mapa',
    'No Mapa, localize árvores e caminhos para mover ou girar.',
  ],
  [
    'Uma tarde no lago',
    'Em Casa, escolha Lago e reserve 4 × 4 espaços. Toque duas vezes na água e escolha Pescar. O peixe rende moedas conforme a espécie.',
    'Álbum',
    'Cultive mais peixes no lago. Veja as capturas e os valores em Casa, no Álbum.',
  ],
  [
    'O primeiro rebanho',
    'Em Casa, escolha Cerca de ovelhas e reserve 3 × 3 espaços. Abra o cercado pelo Mapa e compre um casal. Com espaço, nasce uma cria.',
    'feed',
    'Compre ração e use Alimentar. Após 72 horas sem comida, os animais morrem, mesmo com o jogo fechado.',
  ],
  [
    'Um lar do seu jeito',
    'Entre em casa e toque no chão para andar. Use a cama para descansar e a cozinha para preparar receitas com a sua colheita.',
    'edit',
    'Em Editar, escolha um móvel, toque no novo lugar, gire com as setas e confirme.',
  ],
  [
    'Companhia para o passeio',
    'Em Casa, abra o Celeiro. Escolha um dos seus pets e toque em Acompanhar. No campo, toque no bichinho para interagir.',
    'Montaria',
    'Em Casa, abra Montaria para personalizar seu cavalo, montar ou desmontar.',
  ],
  [
    'Seu estilo no campo',
    'Toque no retrato para abrir Visual. Experimente cores, gire o fazendeiro e veja as roupas em movimento antes de escolher.',
    'cosmetic',
    'Use Só minhas peças para vestir o que você já tem.',
  ],
  [
    'Pela vila',
    'No coração da Vila, copie seu código ou busque o de um amigo. Durante uma visita, regue o que estiver seco e use seus próprios remédios.',
    'heart',
    'Visitas aleatórias são opcionais e permitem tentativas de roubo. Confira o Histórico.',
  ],
  [
    'Gente que ajuda',
    'Em Vila, abra Equipe. Escolha a função, confira o custo e configure o trabalho. Deixe sementes e ração na mochila para os funcionários.',
    'heart',
    'Aceite visitantes na porteira. Converse, brinque ou abrace para ganhar carinho e presentes.',
  ],
  [
    'Volte quando quiser',
    'O jogo verifica o salvamento a cada 3 minutos. Em Opções, você pode sincronizar, exportar o progresso e ajustar os sons.',
    'Opções',
    'Travou? Com conexão, confirme Respawn. A fila é cancelada e a plantação é preservada.',
  ],
];
