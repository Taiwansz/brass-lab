# BRASS LAB

Bancada acústica interativa em **3D WebGL (Three.js offline)**, sintetizador físico em **Web Audio API** (zero samples externos) e afinador cromático **YIN** por microfone, construída em Português do Brasil para **Trompete em Sib (3 pistos)**, **Flugelhorn em Sib (3 pistos)** e **Tuba em Sib (4 pistos)**.

## Recursos Principais

- **Física Acústica de Tubulação (`src/acoustics.mjs`)**:
  - Modelagem física real do comprimento aberto e dos acréscimos individuais de cada pisto (`-2`, `-1`, `-3` e `-5` semitons).
  - Cálculo exato do desvio aditivo de afinação nas combinações de pistos (como `1-2`, `1-3` e `1-2-3`) e compensação mecânica pelo **Gatilho da 3ª Bomba** (`0,0–3,5 cm`) no trompete e flugelhorn ou pelo **4º pisto** na tuba.
  - Desvio natural do 7º harmônico (`~-31,2 cents`) e compensação pela temperatura do ar (`c = 331,3 + 0,606 * T`).
  - Detecção de altura fundamental **YIN** (`detectPitchYIN`) com CMNDF, porta de silêncio e interpolação parabólica.
- **Palco 3D Espacial (`src/brass-stage-3d.mjs`)**:
  - Renderização WebGL offline via Three.js empacotado localmente (`src/vendor/three/`), sem dependência de CDN externa.
  - Presets de câmera (**Estúdio**, **Pistos**, **Campana**), órbita livre, zoom e clique direto nos pistos 3D.
  - Animação física do curso dos pistos e do deslizamento da 3ª bomba conforme o gatilho é ajustado.
- **Sintetizador Físico Web Audio (`src/synth.mjs`)**:
  - Excitação harmônica de embocadura (dente-de-serra, triângulo e sub), ruído de sopro filtrado, filtro de radiação cônica da campana, vibrato opcional e reverb convolucional de sala.
- **Visualizadores Canvas 2D (`src/visualizer.mjs`)**:
  - Mostrador analógico de afinação (`-50` a `+50 cents`) com estados em PT-BR (**AFINADO**, **ALTO**, **BAIXO**, **SEM SINAL**).
  - Simulação em tempo real da onda estacionária de pressão no tubo cônico (**BOCAL**, **TUBO ABERTO**, **+PISTOS**).
  - Analisador de **Espectro Harmônico (f1–f10)** com retenção de pico.
- **Repertório Automático (12 Músicas em `src/repertoire.mjs`)**:
  - **Pop Atual / JVKE:** *golden hour (Intro + Refrão)*, *this is what falling in love feels like* e *her (Tema Lírico)*.
  - **Clássico & Ópera:** *Hino à Alegria* (Beethoven), *Marcha Triunfal de Aida* (Verdi), *Abertura Guilherme Tell* (Rossini) e *Sinfonia do Novo Mundo - Largo* (Dvořák).
  - **Cinema & Sinfônico:** *Assim Falou Zaratustra (2001)* (Strauss) e *Na Gruta do Rei da Montanha* (Grieg).
  - **Jazz, Ragtime & Brasil:** *When the Saints Go Marching In*, *Tico-Tico no Fubá* (Zequinha de Abreu) e *The Entertainer* (Scott Joplin).
  - Articulação real (`staccato`, `marcato`, `legato` e pausas), controle de velocidade (`0.7x–1.3x` com BPM ao vivo), compensação automática da 3ª bomba (**Auto 3ª**) e ticker de notas em tempo real.
- **Estudos Automatizados**:
  - Prova de Afinação (`1-3` vs gatilho / `4º pisto`), Extensão 3P e Harmônicos, Flexibilidade Labial, Coral Solene (`Mib` / `Sib`) e Descida Cromática.

## Atalhos de Teclado

| Tecla | Ação |
| --- | --- |
| `1`, `2`, `3`, `4` (ou `J`, `K`, `L`, `;`) | Acionar / travar pistos |
| `Espaço` | Soprar o instrumento (com portamento suave) |
| `Seta Cima` / `Seta Baixo` | Alternar parcial harmônica (`n`) |
| `Tab` | Alternar entre Trompete Sib, Flugelhorn Sib e Tuba Sib |
| `0` / `Esc` | Tubo aberto (soltar todos os pistos) |

## Executar Localmente

```bash
python serve.py --port 7842
```

Abra `http://127.0.0.1:7842` em um navegador moderno (ou execute `ABRIR_BRASS_LAB.bat` no Windows).

## Testes

```bash
node --test tests/acoustics.test.mjs
```
