JOGUINHOS 8-BIT

TESTAR NO COMPUTADOR
1. Na pasta do site rode:  python -m http.server
2. Abra http://localhost:8000
Treinar uma fase direto (não conta no ranking): http://localhost:8000/#fase20  (de #fase1 a #fase20)
Números dos tiles: http://localhost:8000/#debug

LIGAR O RANKING GERAL (uma vez só)
1. Crie um projeto grátis em https://supabase.com
2. No projeto, abra o SQL Editor, cole todo o conteúdo de supabase.sql e clique em Run.
3. Em Project Settings > API Keys copie a chave "publishable" (ou "anon"). Copie também o endereço do projeto (https://....supabase.co).
4. Cole os dois em js/config.js e publique o site de novo.
Nunca cole a chave "secret" ou "service_role" no site.
Para apagar alguém do ranking: Table Editor > partidas.
Enquanto js/config.js estiver vazio, o ranking mostra só as partidas do próprio navegador.

ARQUIVOS
index.html, estilo.css   página
js/fases.js              mapas das 20 fases (a legenda está no topo do arquivo)
js/motor.js              física, inimigos e boss (dificuldade do boss: constante B)
js/ranking.js            ranking
js/jogo.js               tela, controles e som
Se mudar moedas ou número de fases, atualize a lista v_max em supabase.sql e rode de novo.

CRÉDITOS
Sprites: Pixel Platformer, Kenney (www.kenney.nl), CC0. Fontes: Pixelify Sans e VT323, licença OFL.
