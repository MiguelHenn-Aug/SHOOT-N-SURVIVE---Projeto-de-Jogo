# SHOOT N' SURVIVE - Guia Completo do Projeto

Este documento descreve a arquitetura, as mecânicas, as regras e os padrões de implementação do jogo. Use-o como fonte principal ao analisar, corrigir ou expandir o projeto.

## Visao geral

**SHOOT N' SURVIVE** e um jogo web 2D de sobrevivencia em HTML5 Canvas. O objetivo e sobreviver por 50 niveis de ameaca, derrotar chefes intermediarios e vencer o chefe final, **O Senhor do Caos**.

O projeto nao utiliza build system, framework ou dependencias JavaScript locais. Ele funciona diretamente no navegador a partir de arquivos estaticos.

Arquivos principais:

- `SHOOT  N' SURVIVE.html`: arquivo HTML principal, com telas, menus, HUD, canvas e carregamento dos scripts.
- `css/style.css`: visual retro/neon, responsividade, overlays e HUD.
- `js/balance.js`: tabela central `BALANCE` com os numeros do jogo e `getSpawnBandForWave()`.
- `js/sfx.js`: efeitos sonoros sintetizados com Web Audio (`SFX_RECIPES`, objeto `Sfx`).
- `js/fx.js`: reacoes visuais a dano (`HitFx`) e animacoes de derrota dos chefes (`BossDefeatFx`).
- `js/pixelart.js`: base da pixel art (`PixelArt`): grade de 3 px, primitivas, sprites e cache.
- `js/pixelscene.js`: desenho da cena (fundo, efeitos, projeteis, drops, textos do mundo).
- `js/enemyart.js`: paletas por classe e semente, modelos de inimigos e chefes e animacoes de ataque.
- `js/bosses.js`: habilidades especiais dos chefes (`BossAbilities`, `BOSS_KITS`) e perigos no chao (`bossHazards`).
- `css/pixel.css`: camada de pixel art da interface, carregada depois de `style.css`.
- `js/gameFunctions.js`: objeto `Game` (ciclo de vida da partida), loop principal, estados, menus, ondas, projeteis, colisoes, upgrades e audio.
- `js/player.js`: classe `Player`, movimentacao, vida, experiencia, tiros manuais e habilidades especiais.
- `js/enemy.js`: classe `Enemy`, temas por onda, atributos, perseguicao, desenho e barra de vida.
- `audio/`: trilhas de menu, jogo e encerramento.

O nome do HTML principal contem dois espacos antes de `N' SURVIVE`. O projeto nao possui atualmente um arquivo `game.html` nem um `gameBackup.html`.

## Como executar

Abra `SHOOT  N' SURVIVE.html` em um navegador moderno. Para evitar restricoes locais de audio, imagem ou arquivo em alguns navegadores, pode ser usado um servidor estatico simples na raiz do projeto.

O jogo depende de:

- Canvas 2D.
- JavaScript moderno.
- `Date.now()` e `requestAnimationFrame`.
- `FileReader`, `Image` e `Audio` para personalizacao local.
- Google Fonts para `Press Start 2P` e `Electrolize`.

Nao ha script de instalacao nem de build.

### Testes automatizados

- Requisito: Node.js 22+ (testado no 24), sem dependencias externas. O workflow `.github/workflows/tests.yml` (na raiz do repositorio) roda os testes a cada push e pull request.
- Rodar na pasta do projeto: `npm test` (equivale a `node --test "tests/**/*.test.js"`; a forma `node --test tests/` falha no Node 24).
- `tests/helpers/loadGame.js` carrega os scripts do jogo, na ordem do HTML, num unico `vm.Script` com DOM falso (Proxy) e expoe internos em `globalThis.__game`. Ao criar novas variaveis/funcoes que os testes precisem, exponha-as no epilogo desse arquivo.
- Arquivos: `player.test.js`, `enemy.test.js`, `abilities.test.js`, `waves.test.js`, `helpers.test.js`, `bosses.test.js`, `sfx.test.js`, `fx.test.js`, entre outros em `tests/`.
- Bugs reais conhecidos ficam como testes `{ todo }` para a suite seguir verde; ao corrigir o bug, transforme o `todo` em teste normal.
- Debug no navegador: adicione `?debug=1` na URL para ver os logs de `debugLog()`.

## Tecnologias e arquitetura

### Separacao dos scripts

A ordem de carregamento no HTML principal e obrigatoria:

1. `js/balance.js`
2. `js/sfx.js`
3. `js/pixelart.js`
4. `js/enemyart.js`
5. `js/enemy.js`
6. `js/player.js`
7. `js/pixelscene.js`
8. `js/bosses.js`
9. `js/fx.js`
10. `js/gameFunctions.js`

`gameFunctions.js` usa classes e funcoes declaradas nos scripts anteriores. Alterar a ordem pode impedir a inicializacao.

### Escala global

- `GAME_SCALE_FACTOR = 1.5`
- Multiplica o tamanho de jogadores, inimigos e projeteis definidos em varias classes.
- O canvas ocupa `window.innerWidth` x `window.innerHeight`.
- Ao redimensionar a janela, o canvas muda de tamanho; os jogadores continuam confinados no mundo (`handleWindowResize()`).

### Colecoes globais

O estado atual fica em arrays e variaveis de `gameFunctions.js`:

- `players`: jogadores ativos.
- `enemies`: inimigos vivos.
- `projectiles`: projeteis ativos.
- `particles`: particulas visuais.
- `ammoDrops`: orbes de municao.
- `specialEffects`: areas, tornado, veneno, plasma e efeitos temporarios.
- `gameRunning`: controla o loop.
- `gamePaused`: congela atualizacoes sem impedir o desenho.
- `upgradeSelectionMenuVisible`: bloqueia atualizacoes e navegacao normal.

### Mundo, camera e interface atual

- O mundo de jogo tem `worldWidth = canvas.width * 3` e `worldHeight = canvas.height * 3`.
- A camera acompanha o jogador em modo solo e interpola a posicao central no cooperativo.
- Os limites da camera sao travados ao tamanho do mundo. Em dois jogadores, a camera tenta manter os dois visiveis e pode permanecer fixa se a distancia impedir um enquadramento valido.
- Inimigos e projeteis podem existir fora da janela imediata; diversas buscas consideram uma margem proxima ao viewport.
- O fundo inclui estrelas, planetas, galaxias e outros elementos espaciais calculados em coordenadas de mundo.
- O HUD atual tambem mostra municao, barra de municao, multiplicador de XP e bugiganga equipada.
- O HTML principal possui um menu de equipamentos antes da partida, permitindo selecionar habilidade comum e bugiganga para cada jogador.

### Municao e reabastecimento

- Cada jogador comeca com 15 de municao e capacidade maxima 15.
- Um disparo basico consome 1 ponto de municao e dispara no maximo 5 projeteis por volley.
- Sem municao, o disparo basico nao cria projeteis.
- Orbes de municao aparecem em intervalos de 4 segundos.
- Existem quatro tipos de reserva: +10, 50%, 75% (minimo 10 nos dois) e capacidade cheia.
- A municao tambem regenera 2 pontos a cada 3,5 segundos.
- O orbe de municao dura 15 segundos e o limite ativo e 3 em modo solo ou 5 no cooperativo.
- Os upgrades `+4 MUNICAO` aumentam capacidade maxima e recuperam 4 pontos.
- As balas envenenadas usam a mesma munição do disparo basico; habilidades especiais nao gastam essa munição.

## Fluxo do jogo

1. Tela de titulo.
2. Menu principal.
3. Selecao de 1 ou 2 atiradores.
4. Inicio da sessao.
5. Ondas sucessivas por contagem de inimigos (veja "Ondas e chefes").
6. Chefes regulares nas ondas multiplas de 5, exceto na onda 50.
7. Onda 50: limpeza dos inimigos comuns e surgimento do Senhor do Caos.
8. Derrota quando qualquer jogador ativo chegar a zero de vida, encerramento manual ou vitoria final.

## Modos de jogo

### Um atirador

- Apenas o jogador 1 participa.
- Posicao inicial no centro do canvas.
- HUD esquerdo visivel.

### Dois atiradores

- Jogador 1 usa ciano; Jogador 2 usa roxo.
- Ambos aparecem no centro, separados horizontalmente.
- O jogador que matar o inimigo recebe a EXP e a contagem de eliminacoes.
- Cada onda tem mais inimigos: base 17 em vez de 12.
- A HUD direita aparece para o jogador 2.
- Quem chega a zero de vida fica **caido** (nao se move, nao atira, nao coleta nem usa bugiganga, e os inimigos o ignoram).
- O parceiro reanima ficando a ate 90 pixels por 3 segundos seguidos (afastar zera o progresso). O reanimado volta com metade da vida e 3 segundos de invulnerabilidade.
- A derrota so acontece quando os dois estao caidos. A HUD mostra `(CAÍDO)` e a tela final mostra vezes abatido e reanimacoes.

## Controles

### Jogador 1

- `W`: cima.
- `S`: baixo.
- `A`: esquerda.
- `D`: direita.
- `Espaco`: ativar a bugiganga.

### Jogador 2

- Setas direcionais: movimentacao.
- `Enter`: ativar a bugiganga.

O disparo basico e automatico.

### Navegacao nos menus

- `W`, `S`, `A`, `D`, setas direcionais ou movimento do mouse selecionam opcoes.
- `Enter` confirma a opcao selecionada.
- Arquivos e campos de texto podem ser focados diretamente.
- No menu de musica, `A`/`D` ou setas laterais alteram o volume em 0.1.

## Movimento e disparo

- Movimento diagonal e normalizado para nao ser mais rapido que movimento horizontal/vertical.
- Jogadores sao limitados aos limites do mundo pelo raio.
- Disparo basico automatico, mirando no inimigo vivo mais proximo dentro da tela.
- Sem alvo visivel, nada e disparado.
- Cada volley tem no maximo 5 projeteis, inclusive a copia da CLONAGEM.
- `shotInterval` controla a cadencia em milissegundos.
- O tiro basico pode receber multiplos projeteis, ricochete, veneno, bombas e clones.

## Jogador

Valores iniciais:

- Vida: 100.
- Vida maxima: 100.
- Dano: 20.
- Numero de projeteis: 1.
- Nivel: 1.
- EXP: 0.
- EXP necessaria: 8.
- Velocidade: 5.
- Velocidade maxima declarada: 12.
- Intervalo de disparo: 588 ms.
- Multiplicador inicial de velocidade de projeteis: 1.2.
- Municao: 15 de 15.
- Invulnerabilidade apos dano: 1800 ms.

Ao receber dano:

- O dano e convertido para inteiro.
- O jogador fica invencivel por 1.8 segundos.
- Ao chegar a zero de vida, a sessao termina em derrota.

Ao subir de nivel:

- +1 nivel.
- +5 de dano.
- O requisito de EXP sobe 3.
- Vida e vida maxima nao mudam.
- Aparece o menu de melhorias.
- O jogo fica pausado ate uma melhoria ser escolhida.

## Progressao de EXP

Inimigos comuns concedem 1 EXP. Chefes concedem 50 EXP.

Aumentos do requisito de EXP:

- Estado atual implementado: cada subida adiciona exatamente `+3` ao requisito de EXP.
- Requisito inicial: 8; portanto a sequencia atual comeca em 11, 14, 17, 20 etc.
- O multiplicador de EXP de cada jogador comeca em 1x e pode subir em escolhas básicas ate 5x.

A EXP excedente e mantida: ao subir de nivel, a EXP atual perde exatamente o requisito anterior, e varios niveis podem subir de uma vez.

## Cura

Nao ha orbes de EXP: a EXP vai direto para quem elimina o inimigo. A unica cura por abates e de 15 pontos, uma vez, quando o jogador chega a exatamente 35 abates. Se o jogador estiver caido nesse momento, a cura e aplicada ao ser reanimado.

## Ondas e chefes

### Quantidade e avanco

As ondas sao por contagem de inimigos, nao por tempo.

- Inimigos por onda: `ceil(12 * 1.1^(onda - 1))`; com dois jogadores a base e 17.
- Onda 1: 1 inimigo a cada 700 ms. Ondas 2-4: lotes de 2 a cada 600 ms. Onda 5 em diante: lotes de 4 a cada 500 ms.
- A onda avanca 1400 ms depois que todos os inimigos surgiram e morreram.

### Surgimento

Inimigos surgem em um anel ao redor dos jogadores, sempre fora da tela visivel. Distancia minima: `max(largura, altura) * max(0.40, 0.58 - min(0.14, onda * 0.0025)) + 80`, ate +320.

### Chefes

Chefes normais aparecem nas ondas divisiveis por 5 e abaixo da onda 50.

- Vida: `700 + 700 * bossCount`.
- Dano: `35 + 4 * floor((onda - 1) / 5)`.
- Velocidade: `(0.945 + onda * 0.015) * 1.25`.
- Recarga de ataque: 3400 ms.
- Resistencia: todo chefe (inclusive o Senhor do Caos e o eco) surge com 90% de resistencia a dano e perde 5 pontos a cada 3 segundos, zerando em 54 s (`BALANCE.boss.resistance`). Invocacoes estaticas nao tem. O percentual aparece sob o nome do chefe.

Ao derrotar um chefe normal, o jogador que o eliminou recebe uma subida de nivel adicional pela mecânica de `levelUp()`.

Ao derrotar um chefe, ocorre uma explosao de dano fixo em area:

- Raio reduzido em 65%.
- Dano: 100.

### Onda 50

Ao entrar na onda 50:

- Todos os inimigos comuns sao limpos.
- Todos os projeteis, orbes e efeitos sao limpos.
- O surgimento por tempo para.
- O chefe final surge imediatamente.
- O boss final tem tema `chaosLord`, com 15000 de vida e 50 de dano de contato.
- Derrotar o Senhor do Caos vence a partida.

## Habilidades especiais dos chefes

Numeros em `BALANCE.bossAbilities`. Um chefe comeca a usar habilidades 2,5 s depois de aparecer na tela, uma por vez, com 1,4 s de intervalo; todo ataque tem aviso de pelo menos 500 ms. Paralisia e o dilatador temporal congelam ou desaceleram as habilidades, e o ataque basico espera enquanto uma esta ativa.

| Chefe | Habilidades |
|---|---|
| Nucleo Drone Mestre | enxame de drones; espiral de tiros |
| Lider da Guarda Robotica | bastiao (2 torres, dano recebido x0,3); canhao varredor |
| Chefe da Gangue Espacial | golpe das sombras; gancho que rouba municao (devolvida quando o chefe cai) |
| Capitao Galaxy | bombardeio; abordagem (investida) |
| Comandante Zorg | raio trator; invasao em aneis com brecha |
| Mae Bestial | ninhada (ovos que chocam); investida dupla |
| Ur-Draz | marca do cacador; redes que paralisam |
| Grande Mestre Universal | grande bastiao (3 torres, x0,2); lancas giratorias |
| Grande Guerreiro do Vazio | passo do vazio (salta 2x abaixo de 50% de vida); laminas aceleradas |
| A Besta Sombria | pocas devoradoras; rugido que puxa |
| O Senhor do Caos | fase 1: barragem e fendas; abaixo de 66%: raios; abaixo de 33%: passo, colapso e o Eco da Besta Sombria |

- Na troca de fase o Senhor do Caos fica imune por 1,8 s, empurra os jogadores e limpa os projeteis inimigos.
- Invocacoes (drones, torres, ovos, filhotes, eco) nao dao EXP, abates nem progresso de onda, e somem quando o chefe cai.
- A Besta Sombria so aparece como eco do chefe final (as ondas 46-49 nao tem chefe).

## Temas de inimigos

Os temas mudam em grupos de cinco ondas:

| Onda | Tema |
|---|---|
| 1-5 | Drone |
| 6-10 | Sentinela Robotica |
| 11-15 | Ladrao Espacial |
| 16-20 | Pirata Galatico |
| 21-25 | Alienigena Invasor |
| 26-30 | Bestial de Outro Mundo |
| 31-35 | Cacador Intergalatico |
| 36-40 | Sentinela Universal |
| 41-45 | Guerreiro do Vazio |
| 46-49 | Bestia do Vazio |
| 50 | Senhor do Caos |

### Classes e variantes atuais de inimigos

Além dos temas, o codigo atual usa classes independentes:

- **Comum**: variante `escudeiro` com escudo ou variante `normal`.
- **Tanque**: tamanho maior, vida base maior e variante `resistente`.
- **Fragil**: menor tamanho, maior velocidade e variantes `atirador`, `dispersor` ou `hiperativo`.

Mistura no surgimento: 50% comum, 25% tanque, 25% fragil.

Atributos base (`getEnemyClassBaseStats`), com `f = onda - 1`, `a = min(f, 9)`, `b = max(0, onda - 10)` e `d = floor(f / 5)`:

| Classe | Vida | Dano | Velocidade | Recarga base (ms) | Vel. projetil |
|---|---|---|---|---|---|
| Comum | `25 + 4a + 6b` | `15 + 3d` | 1.0 | 2500 | 2.8 |
| Tanque | `40 + 10a + 14b` | `18 + 4d` | 0.7 | 3000 | 2.4 |
| Fragil | `20 + 4a + 5b` | `17 + 5d` | 1.2 | 1500 | 5.4 |

Regras gerais:

- A recarga final soma 1000 ms a recarga base.
- A vida minima e 25 e nao recebe bonus pelo nivel dos jogadores.
- Velocidade final: `(base * multiplicador do tema + onda * 0.015) * 1.25`.
- A partir da onda 15, inimigos comuns ficam 20% mais rapidos.
- Fora da tela, os inimigos se movem 2.6x mais rapido.

## Comportamento dos inimigos

- A classe `Enemy.update()` procura o jogador vivo mais proximo.
- Inimigos se movem em linha reta na direcao desse jogador.
- Quando encostam em um jogador, causam dano e ativam invulnerabilidade no jogador.
- Inimigos podem ser empurrados, puxados ou paralisados por habilidades.
- Enemigos possuem barra de vida verde sobre eles.
- Chefes possuem titulo dourado e barra mais alta.

## Dano das habilidades

Valores fixos de `calculateSpecialAbilityDamage()`, independentes do dano do jogador:

- Tiro Letal: 35.
- Plasma e Empurrao: 20.
- Bumerangue Tatico: 17.
- Corte Laser: 15.
- ZAP: 13.
- Granada Tornado: 7.
- Orbe Gravitacional: 4.

Tipos desconhecidos (por exemplo o rastro de veneno) usam o dano do jogador.

## Melhorias basicas

Quando o jogador sobe de nivel, exceto nos niveis lendarios, ele pode escolher entre melhorias aleatorias:

- `+1 PROJETIL`: aumenta o numero de projeteis basicos, ate 5; com 5 deixa de ser oferecido.
- `+4 MUNICAO`: aumenta a capacidade maxima e recupera 4 pontos.
- `+5 DANO`: aumenta o dano base em 5.
- `+VELOCIDADE`: aumenta movimento em 0.5, multiplicador de velocidade dos projeteis em 0.5 e reduz o intervalo basico em 25 ms.
- `+EXP. EXTRA`: aumenta o multiplicador de XP em 1x, ate o maximo 5x.

`+1 PROJETIL` (ate 5) e `+EXP. EXTRA` (ate 5x) tem limite; as demais nao.

## Habilidades especiais

Todas as habilidades especiais podem chegar ao nivel 10. Ao atingir o nivel maximo, entram no estado `Nvl.Max`.

### EMPURRAO

- Cria uma area ao redor do jogador.
- Causa dano e empurra inimigos.
- O raio cresce 15% por nivel apos o nivel 1.
- Nivel 10: empurrao mais forte em varias ondas, empurrando aproximadamente 2.5 grades; inimigos que colidem ficam paralisados.

### EXPLOSAO DE PLASMA

- Mira o chefe mais proximo ou o centro do maior agrupamento visivel.
- Dispara um projetil explosivo.
- A explosao cria uma area de fogo com dano por intervalo.
- Cada nivel aumenta tamanho e duracao.
- Nivel 10: dispara tres explosoes com pequeno espalhamento.

### TIRO LETAL

- Mira o chefe mais proximo ou o inimigo visivel mais distante.
- O projetil perfura inimigos.
- Tamanho cresce 20% por nivel a partir do nivel 2.
- Visual: grande agulha rosa (`PixelArt.needleSprite`), com olho, haste fina e ponta clara.
- Nivel 10: se move 50% mais rapido e dispara tres tiros adicionais em direcoes cardinais.

### ZAP

- Mira o chefe mais proximo ou o inimigo mais proximo.
- Ataca em cadeia um numero limitado de inimigos.
- Nivel 1 atinge 3 alvos; cada nivel adiciona mais um alvo.
- Nivel 10 paralisa os inimigos atingidos.

### BUMERANGUE TATICO

- Mira o chefe ou o inimigo mais proximo.
- Viaja em linha, retorna ao ponto inicial e pode atravessar inimigos.
- Nivel 1: 1 bumerangue; nivel 10: 10 bumerangues sequenciais.
- Distancia fixa de 300 pixels.
- Nivel 10: empurra inimigos e causa explosoes em area em cada acerto.

### GRANADA TORNADO

- Mira o chefe ou o centro de agrupamento.
- Cria tornado com dano continuo e puxao.
- Duracao inicial de 3500 ms.
- Cada nivel aumenta duracao em 500 ms.
- Nivel 10: dispara uma granada adicional espelhada em relacao ao centro da tela.

### ORBE GRAVITACIONAL

- Cria um orbe que orbita o jogador por aproximadamente 4 segundos.
- Puxa inimigos capturados e causa dano por contato em intervalos.
- Cada nivel aumenta ligeiramente o raio/duracao; no nivel 10 gera meteoros adicionais a cada 2 segundos.

### CORTE LASER

- Executa um corte de energia em arco a frente do jogador.
- Tem cooldown inicial de 3 segundos e dano interno em intervalo curto.
- Cada nivel amplia o arco e acelera o intervalo interno.
- Nivel 10 cria um arco completo e transforma projeteis inimigos que entram na area em projeteis de vento perseguidores.

## Bugigangas cosicas

Cada jogador pode equipar uma bugiganga antes da partida. O menu de equipamentos permite escolher aleatoriamente ou atribuir uma opcao por jogador.

Cada melhoria de bugiganga so pode ser coletada uma vez (`player.gadgetUpgradesTaken`, `getAvailableGadgetUpgrades()`). Quando nao resta nenhuma, o nivel multiplo de 12 mostra o menu comum.

### IMPULSO

- Avanco rapido na direcao do alvo.
- Concede escudo durante o efeito e empurra inimigos.
- Cooldown: 3 segundos.
- Melhorias no nivel 12 (`BALANCE.impulse`):
  - `DURAÇÃO DO IMPULSO`: o voo fica 5x mais longo (2,5 s); durante ele o tiro basico sai 2x mais rapido (teto de 10/s) e nao gasta municao.
  - `IMPULSO GUIADO`: as teclas de movimento giram a trajetoria do voo a ate 2,4 rad/s.
  - `VELOCIDADE PÓS-IMPULSO`: +25% de velocidade por 2 s, contados a partir do fim do voo.

### REPAROS TECNICOS

- Cura instantanea e regeneracao por alguns segundos.
- Concede reducao temporaria de dano.
- Cooldown: 20 segundos.
- Melhorias no nivel 12 incluem cura imediata, regeneracao mais rapida e pulsos mais eficientes.

### CINTURAO DE ASTEROIDES

- Invoca meteoros ao redor do jogador durante 4 segundos.
- Os meteoros empurram e danificam inimigos.
- Cooldown: 13,5 segundos.
- Melhorias no nivel 12 incluem mais meteoros, mais dano e matriz de perseguicao.

### DILATADOR TEMPORAL

- Desacelera inimigos e projeteis especiais por 5 segundos por padrao.
- O jogador pode continuar se movendo normalmente.
- Cooldown: 22 segundos.
- Melhorias no nivel 12 podem estender para 8 segundos, travar totalmente inimigos ou aumentar a velocidade do jogador em 75%.
- Visual de tempo parado (`drawTimeStop()` em `pixelscene.js`): um circulo sai do jogador ate passar um pouco da tela, primeiro em cores negativas e depois deixando tudo cinza; um anel pulsa a cada segundo e, no fim, o circulo volta ao jogador. Jogadores, textos e HUD continuam coloridos. `REDUZIR EFEITOS` remove o negativo e o pulso.
- Sons: `gd_temporal` (ativacao), `gd_temporal_tick` (um por segundo) e `gd_temporal_end`.

## Habilidades lendarias

Nos niveis multiplos de 10, o menu mostra melhorias lendarias aleatorias ainda nao adquiridas. Cada lendaria possui apenas um nivel.

### VENENO

- A cada 5 disparos basicos, o quinto volley recebe projeteis envenenados.
- Ao acertar, cria uma poça presa ao inimigo; a poça causa dano periodico e reduz velocidade em 50%.
- Se o alvo morrer, a poça continua no ultimo ponto ate expirar.
- Nao afeta projeteis especiais.

### BALAS-RICOCHETE

- Projeteis basicos podem atingir ate 3 alvos no total: o alvo inicial e mais dois inimigos.
- Nao afeta habilidades especiais.

### GATILHO VELOZ

- Cada acerto basico acumula ate +3.5 tiros por segundo, limitado a 10 tiros/s.
- Concede bonus de movimento de ate 50%, que decai apos 3 segundos sem disparar.
- Ao adquirir, concede +10 de municao maxima.

### TIROS-BOMBA

- Projeteis basicos explodem ao contato.
- Empurram o alvo e causam dano em uma pequena area.
- Nao afeta habilidades especiais.

### COLETA DE MUNICAO

- Cada inimigo derrotado pelo jogador restaura 1 de municao, ate o maximo (`BALANCE.ammoCollector`).
- Invocacoes de chefe nao contam; jogador caido nao recupera.

### CLONAGEM

- Dispara uma copia do tiro basico na direcao oposta.
- Nao afeta habilidades especiais.

### POTENCIALIZADOR

- Cada habilidade especial desbloqueada pela primeira vez adiciona +10 de dano ao bonus de potencializador.
- O bonus acumula ate o limite total das habilidades especiais desbloqueadas pelo jogador.
- O dano base do HUD distingue o dano normal do bonus adicional.

## Progressao dos menus de melhoria

- Ao subir de nivel, o jogo sempre mostra o menu de melhorias e pausa a partida.
- Em niveis multiplos de 10, enquanto houver lendarias disponiveis, o menu oferece ate tres lendarias nao adquiridas.
- Em niveis multiplos de 12, o jogador equipado com uma bugiganga recebe uma melhoria dessa bugiganga que ainda nao tenha; a lendaria tem prioridade quando os dois coincidem.
- Quando nao entra em lendaria nem melhoria de bugiganga, o menu oferece melhorias basicas e ate duas habilidades especiais.
- Todas as melhorias especiais podem chegar ao nivel 10.
- Niveis lendarios e lendarias possuem apenas uma unidade adquirida.

## Pausa e encerramento

O botao `PAUSAR` abre o menu de pausa.

Opcoes disponiveis:

- Voltar.
- Como Jogar.
- Musica.
- Acessibilidade (volta ao menu de pausa, mantendo a partida pausada).
- Encerrar Sessao.

Encerrar exige confirmacao `SIM`/`NAO`.

## Acessibilidade

Menu `ACESSIBILIDADE` (`#accessibility-menu`), acessivel pelo menu principal e pelo menu de pausa (`showAccessibilityMenu(fromPause)`):

- `ALTO CONTRASTE`: aplica `body.high-contrast` (texto branco em paineis pretos, bordas grossas, sem brilho/sombra).
- `TAMANHO DA HUD`: aplica `body.hud-large` (fonte da HUD ~1.3x, incluindo municao, multiplicador de XP e bugiganga).
- `REDUZIR EFEITOS`: ativa `reduceEffects`; `shouldSpawnVisualParticle()` cria so ~25% das particulas puramente visuais e o fundo desenha metade das estrelas. Particulas que causam dano nunca sao afetadas.

As tres opcoes so alteram o visual, sem mudar mecanicas.

O tempo do jogo para enquanto o jogo esta pausado ou durante menus de upgrade.

## Audio

Trilhas padrao:

- Menu: `audio/Title Screen Theme.mp3`.
- Jogo: `audio/Game Theme.mp3`.
- Encerramento: `audio/End Theme.mp3`.

No menu de musica e possivel:

- Ajustar volume de 0 a 1.
- Ligar ou desligar toda a musica.
- Carregar arquivo local de audio.
- Tocar, pausar ou remover uma trilha customizada.

A trilha customizada guarda a URL em `currentMusicObjectURL` e o nome em `currentMusicFileName`; `releaseCustomMusicURL()` revoga a URL ao trocar, remover ou parar a musica. O botao `LIGAR/DESLIGAR MÚSICA` teve os ramos invertidos corrigidos (antes nao desligava a musica).

Ao retornar ao menu principal ou iniciar/resetar o jogo, o sistema usa a trilha padrao correspondente, salvo quando houver musica customizada ativa.

### Efeitos sonoros

- Sintetizados em estilo 8 bits por `js/sfx.js`, sem arquivos de audio. Cada receita tem prioridade, intervalo minimo e limite de vozes (`SFX_LIMITS`: no maximo 24 ao mesmo tempo).
- Cobrem tiros (inclusive um som por tipo de tiro inimigo e o pisao do tanque resistente), cada etapa das habilidades (puxar, soltar, pulsos, fim das bugigangas, lendarias), menus, falta de municao, dano em inimigos, chefes e jogadores, quebra de escudo, habilidades especiais, lendarias, bugigangas, habilidades e derrota dos chefes, queda, reanimacao, nivel e coleta.
- O navegador so libera audio depois do primeiro clique ou tecla (`Sfx.unlock()`).
- Menu `MÚSICA E EFEITOS`: volume proprio dos efeitos (padrao 0.6) e botao `LIGAR/DESLIGAR EFEITOS`; `A`/`D` ou setas ajustam o controle selecionado.
- A pausa cala os efeitos da partida; os sons de interface (receitas com `ui: true`) continuam.
- Menus: `ui_move` ao mudar a selecao (teclado ou mouse) em `updateSelectedMenuOption()`; cliques e `Enter`/`Esc` passam por um unico ouvinte de `click` com `menuClickSfxId()` (tabela `MENU_CLICK_SFX`). Nao tocar som nos handlers de botao.
- Sons de novas mecanicas: criar a receita em `SFX_RECIPES` e chamar `Sfx.play(id)` ou `Sfx.playAt(id, x, y)`. Habilidades de chefe usam `BOSS_STAGE_SFX` (por arquetipo) e `BOSS_SFX_VOICE` (por habilidade).

## Reacoes a dano e derrotas

- Inimigo atingido: clarao branco (no maximo cerca de 6 por segundo), recuo, achatamento e faiscas. Em chefes o clarao e so um brilho parcial.
- Jogador ferido: clarao vermelho, tremor e achatamento; queda e reanimacao tem animacao propria.
- Chefe derrotado: animacao por tema (curto-circuito, fumaca, destrocos, desintegracao, desabamento, implosao) de 1,6 s; o eco dura 0,9 s.
- Senhor do Caos: sequencia de 3,2 s antes da tela final (`Game.beginVictory()`); o jogador nao sofre derrota nesse intervalo.
- Tudo e apenas visual. `REDUZIR EFEITOS` remove claroes e tremores.

## Personalizacao

No menu `PERSONALIZAR`:

- O nome do jogador 1 e alterado pelo campo correspondente.
- O nome do jogador 2 e alterado pelo campo correspondente.
- Cada jogador pode receber uma imagem local.
- Formatos aceitos pelo input: `image/*`.
- A imagem carregada e usada no desenho da nave.
- Nomes tem no maximo 16 caracteres; `sanitizePlayerName()` remove espacos extras e usa `ATIRADOR 1`/`ATIRADOR 2` se o campo ficar vazio.
- Checkbox `SALVAR CONFIGURAÇÕES NESTE NAVEGADOR` (desligado por padrao): quando ligado, salva em `localStorage` (chave `snsSettings`) volume, musica ligada/desligada, volume e liga/desliga dos efeitos, nomes e opcoes de acessibilidade. Desligar remove a chave. A mesma caixa aparece nos menus de musica e de acessibilidade. `loadSettings()` aplica os valores validados no `window.onload`.
- Imagens e musicas customizadas nunca sao persistidas.

## Interface

O HUD mostra:

- Nome e vida.
- Barra de vida.
- Nivel e EXP.
- Requisito atual de EXP.
- Quantidade de projeteis.
- Dano.
- Disparos por segundo.
- Habilidades especiais e lendarias.
- Tempo de partida.
- Inimigos derrotados.
- Nivel atual de ameaca.
- Dificuldade estimada (`#difficulty-level`): `BAIXA`/`MODERADA`/`ALTA`/`EXTREMA` + vida e dano estimados de um inimigo comum, calculados por `estimateCommonEnemyStats()` (mesmas formulas do construtor de `Enemy`) contra o dano do jogador mais forte (golpes para matar: <=1, <=3, <=6, acima). Na onda 50 mostra `CHEFE FINAL`. Atualizado em `updateUI()` e `nextWave()`.

`positionPauseButton()` posiciona o botao `PAUSAR` 8 px abaixo do painel central, recalculando ao mostrar a HUD, ao trocar o tamanho da HUD, ao mudar o texto da dificuldade e ao redimensionar.

A barra de progresso de ameaca e desenhada no rodape do canvas entre as ondas. Na onda 50 ela e substituida pelo nome do chefe final.

## Tela final

Resultados exibidos:

- Tempo de jogo.
- Quantidade total de inimigos derrotados.
- Nivel de ameaca atingido.
- Nome e nivel de cada jogador.
- Dano final.
- Velocidade final.
- Disparos por segundo.
- Eliminacoes individuais.
- Habilidades especiais e lendarias adquiridas.

Estados finais:

- `defeat`: um jogador ficou sem vida.
- `end_session`: a sessao foi encerrada manualmente.
- `victory`: o Senhor do Caos foi derrotado.

## Padrao de implementacao

Ao alterar o jogo:

- Mantenha arquivos JavaScript carregados na ordem atual.
- Atualize os tres arquivos relacionados: HTML para novas telas/HUD, CSS para aparencia e JS para estado/logica.
- Mantenha nomes e tipos em Portugues onde ja seguem esse padrao.
- Use `isDead` para marcar mortes antes de remover entidades.
- Use `enemiesHit`/`hitEnemies` para impedir dano repetido indevido.
- Use `gamePaused` para menus e `gameRunning` para encerrar o loop.
- Use `deltaTime` em timers e animacoes; evite depender do tempo real de quadro para cooldown.
- Use `updateUI()` apos alterar vida, EXP, dano, projeteis ou habilidades.
- Use `distance()` ou a formula equivalente para colisao.
- Respeite os limites do canvas em projeteis e jogadores.
- Centralize regras novas de dano em `calculateSpecialAbilityDamage()` quando fizer sentido.
- Atualize a tela final para refletir novos atributos persistentes.
- Nao persista dados sem uma necessidade explicita; a unica persistencia e a opcional de configuracoes (`snsSettings`), e a partida sempre reinicia ao recarregar.
- Use `debugLog()` em vez de `console.log()`; os logs so aparecem com `?debug=1` na URL.
- Use `escapeHTML()` ao interpolar qualquer texto do usuario em `innerHTML`.
- Use `shouldSpawnVisualParticle()` ao criar novas particulas puramente visuais.
- Rode `npm test` apos alterar regras de jogo.

## Visual em pixel art

- Um pixel do jogo equivale a 3 x 3 pixels de tela (`PixelArt.PX`). O mundo e desenhado num buffer de baixa resolucao e ampliado sem suavizacao (`PIXEL.useWorldBuffer`); os textos sao desenhados depois, em resolucao cheia (`drawWorldText()`).
- Efeitos usam as primitivas de `PixelArt` (`pxRect`, `pxDisk`, `pxRing(c, x, y, raio, espessura, cor)`, `pxArc`, `pxLine`); nada de `shadowBlur` nem gradientes suaves.
- Cada tema tem modelo proprio por classe e variante (`MINION_RECIPES`) e cada chefe tem modelo e poses proprios (`BOSS_RECIPES`); o Senhor do Caos usa camadas que mudam por fase.
- Cores: `makeEnemyPalette(tema, classe, variante, semente)` mantem tons contidos que variam por classe e por inimigo.
- Tiros inimigos usam cores clareadas, com halo, anel branco e nucleo branco (`PixelArt.enemyShotSprite`), para se destacarem do fundo escuro.
- Animacoes de ataque (aviso, golpe, recuperacao) mudam por classe e variante; nos chefes, por habilidade. Sao so visuais: o momento do dano nao mudou.
- Inimigos: as receitas vetoriais de `enemyart.js` sao rasterizadas uma vez por instancia (`bakeVector`), com contorno escuro e luz de cima/esquerda. `ENEMY_VISUAL_EXTENT` precisa cobrir todo tema.
- Jogadores: sprite 16 x 16; imagem personalizada e reduzida a pixels (`pixelateImage`).
- Interface: cantos retos, sombras duras, animacoes em degraus e fonte `Press Start 2P`. Sombras em `pixel.css` ficam sob `body:not(.high-contrast)`.
- Arquivos JS, HTML, CSS e este documento usam CRLF.

## Convencoes visuais

- Fundo quase preto com `#201927`.
- Canvas transparente sobre o fundo da pagina.
- Estilo neon/retrô.
- Ciano identifica o jogador 1.
- Roxo identifica o jogador 2.
- Rosa identifica o Tiro Letal.
- Laranja identifica explosoes de plasma.
- Azul claro identifica ZAP.
- Branco identifica Granada Tornado.
- Dourado identifica habilidades lendarias e orbes de chefe.
- Verde representa vida, VENENO e pocoes.

O jogo usa fontes:

- `Press Start 2P`: titulos, menus e canvas.
- `Electrolize`: HUD e textos informativos.

## Regras de seguranca para manutencao

- A musica customizada usa `URL.createObjectURL`; toda nova URL deve passar por `currentMusicObjectURL` e ser liberada com `releaseCustomMusicURL()`.
- Arquivos locais de imagem nao precisam ser enviados ao servidor; sao transformados em `Data URL`.
- O jogo nao possui backend, autenticacao, banco de dados ou salvamento em nuvem.
- Entradas de texto sao usadas apenas como nome do jogador e nao devem ser interpretadas como HTML.
- Ao adicionar HTML dinamico com nomes personalizados, use `escapeHTML()`; hoje o titulo do menu de melhorias e a tela final ja escapam os nomes.
- Evite recomecar `requestAnimationFrame` sem alterar `gameRunning`/`lastTime`.
- Ao pausar upgrades, o loop continua desenhando, mas nao atualiza entidades.
- Ao reabrir o jogo apos Game Over, use `resetGame()` ou o fluxo completo de inicio.

## Validacao manual recomendada

1. Abrir `SHOOT  N' SURVIVE.html` e entrar pela tela de titulo.
2. Validar 1 jogador e 2 jogadores.
3. Testar todos os controles.
4. Subir de nivel e selecionar melhorias basicas, especiais e lendarias.
5. Testar chefes nas ondas 5, 10, 15, 20 e demais multiplos de 5.
6. Permanecer ate a onda 50 e derrotar o Senhor do Caos.
7. Testar derrota por colisao.
8. Testar pause, retorno, encerramento e confirmacao.
9. Testar trilhas padrao e arquivo de audio customizado.
10. Testar nomes e imagens personalizadas.
11. Testar redimensionamento da janela.
12. Conferir o HUD, barras de vida, barra de EXP e estatisticas finais.
13. Rodar `npm test` e confirmar 0 falhas.
14. Abrir com `?debug=1` e confirmar logs; sem o parametro, o console deve ficar limpo durante a partida.
15. Acessibilidade: alternar as tres opcoes no menu principal e na pausa; na pausa, `VOLTAR` deve manter o jogo pausado e o tempo parado.
16. Persistencia: ligar `SALVAR CONFIGURAÇÕES`, mudar volume/nomes/acessibilidade, recarregar e conferir; desligar e confirmar que a chave `snsSettings` some.
17. Nome `<img src=x onerror=alert(1)>`: deve aparecer como texto na HUD, no menu de melhorias e na tela final, sem executar nada.
18. Trocar a musica customizada varias vezes e remover: o nome do arquivo aparece em `Tocando:` e `LIGAR/DESLIGAR MÚSICA` funciona.
19. Com HUD grande, o botao `PAUSAR` nao pode sobrepor o painel central.
20. Abrir `EQUIPAMENTOS` e apertar `Esc`: deve voltar ao menu principal.
21. Durante a partida, andar longe do canto e redimensionar a janela: a nave nao pode saltar de posicao.
22. Iniciar, encerrar e iniciar de novo: onda 1, tempo zerado, sem velocidade dobrada.
23. Com 5 projeteis, `+1 PROJETIL` nao aparece; `Esc` nao fecha o menu de melhorias.
24. Cooperativo: derrubar um jogador, reanima-lo ficando perto por 3 s; derrubar os dois leva a GAME OVER.
25. Chefes: nas ondas 5 a 45 conferir modelo, aviso e efeito das habilidades; na onda 50 conferir as 3 fases e o eco; matar um chefe com invocacoes vivas deve remove-las.
26. Efeitos sonoros: atirar, levar dano, quebrar um escudo, usar cada habilidade e bugiganga e enfrentar um chefe; ajustar o volume com mouse e teclado; desligar; pausar deve calar a partida.
27. Reacoes e derrotas: conferir o clarao nos acertos, a animacao de cada chefe derrotado e a sequencia final antes de `FIM DE JOGO`; repetir com `REDUZIR EFEITOS`.
28. Chefes: a resistencia comeca em 90% e cai 5 a cada 3 s; os tiros inimigos sao faceis de ver; o `TIRO LETAL` parece uma agulha rosa.
29. Menus: navegar com teclado e mouse, confirmar, voltar, alternar opcoes, escolher melhoria e pausar/retomar; cada acao toca um unico som. Inimigos: cada tipo de tiro soa diferente.
30. Habilidades: meteoro causa dano uma vez; o cinturao destroi tiros inimigos; `GRANADA TORNADO` nivel 10 lanca duas granadas; o orbe solta os inimigos uma unica vez.
31. Bugigangas: cada melhoria aparece uma unica vez; com o `IMPULSO` melhorado o voo e longo, atira mais rapido sem gastar municao e pode ser guiado; a `COLETA DE MUNIÇÃO` devolve 1 de municao por abate.
32. Velocidade: a nave anda mais rapido por 2 s depois do `IMPULSO` (com `VELOCIDADE PÓS-IMPULSO`) e durante o `DILATADOR TEMPORAL` (com `VELOCIDADE FANTASMAGÓRICA`), voltando ao normal depois.
33. Tempo parado: ao usar o `DILATADOR TEMPORAL`, o circulo cresce a partir da nave e deixa o cenario cinza, o relogio faz um tique por segundo e o circulo volta no fim; conferir tambem pausado, com `REDUZIR EFEITOS` e no cooperativo.

## Exemplos concretos do codigo

Esta secao mostra como interpretar a estrutura atual antes de implementar novas funcoes.

### Criar um inimigo

Um inimigo recebe uma posicao, o estado de chefe e um subtipo opcional:

```js
const enemy = new Enemy(x, y, false, 'tank');
```

Exemplo de chefe:

```js
const boss = new Enemy(canvas.width / 2, 50, true);
```

Regras existentes:

- Todo inimigo recebe um `id` unico baseado em tempo e aleatoriedade.
- `isBoss` define o tipo como `boss`.
- Chefes comecam com `expValue = 50`; comuns comecam com `expValue = 1`.
- O tema e decidido pela variavel global `waveLevel`.
- Todo tipo precisa finalizar em `isDead = false`.

### Criar um projetil basico

O melhor ponto de extensao e `fireBasicProjectiles()`:

```js
fireBasicProjectiles(player, Math.atan2(
    nearestEnemy.y - player.y,
    nearestEnemy.x - player.x
));
```

Novos atributos de projeteis devem ser enviados dentro do objeto criado em `fireBasicProjectiles()`, por exemplo:

```js
{
    ...projetilBase,
    piercingCount: 0,
    elementalType: null,
    onHit: null
}
```

Toda nova mecânica que reaja ao acerto deve verificar `projectile.enemiesHit.has(enemy.id)` para evitar multiplos golpes indesejados no mesmo tiro.

### Tratar acerto e morte

O fluxo atual de dano ao inimigo e:

```js
const enemyDied = enemy.takeDamage(projectile.damage);

if (enemyDied) {
    enemy.isDead = true;
    handleEnemyDefeat(enemy, projectile.player);
}
```

Qualquer modificacao nesse fluxo deve manter a ordem:

1. Aplicar dano.
2. Confirmar se a vida chegou a zero.
3. Marcar `enemy.isDead = true`.
4. Chamar `handleEnemyDefeat()`.
5. Remover ou manter o projeteis conforme seu tipo.

Nao chamar `handleEnemyDefeat()` antes de marcar o inimigo como morto pode disparar efeitos ou pontuacoes repetidas.

### Criar efeito temporal

Os efeitos continuos sao armazenados em `specialEffects`:

```js
specialEffects.push({
    type: 'new_effect',
    x: player.x,
    y: player.y,
    radius: 100,
    damage: 10,
    timer: 0,
    duration: 3000,
    damageInterval: 500,
    lastDamageTime: Date.now(),
    player: player,
    hitEnemies: new Set()
});
```

Depois, a atualizacao deve ser feita no bloco correspondente de `gameFunctions.js`; somente inserir no array nao ativa dano, puxao, empurrao ou desenho.

### Adicionar uma melhoria basica

Para criar uma melhoria basica nova:

1. Acrescentar uma entrada em `upgradesToShow` dentro de `showUpgradeSelectionMenu()`.
2. Usar `type: 'basic'` e um `id` unico.
3. Implementar o caso em `applyBasicUpgrade()`.
4. Atualizar a HUD com `updateUI()`.
5. Recalcular danos derivados com `updateSpecialAbilityDamages()` quando necessario.

Exemplo de melhoria hipotetica:

```js
upgradesToShow.push({
    type: 'basic',
    id: 'armor',
    name: '+5 ARMADURA',
    description: '<br> Reduz dano recebido em 5 pontos.<br>'
});
```

O comportamento real ainda precisaria ser definido em `applyBasicUpgrade()` e no calculo de `takeDamage()`.

### Adicionar uma melhoria especial

Para uma habilidade especial:

1. Criar o objeto em `Player.specialAbilities`.
2. Adicionar o nome em `SPECIAL_ABILITIES`.
3. Criar o comportamento em `Player.updateSpecialAbilities()`.
4. Implementar nivelamento em `applySpecialUpgrade()`.
5. Calcular dano em `calculateSpecialAbilityDamage()`.
6. Mostrar nivel e descricao na HUD.

Exemplo de estrutura:

```js
nova_habilidade: {
    level: 0,
    timer: 0,
    interval: 5000,
    originalInterval: 5000,
    damageInterval: 500,
    maxLevel: 10,
    description: 'Descricao da nova habilidade'
}
```

### Adicionar uma lendaria

Uma lendaria deve possuir apenas um nivel e aparecer no menu quando `player.level % 10 === 0`.

Passos:

1. Adicionar `legendaryAbilitiesLevels.nova_lendaria`.
2. Adicionar a entrada em `LEGENDARY_ABILITIES`.
3. Adicionar a descricao em `legendaryToDisplayDescription()`.
4. Implementar o efeito em `applyLegendaryCommand()`.
5. Mostrar o nome em `updateUI()` e nas estatisticas finais.

Exemplo:

```js
const LEGENDARY_NOVA = {
    id: 'escudo',
    name: 'ESCUDO',
    displayName: 'ESCUDO',
    description: 'Concede 10 segundos de invulnerabilidade.',
    maxLevel: 1
};
```

### Pausar a partida

Qualquer novo menu que apareca durante uma partida deve preservar a pausa:

```js
gamePaused = true;
upgradeSelectionMenuVisible = true;
menu.style.display = 'flex';
```

Ao fechar:

```js
menu.style.display = 'none';
upgradeSelectionMenuVisible = false;
gamePaused = false;
```

Menus modais nunca devem chamar `resetGame()` automaticamente ao serem fechados.

### Atualizar a HUD

Apos modificacao estatica:

```js
updateUI();
```

Para informar uma nova habilidade na HUD, altere os blocos de `p1-abilities` e `p2-abilities`, caso ela apareca para ambos os jogadores.

### Exemplos de resultados

Exemplo de combinacao basica:

- Jogador 1: dano 24, dois projeteis, +CLONAGEM.
- Resultado: quatro projeteis totais sao criados pelo disparo; dois no sentido do alvo e dois na direcao oposta.

Exemplo de chefes:

- Onda 10: chefe com `bossCount = 2`, portanto vida inicial aproximadamente `700 + 1400 = 2100`, antes dos modificadores da onda.
- Onda 50: nenhum inimigo comum permanece quando o Senhor do Caos surge.

Exemplo de melhoria especial:

- ZAP no nivel 1 atinge 3 alvos.
- ZAP no nivel 10 atinge 12 alvos e paralisa inimigos sobreviventes.
- A mesma habilidade teve intervalos reduzidos por nivel em `applySpecialUpgrade()`.

Exemplo de EXP:

- O jogador tem 7 EXP com requisito 8.
- Um orbe comum concede 1 EXP.
- O jogador chega a 8 EXP e dispara `levelUp()`.
- Ao subir, o requisito anterior passa a 11 no estado atual e o excesso nao e acumulado além do valor usado para subir.

## Ciclo de vida detalhado

### Inicializacao

- `window.onload` exibe a tela de titulo.
- A primeira tecla ou clique remove a tela de titulo.
- `showMainMenu()` configura o menu principal e a navegacao.
- Ao escolher 1 ou 2 jogadores, `startGame()` cria os objetos `Player`.

### Reinicio

`startGame()` limpa os arrays de entidades e reinicializa:

- tempo;
- eliminacoes;
- contador de pocao;
- onda;
- chefes;
- intervalo de spawn;
- estado de derrota/vitoria.

`resetGame()` apenas limpa entidades globais e para o temporizador de 1 segundo. O retorno ao menu e feito separadamente por `showMainMenu()`.

### Loop

O loop principal segue esta ideia:

```text
requestAnimationFrame(gameLoop)
    -> verifica gameRunning
    -> calcula deltaTime
    -> se nao esta pausado: update(deltaTime)
    -> draw()
    -> agenda o proximo frame
```

Evite criar mais de um loop simultaneo ao iniciar partidas consecutivamente. `startGame()` chama `requestAnimationFrame(gameLoop)` uma vez por nova partida.

## Problemas conhecidos a verificar

- GATILHO VELOZ so aplica a reducao de 1 s de recarga a uma habilidade ja adquirida depois da proxima melhoria dela (nunca em habilidades no nivel maximo). Corrigir deixa a lendaria mais forte: precisa de decisao.
- O menu de melhorias so aceita mouse: a navegacao por teclado procura overlays com `display: flex` e ele usa `block`.
- A melhoria de bugiganga exibida como "MATRIZ DE HOMEM" parece erro de traducao.
- As habilidades lendarias sao bloqueadas por escolha, mas nao existe uma tela historica persistente de builds.
- Nao existe salvamento da partida nem de pontuacoes; apenas configuracoes podem ser salvas (opcional).
- O HTML utiliza dois menus de upgrade/pause separados de um sistema centralizado unico.

## Convencao de nomes

- IDs de habilidades, melhorias e bugigangas: ingles em snake_case (`lethal_shot`, `tactical_boomerang`).
- Variaveis e propriedades JavaScript: camelCase.
- Portugues apenas nos textos exibidos e nos termos de dominio dos inimigos (`comum`, `tanque`, `fragil`).

## Padrao recomendado para novos recursos

Antes de implementar, especifique:

1. Nome interno em snake_case.
2. Nome exibido em portugues.
3. Tipo: basica, especial, lendaria ou inimigo.
4. Valor inicial.
5. Nivel maximo.
6. Formula de dano.
7. Duracao e cooldown.
8. Interacao com projeteis especiais.
9. Interacao entre jogadores.
10. Efeitos visuais.
11. Comportamento no nivel maximo.
12. Indicacao na HUD.
13. Resultado nas estatisticas finais.
14. Casos de teste manual.

Exemplo de especificacao completa:

```text
Nome interno: drone_magnetico
Nome exibido: DRONE MAGNETICO
Tipo: habilidade especial
Nivel inicial: 0
Nivel maximo: 10
Dano: dano do jogador * 0.8 + 2
Cooldown: 6000 ms, reduzido por nivel
Comportamento: orbita o jogador e ataca o inimigo mais proximo
Interacao: apenas projeteis criados pela habilidade
Nivel maximo: cria duas copias orbitando
HUD: mostra nivel atual e nome
Estatisticas finais: mostra Nvl.X
```

## PARA MELHORAR

Esta secao funciona como o backlog oficial de melhorias do projeto. O Claude podera usar estas ideias para analisar e melhorar o jogo, implementar melhorias solicitadas, corrigir problemas ligados a elas e adicionar novas ideias proprias.

O Claude podera tambem editar esta secao diretamente: ao implementar uma melhoria completa, deve substitui-la pela versao aplicada ou remover o item duplicado, registrar o que foi feito e, se a melhoria gerar uma nova oportunidade, substituir a antiga por uma melhoria mais precisa. Quando uma melhoria ja estiver implementada, ela nao deve permanecer como trabalho pendente com o mesmo texto. Isso significa que o Claude deve sobrescrever itens antigos conforme novas melhorias forem implementadas, em vez de apenas acumular ideias obsoletas.

Formato recomendado para novas entradas:

```text
- [STATUS][CATEGORIA] TITULO
  - Problema atual:
  - Objetivo:
  - Arquivos esperados:
  - Comportamento desejado:
  - Criterio de conclusao:
  - Nota de implementacao:
```

Statuses permitidos:

- `[PENDENTE]`: ainda nao implementado.
- `[EM ANDAMENTO]`: esta sendo implementado.
- `[IMPLEMENTADO]`: concluido e verificado.
- `[BLOQUEADO]`: requer decisao ou informacao externa.
- `[DESCARTADO]`: nao sera implementado por motivo registrado.

Categorias permitidas:

- `[BALANCEAMENTO]`: dano, vida, velocidade, EXP, cooldown, spawn, dificuldade e progressao.
- `[BUGS]`: erros reproduziveis, comportamentos quebrados e inconsistencias.
- `[DESIGN]`: direcao visual e de produto, identidade, narrativa e hierarquia das mecanicas.
- `[UI/UX]`: legibilidade, navegacao, feedback, menus, HUD, onboarding e experiencia do usuario.
- `[IDEIAS PARA O JOGO]`: novos recursos, modos, personagens, sistemas e mecânicas criativas.
- `[CONTROLES]`: teclado, mouse, toque, gamepad, remapeamento e navegacao alternativa.
- `[INPUT]`: captura de teclas, repeticao, debounce, gestos e conflitos de comando.
- `[MECANICAS]`: regras de combate, movimento, dano, morte, cura e sobrevivencia.
- `[COMBATE]`: tiros, projeteis, acertos, ricochete, perfuracao, area e efeitos.
- `[INIMIGOS]`: atributos, variantes, subtipos, perseguicao e colisoes.
- `[IA]`: escolha de alvo, agrupamento, desvio, dificuldade adaptativa e chefes.
- `[CHEFES]`: fases, vida, ataques, recompensas, aparicao e vitoria.
- `[ONDAS]`: duracao, quantidade, spawn, progressao e transicoes.
- `[SPAWN]`: pontos de surgimento, densidade, lotes, limites e distribuicao.
- `[UPGRADES]`: melhorias basicas, especiais, lendarias, oferta e evolucao.
- `[PROGRESSAO]`: niveis, EXP, requisitos, desbloqueios e curva de poder.
- `[COOP]`: cooperativo, revive, compartilhamento, espectador e pontuacao.
- `[SISTEMAS]`: mecanismos conectados, como partida, pausa, upgrade, audio e resumo.
- `[CODIGO]`: organizacao geral, legibilidade, convencoes e manutencao.
- `[ARQUITETURA]`: separacao de responsabilidades, dependencias e fluxo da aplicacao.
- `[CLASSES]`: responsabilidades e mudancas nas classes existentes ou futuras.
- `[OBJETOS]`: estruturas de projeteis, orbes, efeitos, entidades e configuracoes.
- `[MODULARIZACAO]`: divisao em modulos, funcoes reutilizaveis e arquivos especializados.
- `[PERFORMANCE]`: velocidade de atualizacao, FPS, custo de quadro e escalabilidade.
- `[OTIMIZACAO]`: melhorias de algoritmos, loops, filtros e calculos repetidos.
- `[MEMORIA]`: vazamentos de referencias, timers, URLs, imagens, audio e colecoes.
- `[RENDERIZACAO]`: desenho no canvas, camadas, clipping e composicao.
- `[CANVAS]`: tamanho, redimensionamento, coordenadas, escala, limites e resolucao.
- `[ANIMACAO]`: interpolacao, rotacao, recoil, transicoes e movimento temporal.
- `[PARTICULAS]`: explosoes, rastros, veneno, poeira, brilho e limpeza visual.
- `[VISUAIS]`: identidade grafica, cores, formas, fontes, simbolos e estilo retro/neon.
- `[AUDIO]`: trilhas, efeitos, volume, mute, preloading e troca de cena.
- `[MUSICA]`: trilha padrao, musica customizada, loop e transicao.
- `[EFEITOS SONOROS]`: tiros, dano, EXP, upgrades, chefes e interface.
- `[PAUSA]`: congelamento, retomada, menus modais e pausa automatica.
- `[MENUS]`: navegacao, estado, retorno, confirmacoes e selecao.
- `[HUD]`: vida, EXP, dano, velocidade, tempo, ameaca e habilidades.
- `[ESTATISTICAS]`: resultados, eliminacoes, tempo, dano causado e desempenho.
- `[PONTUACAO]`: ranking, multiplicadores, recompensas e comparacao de partidas.
- `[COLECOES]`: arrays, sets e estruturas usadas para entidades e efeitos.
- `[COLISOES]`: deteccao entre jogador, inimigo, projetil, orbe e efeitos.
- `[FISICA]`: empurrao, puxao, velocidade, rotacao e trajetoria.
- `[ESTADOS]`: transicoes entre titulo, menu, jogo, pausa e tela final.
- `[MAQUINA DE ESTADOS]`: controle formal das cenas e estados permitidos.
- `[SISTEMA DE EVENTOS]`: eventos de entrada, dano, derrota, upgrade e fim de partida.
- `[SISTEMA DE AUDIO]`: gerenciamento centralizado de musicas e efeitos.
- `[SISTEMA DE SALVAMENTO]`: persistencia de progresso e configuracoes.
- `[PERSISTENCIA]`: armazenamento local, exportacao e restauracao.
- `[CONFIGURACOES]`: volume, controles, acessibilidade, nomes e aparencia.
- `[DADOS]`: validacao, serializacao, formato e integridade.
- `[TESTES]`: unitarios, integracao, E2E, snapshots e regressao.
- `[QA]`: roteiros de validacao, casos de borda e verificacoes manuais.
- `[DEBUG]`: logs, painel de desenvolvimento e inspetores.
- `[LOGGING]`: niveis de log, mensagens estruturadas e diagnostico.
- `[FERRAMENTAS]`: scripts auxiliares, runner, lint, formatacao e build.
- `[BUILD]`: empacotamento, assets, servidor local e distribuicao.
- `[DEPLOY]`: hospedagem estatica, caminhos, cache e atualizacao.
- `[DEPENDENCIAS]`: bibliotecas externas, versoes e substituicao.
- `[SEGURANCA]`: nomes personalizados, arquivos locais, URLs e dados da pagina.
- `[VALIDACAO]`: entrada, estado, limites e valores invalidos.
- `[ACESSIBILIDADE]`: contraste, foco, tamanho, teclado, cores e movimento.
- `[RESPONSIVIDADE]`: adaptacao a janela, proporcao e redimensionamento.
- `[MOBILE]`: dispositivos moveis, orientacao, toque e desempenho.
- `[COMPATIBILIDADE]`: navegadores, sistemas operacionais e APIs disponiveis.
- `[INTERNACIONALIZACAO]`: idiomas, textos, formatos e localizacao.
- `[DOCUMENTACAO]`: README, guia tecnico, comentarios e Claude.md.
- `[MANUTENCAO]`: melhorias que facilitam correcoes futuras.
- `[REFATORACAO]`: reorganizacao sem alterar comportamento.
- `[DEBITO TECNICO]`: solucoes temporarias e riscos conhecidos.
- `[BACKWARD COMPATIBILITY]`: preservacao de comportamento, saves e recursos antigos.
- `[RELATORIO DE ERRO]`: diagnostico reproduzivel e informacoes para correcao.
- `[CONTROLE DE QUALIDADE]`: verificacoes obrigatorias antes de concluir.
- `[ASSETS]`: imagens, fontes, icones, audio, arquivos locais e recursos visuais.
- `[IMAGENS]`: avatares, previews, carregamento, recorte e exibicao.
- `[FONTES]`: tipografia, peso, legibilidade e carregamento remoto.
- `[ICONES]`: simbolos, estados, indicadores e reconhecimento visual.
- `[ERGONOMIA]`: conforto de uso, esforco do jogador e repeticao de comandos.
- `[FEEDBACK]`: resposta visual, sonora, textual e tactil a acoes do jogador.
- `[JOGABILIDADE]`: clareza do objetivo, fluxo, ritmo, desafio e satisfacao.
- `[MODO DE JOGO]`: sobrevivencia, cooperativo, contra o tempo ou desafios futuros.
- `[ECONOMIA]`: recursos, recompensas, custos, risco e troca.
- `[RECOMPENSAS]`: EXP, pocoes, upgrades, loot e incentivos.
- `[TELEMETRIA]`: coleta local opcional de eventos e metricas de uso.
- `[ANALYTICS]`: analise de partidas, ondas, builds e escolhas.
- `[PRIVACIDADE]`: dados armazenados, informacoes pessoais e consentimento.
- `[RECUPERACAO]`: reconexao, reinicio, fallback e recuperacao de falhas.
- `[TRATAMENTO DE ERROS]`: mensagens, excecoes, estados invalidos e fallbacks.
- `[FALLBACK]`: alternativa quando audio, imagem, fonte ou API nao estiver disponivel.
- `[CONTROLE DE VERSAO]`: historico, diffs, branches e mudancas compativeis.
- `[CODE REVIEW]`: revisao de corretude, regressao, estilo e impacto.
- `[PADROES DE PROJETO]`: factories, observers, state, strategy e outras estruturas adequadas.
- `[DIRETRIZES DE IMPLEMENTACAO]`: regras de implementacao, testes e documentacao.

Ao implementar um item, o Claude deve:

1. Atualizar a implementacao no codigo.
2. Executar os testes ou a validacao manual necessaria.
3. Substituir ou remover o mesmo item antigo desta secao.
4. Registrar o arquivo principal alterado.
5. Descrever o comportamento novo em poucas linhas.
6. Adicionar um novo caso de validacao apropriado.

### Sugestoes prioritarias

- [IMPLEMENTADO][CLASSES][ARQUITETURA][CODIGO] Ciclo de vida da partida no objeto Game
  - Arquivos alterados: `js/gameFunctions.js`, `tests/game.test.js`.
  - Comportamento novo: `Game.start/pause/resume/end/returnToMenu`; `resetMatchState()` e o unico ponto que limpa o estado da partida; `loopToken` impede dois loops. `startGame()`, `resetGame()` e `endGameSession()` sao atalhos. Pausar nao consome mais o tempo das bugigangas.
  - Validacao: item 22 da validacao manual.
  - Nova oportunidade: mover o estado (arrays e contadores) para dentro de `Game`, que hoje continua em variaveis globais.

- [IMPLEMENTADO][TESTES][QA][CONTROLE DE QUALIDADE] Testes automatizados do nucleo
  - Arquivos criados: `package.json`, `tests/` (loader + 5 arquivos de teste).
  - Comportamento novo: `npm test` roda 162 testes deterministas, sem dependencias (todos passam). Cobrem jogador (valores iniciais, EXP, nivel, dano, invulnerabilidade, municao), inimigos (temas, classes, escalamento, chefes, perseguicao), ondas (contagem, lotes, chefes, onda 50), helpers (`escapeHTML`, `sanitizePlayerName`, dificuldade, `debugLog`), estado global/menus e persistencia de configuracoes.
  - Validacao: item 13 da validacao manual.

- [IMPLEMENTADO][BUGS][CONTROLE DE QUALIDADE] Correcoes de bugs e integracao continua
  - Arquivos alterados: `js/gameFunctions.js`, `js/enemy.js`, `tests/`, `package.json`; criado `.github/workflows/tests.yml` na raiz do repositorio.
  - Comportamento novo: a copia da CLONAGEM respeita o limite de 5 projeteis; `enemiesDefeated` e `gameTime` sao declaradas; `spawnEnemy()` usa o tamanho do mundo declarado; `hideAllMenus()` fecha o menu de equipamentos e `Esc` volta dele ao menu principal; redimensionar a janela confina os jogadores no mundo (antes puxava a nave para o canto); a tela final respeita o teto de 10 tiros/s (`getShotsPerSecondText()`); removida a leitura morta de `window.players`; o GitHub Actions roda `npm test` com Node 22 (so vale apos o push).
  - Validacao: itens 20 e 21 da validacao manual.

- [IMPLEMENTADO][DOCUMENTACAO][BALANCEAMENTO] Sincronizar este documento com o codigo atual
  - Comportamento novo: as secoes de jogador, EXP, cura, ondas, surgimento, chefes, classes de inimigos e dano das habilidades descrevem o codigo atual.

- [IMPLEMENTADO][BALANCEAMENTO][BUGS] Decisoes de jogo tomadas
  - Arquivos alterados: `js/gameFunctions.js`, `tests/fixes.test.js`.
  - Comportamento novo: `+1 PROJETIL` deixa de ser oferecido com 5; o codigo morto de orbes de EXP e pocao foi removido (a cura aos 35 abates continua); os parametros de orbita ignorados saíram de `spawnEnemy()`; `Esc` nao fecha o menu de melhorias. Corrigido o erro `wasFirstUnlock is not defined`, que impedia a ativacao imediata e a atualizacao da HUD ao escolher uma habilidade especial.
  - Validacao: item 23 da validacao manual.

- [IMPLEMENTADO][DEBUG][LOGGING][CODIGO] Reduzir logs de debug
  - Arquivos alterados: `js/enemy.js` (definicao), `js/gameFunctions.js`.
  - Comportamento novo: `DEBUG_MODE` (ligado com `?debug=1`) e `debugLog()` substituem todos os `console.log`; `console.error`/`console.warn` foram mantidos.
  - Verificado: console vazio durante uma partida no navegador.
  - Validacao: item 14 da validacao manual.

- [IMPLEMENTADO][BALANCEAMENTO][CONFIGURACOES][CODIGO] Tabela central de balanceamento
  - Arquivo principal: `js/balance.js` (`BALANCE`, imutavel), com `tests/balance.test.js`.
  - Comportamento novo: jogador, melhorias, inimigos, chefes, ondas, municao, dano e recarga das habilidades, bugigangas e cooperativo saem de uma tabela. Nenhum valor mudou.
  - Nova oportunidade: levar para a tabela os numeros que ainda estao no codigo (lendarias, efeitos por nivel, melhorias de bugigangas).

- [IMPLEMENTADO][DOCUMENTACAO][CODIGO][VALIDACAO] Nomes internos padronizados
  - Arquivos alterados: `js/`, `tests/`.
  - Comportamento novo: `lethal_shot`, `tactical_boomerang`, `potentializer` e variaveis em camelCase, seguindo a secao "Convencao de nomes". Textos exibidos nao mudaram.

- [IMPLEMENTADO][AUDIO][MEMORIA][SEGURANCA][BUGS] Tratamento de audio local
  - Arquivo alterado: `js/gameFunctions.js`.
  - Comportamento novo: `releaseCustomMusicURL()` revoga a URL anterior ao trocar, remover ou parar a musica. `Tocando:` mostra o nome do arquivo em vez do UUID do blob. Corrigido o bug do botao `LIGAR/DESLIGAR MÚSICA`, que nunca desligava.
  - Validacao: item 18 da validacao manual.

- [IMPLEMENTADO][SEGURANCA][VALIDACAO] Protecao contra injecao de HTML em nomes
  - Arquivos alterados: `js/gameFunctions.js`, `SHOOT  N' SURVIVE.html`.
  - Comportamento novo: `escapeHTML()` no titulo do menu de melhorias e na tela final; `sanitizePlayerName()` com limite de 16 caracteres e nome padrao quando vazio; `maxlength="16"` nos campos.
  - Verificado no navegador: nome com `<img onerror>` aparece como texto e nada e executado.
  - Validacao: item 17 da validacao manual.

- [IMPLEMENTADO][ACESSIBILIDADE][UI/UX][CONFIGURACOES] Painel de acessibilidade
  - Arquivos alterados: `SHOOT  N' SURVIVE.html`, `css/style.css`, `js/gameFunctions.js`.
  - Comportamento novo: menu `ACESSIBILIDADE` (principal e pausa) com alto contraste, HUD grande e reducao de efeitos. Detalhes na secao "Acessibilidade".
  - Verificado no navegador: abrir pela pausa mantem o jogo pausado e o tempo parado.
  - Validacao: itens 15 e 19 da validacao manual.

- [IMPLEMENTADO][PERSISTENCIA][SISTEMA DE SALVAMENTO][CONFIGURACOES] Persistencia local opcional
  - Arquivos alterados: `js/gameFunctions.js`, `SHOOT  N' SURVIVE.html`, `css/style.css`.
  - Comportamento novo: checkbox no `PERSONALIZAR`, desligado por padrao. Salva volume, musica, nomes e acessibilidade em `localStorage` (`snsSettings`), com validacao ao carregar. Imagens e audio nao sao salvos.
  - Verificado no navegador: as configuracoes voltam apos recarregar.
  - Validacao: item 16 da validacao manual.
  - Complemento: a mesma opcao aparece tambem nos menus de musica e de acessibilidade, sempre sincronizada.

- [IMPLEMENTADO][COOP][MECANICAS][PROGRESSAO] Queda e reanimacao no cooperativo
  - Arquivos alterados: `js/player.js`, `js/gameFunctions.js`, `css/style.css`, `tests/coop.test.js`.
  - Comportamento novo: ver "Dois atiradores". O modo solo nao mudou.
  - Validacao: item 24 da validacao manual.

- [IMPLEMENTADO][BALANCEAMENTO][HUD][UI/UX] Indicador de dificuldade estimada
  - Arquivos alterados: `js/enemy.js`, `js/gameFunctions.js`, `css/style.css`, `SHOOT  N' SURVIVE.html`.
  - Comportamento novo: as formulas do construtor de `Enemy` viraram funcoes puras (`getEnemyThemeForWave`, `getEnemyClassBaseStats`, `getThemeSpeedMultiplier`, `scaleEnemyHealth`, `scaleEnemyDamage`), reutilizadas por `estimateCommonEnemyStats()`. A equivalencia com o construtor antigo foi verificada em 680 combinacoes, sem diferencas. A HUD mostra `DIFICULDADE` com cor por faixa. `positionPauseButton()` evita que o `PAUSAR` sobreponha o painel.
  - Validacao: item 19 da validacao manual e testes em `tests/`.
  - Complemento: o texto tambem mostra a densidade de surgimento (ex.: `4 a cada 0.5s`).

- [IMPLEMENTADO][VISUAIS][RENDERIZACAO][UI/UX] Refatoracao visual em pixel art
  - Arquivos: `js/pixelart.js`, `js/pixelscene.js`, `css/pixel.css`, `js/enemy.js`, `js/player.js`, `tests/render.test.js`.
  - Comportamento novo: ver "Visual em pixel art". Regras, raios e balanceamento nao mudaram.
  - Validacao: abrir menus, partida, menu de melhorias, pausa, tela final e alto contraste.

- [IMPLEMENTADO][BUGS][UPGRADES] Habilidade especial recem desbloqueada quebrava o jogo
  - Arquivo principal: `js/gameFunctions.js`, com teste em `tests/fixes.test.js`.
  - Comportamento novo: `activateSpecialAbilityInstantly()` apenas completa o temporizador; a habilidade dispara no quadro seguinte pelo caminho normal.

- [IMPLEMENTADO][VISUAIS][INIMIGOS][CHEFES][ANIMACAO] Novos modelos, habilidades de chefes e animacoes de ataque
  - Arquivos: `js/enemyart.js`, `js/bosses.js`, `js/enemy.js`, `js/balance.js`, `tests/bosses.test.js`.
  - Comportamento novo: ver "Habilidades especiais dos chefes" e "Visual em pixel art".
  - Validacao: item 25 da validacao manual.
  - Nova oportunidade: ajustar o balanceamento das habilidades depois de partidas reais.

- [IMPLEMENTADO][CHEFES][BUGS] Atributos do Senhor do Caos
  - Arquivos alterados: `js/enemy.js`, `js/balance.js`, `tests/enemy.test.js`.
  - Comportamento novo: 15000 de vida e 50 de dano de contato (o projetil do chefe continua com o dano proprio).

- [IMPLEMENTADO][SISTEMA DE AUDIO][EFEITOS SONOROS] Efeitos sonoros
  - Arquivos: `js/sfx.js` (novo), `js/gameFunctions.js`, `js/player.js`, `js/enemy.js`, `js/bosses.js`, HTML, `css/pixel.css`, `tests/sfx.test.js`.
  - Comportamento novo: ver "Efeitos sonoros". Corrigido: `A`/`D` nao ajustava o volume no menu de musica.
  - Validacao: item 26 da validacao manual.

- [IMPLEMENTADO][ANIMACAO][FEEDBACK][CHEFES] Reacoes a dano e derrota dos chefes
  - Arquivos: `js/fx.js` (novo), `js/gameFunctions.js`, `js/player.js`, `js/enemy.js`, `js/pixelscene.js`, `tests/fx.test.js`.
  - Comportamento novo: ver "Reacoes a dano e derrotas".
  - Validacao: item 27 da validacao manual.

- [IMPLEMENTADO][VISUAIS][CHEFES][BALANCEAMENTO] Tiros inimigos visiveis, agulha rosa e resistencia dos chefes
  - Arquivos: `js/pixelart.js`, `js/pixelscene.js`, `js/enemy.js`, `js/enemyart.js`, `js/balance.js`, `tests/bosses.test.js`.
  - Comportamento novo: ver "Chefes", "TIRO LETAL" e "Visual em pixel art".
  - Validacao: item 28 da validacao manual.
  - Nova oportunidade: conferir em partidas reais se a resistencia inicial nao alonga demais as lutas.

- [IMPLEMENTADO][SISTEMA DE AUDIO][EFEITOS SONOROS][MENUS] Sons de menu, tiros inimigos e etapas das habilidades
  - Arquivos: `js/sfx.js`, `js/gameFunctions.js`, `js/enemy.js`, `js/player.js`, `tests/sfx.test.js`.
  - Comportamento novo: ver "Efeitos sonoros". Volume geral e sons baixos aumentados; a pausa nao corta a interface; o som de meteoro passou do voo para o impacto.
  - Validacao: item 29 da validacao manual.

- [IMPLEMENTADO][BUGS][COMBATE] Quatro falhas em habilidades
  - Arquivos: `js/gameFunctions.js`, `js/player.js`, `js/sfx.js`, `tests/ability-fixes.test.js`.
  - Comportamento novo: o meteoro causa dano (e conta a derrota) uma unica vez; o Cinturao de Asteroides destroi os tiros inimigos; a granada extra do Tornado nivel 10 e disparada, espelhada pelo centro da tela; o Orbe Gravitacional aplica o dano de soltura uma vez e nao captura enquanto desaparece.
  - Validacao: item 30 da validacao manual.
  - Nova oportunidade: conferir em partidas reais o equilibrio do meteoro (metade do dano anterior) e do Tornado nivel 10.

- [IMPLEMENTADO][UPGRADES][MECANICAS] Melhorias unicas de bugiganga, novo IMPULSO e Coleta de Municao
  - Arquivos: `js/gameFunctions.js`, `js/player.js`, `js/balance.js`, `js/sfx.js`, `tests/gadget-upgrades.test.js`.
  - Comportamento novo: ver "Bugigangas cosicas" e "COLETA DE MUNICAO". A HUD e as cores listam as lendarias a partir de `LEGENDARY_ABILITIES`.
  - Validacao: item 31 da validacao manual.
  - Nova oportunidade: avaliar em partidas reais a imunidade do voo longo, ja que a recarga de 3 s conta a partir da ativacao.

- [IMPLEMENTADO][BUGS][MECANICAS] Bonus de velocidade das bugigangas
  - Arquivos: `js/player.js`, `js/gameFunctions.js`, `js/balance.js`, `tests/gadget-upgrades.test.js`.
  - Comportamento novo: `VELOCIDADE PÓS-IMPULSO` (+25% por 2 s apos o voo) e `VELOCIDADE FANTASMAGÓRICA` do Dilatador (+75% durante o efeito) passam a alterar o movimento; os multiplicadores sao aplicados antes de calcula-lo.
  - Validacao: item 32 da validacao manual.

- [IMPLEMENTADO][VISUAIS][EFEITOS SONOROS][ANIMACAO] Tempo parado no Dilatador Temporal
  - Arquivos: `js/pixelscene.js`, `js/gameFunctions.js`, `js/sfx.js`, `tests/render.test.js`.
  - Comportamento novo: ver "DILATADOR TEMPORAL". So visual e sonoro; as regras da bugiganga nao mudaram.
  - Validacao: item 33 da validacao manual.
