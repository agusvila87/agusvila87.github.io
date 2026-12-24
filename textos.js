// Todo el contenido. L(español, inglés). Los datos salen del portfolio anterior y de las notas de diseño de Agustín.
const L = (es, en) => ({ es, en });
// Descripciones de las imágenes para lectores de pantalla
const ALT = {
  solarJefe: L('Criatura de SolAR entre cristales, sobre el pasto', 'A SolAR creature among crystals, on grass'),
  solarCalle: L('Calle de Singapur recreada en SolAR', 'A Singapore street recreated in SolAR'),
  solarPortal: L('Personaje frente a un arco de piedra en un jardín', 'A character facing a stone arch in a garden'),
  noctisVideo: L('Pelea contra el jefe Singularidad en NOCTIS', 'Fight against the Singularity boss in NOCTIS'),
  noctisCartas: L('Pantalla de cartas de NOCTIS', 'NOCTIS cards screen'),
  noctisArbol: L('Árbol de mejoras de NOCTIS', 'NOCTIS upgrade tree'),
  noctisMenu: L('Menú de NOCTIS con la galaxia 19', 'NOCTIS menu showing galaxy 19'),
  loop_tap: L('Loop Potion: una mano toca un frasco y el líquido cae al canal', 'Loop Potion: a hand taps a vial and its liquid drops into the channel'),
  loop_color: L('Loop Potion: cada gota va al frasco de su color', 'Loop Potion: each drop goes to the vial of its color'),
  loop_niveles: L('Loop Potion: nivel 478, con el canal en forma de S', 'Loop Potion: level 478, with an S-shaped channel'),
  loop_combo: L('Loop Potion: combo al completar varios frascos', 'Loop Potion: combo from completing several vials'),
  loop_lista: L('Loop Potion: pantalla de poción lista', 'Loop Potion: potion ready screen'),
  loop_lab: L('Loop Potion: inicio con el laboratorio en restauración', 'Loop Potion: home screen with the lab being restored')
};
const TXT = {
  video: L('Ver video', 'Watch video'), bajar: L('Descargar', 'Download'),
  navTrabajo: L('Trabajo', 'Work'), navDocencia: L('Docencia y formación', 'Teaching and education'),
  trabajo: L('Dónde trabajé y qué juegos hice', 'Where I’ve worked and the games I made'),
  solarCual: L('SolAR, en KYKUYO', 'SolAR, at KYKUYO'), sealCual: L('En Ace 87 Studios', 'At Ace 87 Studios'), noctisCual: L('NOCTIS, de AG87 Studios', 'NOCTIS, by AG87 Studios'), loopCual: L('Loop Potion, de AG87 Studios', 'Loop Potion, by AG87 Studios'), unmagicCual: L('Unmagic, en UADE', 'Unmagic, at UADE'), contacto: L('Contacto', 'Contact'),
  h1: L('Diseño juegos que se entienden jugando', 'I design games you understand by playing'),
  quien: L('Soy Agustín Vila, game designer. Me ocupo de combate, enemigos, jefes y niveles.', 'I’m Agustín Vila, a game designer. I work on combat, enemies, bosses and levels.'),
  escribime: L('Escribime', 'Get in touch'), verCV: L('Ver CV', 'See CV'),
  dos: L('Estos dos son de mi estudio. Podés testearlos desde acá:', 'These two are from my studio. You can test them right here:'),
  noctisUno: L('Arrastrá y defendé el núcleo', 'Drag and defend the core'),
  loopUno: L('Tocá un frasco y ordená los colores', 'Tap a flask and sort the colors'),
  pronto: L('próximamente', 'coming soon'),
  jugar: L('Jugar', 'Play'), dejar: L('Dejar de jugar', 'Stop playing'),

  solarRegla: L('Un RPG que se juega caminando por Singapur', 'An RPG you play by walking around Singapore'),
  solarRol: L('Game designer en KYKUYO, Singapur, en remoto. Octubre de 2023 a septiembre de 2026.', 'Game designer at KYKUYO, Singapore, remote. October 2023 to September 2026.'),
  solarA: L('SolAR suma realidad aumentada a lugares reales de la ciudad. El espacio no se dibuja, lo da la calle. Mi trabajo fue diseñar peleas que funcionen en cualquier esquina.', 'SolAR adds augmented reality to real places in the city. The space isn’t drawn, the street provides it. My job was designing fights that work on any corner.'),
  solarB: L('Por eso cada enemigo avisa con claridad lo que va a hacer y responde con imagen y sonido. Hice el bestiario completo, las habilidades con las que el jugador lo enfrenta, las arenas, los primeros minutos y el balance de largo plazo.', 'That’s why every enemy telegraphs clearly and answers with image and sound. I made the full bestiary, the player abilities to fight it, the arenas, the first minutes of play and the long-term balance.'),
  solarPie: L('Bayfront Ave, en Marina Centre, dentro del juego', 'Bayfront Ave, in Marina Centre, inside the game'),

  noctisRegla: L('Que el dedo no se quede quieto', 'Never let the finger rest'),
  noctisRol: L('Game designer y productor en AG87 Studios, mi estudio. Android, Unity 6.', 'Game designer and producer at AG87 Studios, my own studio. Android, Unity 6.'),
  noctisA: L('En NOCTIS tu dedo es un campo de fuerza. El problema: contra un jefe, lo más fácil es apoyarlo encima y esperar. Entonces cada jefe tiene que darte una razón para moverte.', 'In NOCTIS your finger is a force field. The problem: against a boss, the easiest thing is to park it on top and wait. So every boss has to give you a reason to move.'),
  noctisJefes: [L('Uno tiene un aura que frena el daño.', 'One has an aura that blocks damage.'), L('A otro lo protegen torres desde lejos.', 'Another is shielded by towers from afar.'), L('Otro tiene un reflejo que recibe los golpes.', 'Another has a mirror twin that takes the hits.'), L('Y otro, lunas que orbitan más lejos que tu campo.', 'And another, moons that orbit wider than your field.')],
  noctisLetra: L('La letra de NOCTIS es m6x11plus, de Daniel Linssen.', 'The NOCTIS typeface is m6x11plus, by Daniel Linssen.'),

  testers: L('Sumate al grupo de testers', 'Join the testers group'),
  loopRegla: L('Se gana eligiendo, no apurándose', 'You win by choosing, not by rushing'),
  loopRol: L('Game designer y productor en AG87 Studios. Android, en prueba cerrada, con 1.000 niveles.', 'Game designer and producer at AG87 Studios. Android, in closed testing, with 1,000 levels.'),
  loopA: L('En Loop Potion el líquido gira en un canal con lugar limitado, y lo difícil es qué frasco tocar y cuándo. Está pensado para gente grande: letra grande, un símbolo en cada color y todos los niveles con solución sin potenciadores.', 'In Loop Potion the liquid spins in a channel with limited room, and the hard part is which flask to tap and when. It’s made for an older audience: large text, a symbol on every color, and every level solvable without boosters.'),

  sealRegla: L('La fricción va en la tarea, nunca en orientarse', 'Friction belongs in the task, never in finding your way'),
  sealRol: L('Cofundador, game y level designer en Ace 87 Studios, desde abril de 2026. PC, de 1 a 4 jugadores.', 'Co-founder, game and level designer at Ace 87 Studios, since April 2026. PC, 1 to 4 players.'),
  sealA: L('En Sealcoating Simulator sellás asfalto, solo o con amigos. Todos los niveles son míos: cada superficie es un problema distinto de recorrido, orden y ritmo.', 'In Sealcoating Simulator you seal asphalt, alone or with friends. Every level is mine: each surface is its own problem of routing, order and pacing.'),
  sealFotos: [
    ['faltante', L('Lo que falta cubrir se ve naranja.', 'What’s left to cover shows in orange.'), L('Nadie tiene que adivinar dónde le quedó un hueco.', 'Nobody has to guess where they missed a spot.')],
    ['recargar', L('La recarga se ve a través de las paredes.', 'The refill point shows through walls.'), L('Volver a cargar el tanque es una decisión, no una búsqueda.', 'Going back to refill the tank is a decision, not a search.')],
    ['chorro', L('El sellador fluye y se encharca.', 'The sealer flows and pools.'), L('Ninguna superficie se resuelve dos veces igual. La dificultad sale del lugar, no de los números.', 'No surface plays out the same way twice. Difficulty comes from the place, not from the numbers.')]
  ],

  unmagicRegla: L('Al jefe se le gana leyendo el piso', 'You beat the boss by reading the floor'),
  unmagicRol: L('Game designer y project manager en un equipo de 6. Proyecto final en UADE, 2026. PC, Unity 6.', 'Game designer and project manager on a team of 6. Final project at UADE, 2026. PC, Unity 6.'),
  unmagicA: L('Unmagic es un roguelite táctico por turnos. El tiempo avanza solo cuando actuás, y los ataques se anuncian en la grilla antes de caer. Ningún golpe se bloquea: hay que moverse.', 'Unmagic is a turn-based tactical roguelite. Time advances only when you act, and attacks are announced on the grid before they land. No hit can be blocked: you have to move.'),
  unmagicB: L('Armé una versión mínima para que lo pruebes. No te explico las reglas.', 'I built a tiny version for you to try. I won’t explain the rules.'),
  itch: L('Ver Unmagic en itch.io', 'See Unmagic on itch.io'),

  davinci: L('Donde empecé', 'Where I started'),
  davinciTexto: L('En la Escuela Da Vinci hice más de 20 juegos. Estos son ocho.', 'At Escuela Da Vinci I made more than 20 games. These are eight of them.'),
  recorridoTitulo: L('Dónde enseñé y estudié', 'Where I’ve taught and studied'),
  herramientas: L('Trabajo con Unity, C#, Unreal Engine, Photon, Blender, Maya, Adobe Suite, Git, Figma, Miro, Notion, HackNPlan, Google Sheets, Google Play Console, AdMob y Google Ads.', 'I work with Unity, C#, Unreal Engine, Photon, Blender, Maya, Adobe Suite, Git, Figma, Miro, Notion, HackNPlan, Google Sheets, Google Play Console, AdMob and Google Ads.'),
  contactoTitulo: L('¿Hacemos un juego?', 'Want to make a game?'),
  contactoTexto: L('Trabajo en remoto o presencial en Buenos Aires.', 'I work remotely or on site in Buenos Aires.')
};
// Estudio, juegos ([ancla, nombre]), rol y fechas
const TRABAJOS = [
  ['KYKUYO', [['solar', 'SolAR']], L('Game designer, en remoto para Singapur', 'Game designer, remote for Singapore'), L('Oct 2023 a sep 2026', 'Oct 2023 to Sep 2026')],
  ['Ace 87 Studios', [['sealcoating', 'Sealcoating Simulator']], L('Cofundador, game y level designer', 'Co-founder, game and level designer'), L('Desde abr 2026', 'Since Apr 2026')],
  ['AG87 Studios', [['noctis', 'NOCTIS'], ['looppotion', 'Loop Potion']], L('Mi estudio. Game designer y productor', 'My studio. Game designer and producer'), L('Desde may 2023', 'Since May 2023')],
  ['UADE', [['unmagic', 'Unmagic']], L('Mi proyecto final. Me quedan 5 materias para terminar la licenciatura', 'My final project. I have 5 courses left to finish the degree'), L('2023 a 2027', '2023 to 2027')],
  ['Escuela Da Vinci', [['davinci', L('Más de 20 juegos', 'More than 20 games')]], L('Los desarrollé a lo largo de toda la carrera técnica', 'I made them over the course of my technical degree'), L('2018 a 2023', '2018 to 2023')]
];
const DATOS_SOLAR = [[L('Lightship Grand Prize', 'Lightship Grand Prize'), '2025'], [L('lugares reales', 'real places'), L('7.700', '7,700')], [L('enemigos y 6 jefes', 'enemies and 6 bosses'), '19'], [L('descargas', 'downloads'), L('5.000+', '5,000+')]];
const DAVINCI = [
  ['Cold Blooded', '4lcbUXcykps', { es: 'FPS para PC, Unity 3D, individual', en: 'PC FPS, Unity 3D, solo' }, 'https://drive.google.com/open?id=1xBf7i2JIhsNbTl9bxaHIxE__QqPO_fQR&usp=drive_fs', { es: 'Mi proyecto final, hecho de punta a punta por mí: 3 niveles y 3 bosses distintos, con sistemas propios de waypoints, explosiones y lanzamiento de objetos.', en: 'My final project, built end to end by me: 3 levels and 3 distinct bosses, with custom waypoint, explosion and object-throwing systems.' }],
  ['Zack 2', 'MwDtFKsLwvs', { es: 'Shooter survival mobile, Unity 3D, individual', en: 'Mobile survival shooter, Unity 3D, solo' }, 'https://drive.google.com/file/d/1wGHjWC-hT7eG88OY1FST6lJG-An_nNfE/view', { es: 'Lo llevé de 25 a 60 FPS estables en celulares de gama baja, con más de 500 mil polígonos menos gracias al level design y al occlusion culling.', en: 'I took it from 25 to a stable 60 FPS on low-end phones, cutting over 500k polygons through level design and occlusion culling.' }],
  ['Grab it, It’s Hot!', 'TfBjDYBX2PI', { es: 'Party game online para 4, Unity 3D y Photon', en: 'Online party game for 4, Unity 3D and Photon' }, 'https://drive.google.com/open?id=1xErI63W65QAe1Zq-qM7va3-dPqqNPn2Q&usp=drive_fs', { es: 'Me ocupé de la programación, las mecánicas y los niveles. Un proyecto chico, pero el que más disfruté hacer.', en: 'I handled the programming, mechanics and levels. A small project, but the one I enjoyed making the most.' }],
  ['Bit Con', 'S9SGYD3hVBs', { es: 'Plataformero, Unity 3D, individual', en: 'Platformer, Unity 3D, solo' }, 'https://drive.google.com/file/d/1vTNqeawi_gHIq55o95ece2zziRdQ1f81/view'],
  ['OrbBuster', 'kFyClFSWqzs', { es: 'RPG, Unreal Engine 4, equipo de 3', en: 'RPG, Unreal Engine 4, team of 3' }, 'https://drive.google.com/file/d/1E-hNoGor7rCVNsnJDJmmFoBBtuJWSDxg/view?usp=drive_link'],
  ['Proyecto Caos', 'PfuSDMfh4vQ', { es: 'Plataformero, Unity 2D, equipo de 4', en: 'Platformer, Unity 2D, team of 4' }, 'https://drive.google.com/file/d/1NYe7GxX6MJrHdbW2NOB7UnjQNTSNwy4I/view?usp=sharing'],
  ['Asteroids', 'TTQJIlwGJXM', { es: 'Unity 2D, equipo de 2', en: 'Unity 2D, team of 2' }, 'https://drive.google.com/file/d/1r74E0lzcg4vZ-iKusEGUyCoGO44rkLw5/view?usp=sharing'],
  ['Cold World', 'kGAdaWTG4cg', { es: 'Mi primer juego. Unity 2D, individual', en: 'My first game. Unity 2D, solo' }, 'https://drive.google.com/file/d/1wCVIjtfbjw6e97jDAwVeZwWj6NXRA7Pv/view']
];
const RECORRIDO = [
  { titulo: { es: 'Trabajo', en: 'Work' }, filas: [
    [{ es: 'Desde abr 2026', en: 'Since Apr 2026' }, 'Ace 87 Studios', { es: 'Cofundador, game y level designer de Sealcoating Simulator.', en: 'Co-founder, game and level designer on Sealcoating Simulator.' }],
    [{ es: 'Desde may 2023', en: 'Since May 2023' }, 'AG87 Studios', { es: 'Mi estudio. Game designer y productor de NOCTIS y Loop Potion.', en: 'My own studio. Game designer and producer of NOCTIS and Loop Potion.' }],
    [{ es: 'Oct 2023 a sep 2026', en: 'Oct 2023 to Sep 2026' }, 'KYKUYO', { es: 'Game designer de SolAR, en remoto para Singapur.', en: 'Game designer on SolAR, working remotely for Singapore.' }] ] },
  { titulo: { es: 'Docencia', en: 'Teaching' }, filas: [
    [{ es: 'Desde nov 2026', en: 'Since Nov 2026' }, 'Superprof', { es: 'Clases uno a uno de game design y Unity, con programa propio, para chicos, adolescentes y adultos.', en: 'One-on-one game design and Unity lessons, with my own curriculum, for kids, teens and adults.' }, 'https://www.superprof.com.ar/game-designer-con-juegos-publicados-ensena-crear-primer-videojuego-unity-desde-cero-diseno-niveles-programacion-clases.html'],
    [{ es: 'Jul a dic 2025', en: 'Jul to Dec 2025' }, 'Escuela Modelo de Bella Vista', { es: 'Taller de diseño de videojuegos para unos 70 alumnos de 5.º y 6.º grado.', en: 'Game design workshop for around 70 students in 5th and 6th grade.' }],
    ['2024', 'Global Game Jam UADE', { es: 'Ayudante de unos 5 equipos, con feedback de diseño y de alcance.', en: 'Assistant to around 5 teams, with design and scope feedback.' }] ] },
  { titulo: { es: 'Formación', en: 'Education' }, filas: [
    [{ es: '2023 a 2027', en: '2023 to 2027' }, 'UADE', { es: 'Licenciatura en Desarrollo de Videojuegos. Me quedan 5 materias y la termino en 2027. Promedio 8,36.', en: 'Bachelor’s Degree in Video Game Development, with 5 courses left, finishing in 2027. GPA 8.36 out of 10.' }],
    [{ es: '2018 a 2023', en: '2018 to 2023' }, 'Escuela Da Vinci', { es: 'Técnico Superior en Diseño y Programación de Simuladores Virtuales. Promedio 8,37.', en: 'Higher Technical Degree in Virtual Simulator Design and Programming. GPA 8.37 out of 10.' }] ] }
];
