/* Fases do jogo. Cada texto é uma linha do mapa (10 linhas, 18 px por quadradinho).
   #  chão        ^  espinho      o  moeda       F  bandeira
   s  bicho que anda (pule na cabeça)            v  morcego (serve de degrau)
   r  serra que sobe e desce     h  serra que vai para os lados
   m  mola        M  plataforma que anda para os lados     V  plataforma que sobe e desce
   Ao criar ou mudar fases, atualize os limites em supabase.sql. */
const fases=[
 // fase 1
 [ "","","","",
   "                         ooo            ",
   "               ooo      #####           ",
   "         ooo   #####                   F",
   "        #####                        ###",
   "          ^^      ^^                 ###",
   "#".repeat(23)+"  "+"#".repeat(15) ],
 // fase 2
 [ "","","","",
   "            ooo                         ",
   "     ooo   #####        ooo            F",
   "    #####                #####       ###",
   "                  ####               ###",
   "      ^^^    ^^                  ^^  ###",
   "#".repeat(10)+"  "+"#".repeat(8)+"  "+"#".repeat(8)+"  "+"#".repeat(10) ],
 // fase 3
 [
   "",
   "",
   "",
   "",
   "",
   "             ooo       ooo",
   "        ooo       oo        oo        F",
   "             ###       ###           ###",
   "                                 ^^  ###",
   "########   ######    ######    #########" ],
 // fase 4
 [
   "",
   "",
   "",
   "                   ooo",
   "             ooo   ###   ooo",
   "             ###         ###",
   "        ooo                   oo",
   "        ###                   ##",
   "     ^^                              F",
   "############                    ########" ],
 // fase 5
 [
   "",
   "",
   "",
   "",
   "           oo         oo",
   "                                      F",
   "      ooo  ## oo      ##  oo        ####",
   "                                    ####",
   "      ^^^    ^^^^  ^^^   ^^^^   ^^^ ####",
   "########################################" ],
 // fase 6
 [
   "",
   "",
   "",
   "",
   "",
   "                o",
   "           o         o    o    o",
   "                #",
   "      ^^                  #         ^ F",
   "#########     #####     #####     ######" ],
 // fase 7
 [
   "",
   "",
   "",
   "",
   "                       o",
   "           o     oo     ^    oo",
   "                       ###",
   "          ###    ##          ##       F",
   "                                 #######",
   "#######                          #######" ],
 // fase 8
 [
   "",
   "",
   "",
   "                        oo",
   "              oo",
   "         oo        oo   ##   oo",
   "              ##",
   "         ##        ##        ##",
   "                                     F",
   "######                            ######" ],
 // fase 9
 [
   "",
   "",
   "",
   "               oo          oo",
   "",
   "         oo    ##    oo    ##",
   "                                      F",
   "         ##          ##           ######",
   "",
   "#####^^^^^^^^^^^^^^^^^^^^^^^^^^^^^######" ],
 // fase 10
 [
   "",
   "",
   "               ^^    oo",
   "",
   "               oo    ##     oo",
   "",
   "         oo    ##           ##        F",
   "                                  ######",
   "         ##          ^",
   "#####^^^^^^^^^^^^^^^^^^^^^^^^^^^^^######" ],
 // fase 11 (hardcore)
 [
   "",
   "",
   "",
   "",
   "                     o",
   "         o     o           o",
   "                     #                F",
   "         #     #           #      ######",
   "",
   "#####^^^^^^^^^^^^^^^^^^^^^^^^^^^^^######" ],
 // fase 12 (hardcore)
 [
   "            ^       ^",
   "",
   "",
   "",
   "                 o       o",
   "         oo                    o",
   "                                      F",
   "         ##     ###     ###    #  ######",
   "",
   "#####^^^^^^^^^^^^^^^^^^^^^^^^^^^^^######" ],
 // fase 13 (hardcore)
 [
   "                 ^     ^",
   "",
   "              o           o",
   "",
   "         o    #     o     #    o",
   "",
   "         #          #          #       F",
   "                                  ######",
   "                                     ^",
   "#####^^^^^^^^^^^^^^^^^^^^^^^^^^^^^######" ],
 // fase 14 (hardcore)
 [
   "             ^      ^     ^",
   "",
   "",
   "                o            o",
   "",
   "          o     #      o     #",
   "                                      F",
   "          #            #          ######",
   "",
   "#####^^^^^^^^^^^^^^^^^^^^^^^^^^^^^######" ],
 // fase 15 (hardcore)
 [
   "            ^          ^^    ^",
   "",
   "                    o",
   "                                o",
   "               o    #",
   "         o                o     #     F",
   "               #                     ###",
   "         #                #",
   "         ^",
   "#####^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^" ],
 // fase 16: bichos (pule na cabeça deles)
 [
   "",
   "",
   "",
   "                  oo                        ooo",
   "                   s                         s",
   "                  ####              oo     #####",
   "                               oo   ##",
   "      ooo                  o                         o",
   "        s        ^  s   #       s        ^ s   s  ^         F",
   "###########   ############    #####    ############    #######" ],
 // fase 17: molas e plataformas que andam
 [
   "",
   "                         o  ^",
   "         oo            o   ###    o                o",
   "        ####    oo                                   ^",
   "                                      oo             ##",
   "                M      m          V   ##   ooo",
   "                      ###                         m",
   "                                            M    ##",
   "     m                                                        F",
   "#######^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^#######" ],
 // fase 18: serras
 [
   "",
   "",
   "",
   "                                 o",
   "                              oo     oo             r",
   "           oo        oo          r             oo",
   "      o r          r   r  o   h      h       r     o    r",
   "                                                   ##",
   "           ^                               ^     ^          F",
   "##############   ########   ####   ####   ########    ########" ],
 // fase 19: morcegos (use a cabeça deles de degrau)
 [
   "",
   "",
   "                                o",
   "                   o    o   o             r    o   o",
   "          o   o                 v   oo",
   "                   s    v   v       ##         v   v   oo",
   "          v   v   ###                     M            ##",
   "",
   "                                                                F",
   "#######^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^#######" ],
 // fase 20: BOSS
 [
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "####################" ]
].map(f=>{const w=Math.max(...f.map(r=>r.length)),larg=w>20?Math.max(w,40):20;return f.map(r=>r.padEnd(larg))});
const BOSS=fases.length-1;                       // a última fase é a do boss
const mundoDe=n=>n>=15?'noite':n>=10?'neve':n>=5?'deserto':'campo';
