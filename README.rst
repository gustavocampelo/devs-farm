Devs Farm
=========

Um cantinho para cultivar, explorar e aprender
----------------------------------------------

Sou Gustavo Campelo e desenvolvi o Devs Farm como um projeto pessoal. Queria colocar em prática o que vinha estudando sobre desenvolvimento web e abrir espaço para a criatividade. Comecei por uma pergunta simples. Como seria voltar à minha fazenda depois de um dia inteiro e encontrar o jardim crescendo e os bichinhos passeando?

.. image:: docs/devs-farm.gif
   :alt: Entardecer no Vale das Macieiras e um passeio pela fazenda com os pets
   :width: 840
   :target: https://gustavocampelo.github.io/devs-farm/

`Jogar Devs Farm <https://gustavocampelo.github.io/devs-farm/>`_ · `Privacidade e termos <https://gustavocampelo.github.io/devs-farm/privacidade.html>`_ · `Créditos e licenças <https://gustavocampelo.github.io/devs-farm/licencas.txt>`_

Bem-vindo ao Vale das Macieiras
-------------------------------

Escolha o nome da sua fazenda, prepare a terra e faça sua primeira colheita. Depois, siga no seu ritmo. Você pode montar um pomar, pescar no lago, decorar a casa ou visitar amigos. No celeiro, escolha um companheiro. Vale a pena parar um pouquinho no campo para ver o que ele descobre.

O jogo é gratuito, em português, e funciona no navegador do celular e do computador. O primeiro acesso usa uma conta Google e exige internet. Antes de trocar de dispositivo, confira a sincronização em **Opções**.

O que aprendi construindo a fazenda
-----------------------------------

Uma das partes mais divertidas foi transformar pequenos detalhes em problemas de programação. Para um coelho chegar a um canteiro sem atravessar uma cerca, o desenho isométrico e o cálculo da rota precisam concordar sobre cada quadrado. Para a colheita estar pronta na volta, o jogo precisa acompanhar o tempo mesmo quando a página está fechada.

Usei TypeScript, React e Phaser para construir a experiência. O progresso fica no IndexedDB e é sincronizado com PostgreSQL pelo Supabase. Os testes combinam Vitest, Playwright e um banco local com PGlite.

Cada nova ideia vira uma oportunidade de estudar, desenhar, testar e melhorar. Obrigado por conhecer o projeto. Se quiser contar como foi sua visita, fico feliz em receber sugestões nas `discussões de melhorias <https://github.com/gustavocampelo/devs-farm/issues>`_. Evite publicar dados pessoais ou arquivos de progresso.

Para executar localmente
------------------------

Com Node.js 24.11 ou superior, instale as dependências com ``npm ci``. Para explorar uma fazenda de teste, defina ``VITE_MOCK_BACKEND=true`` em ``.env.local``, execute ``npm run dev`` e abra o endereço local com ``?preview=1``.

Para a verificação editorial, configure ``FORBIDDEN_TERMS`` com sua lista de termos, um por linha, ou crie ``.forbidden-terms.local``. Use ``npm run check`` para validar o código e gerar a versão de produção. Os comandos ``npm run test:db``, ``npm run test:e2e`` e ``npm run test:offline`` verificam as regras do banco, as interações e o funcionamento sem rede. Os testes de navegador usam Chromium.

Para uma instalação própria, use um projeto Supabase separado, aplique os arquivos de ``supabase/migrations`` na ordem numérica, configure o provedor Google e cadastre a URL de retorno. No cliente, use somente a URL e a chave publicável do seu projeto. As permissões de administração são concedidas no banco, separadamente da criação de conta.
