/**
 * Historial de versions i registre de millores - Aula d'Acollida Digital
 */

const APP_VERSION = "2.9";

const APP_CHANGELOG = [
  {
    version: "2.9",
    date: "2026-12-12",
    title: "Nova Guia Docent i Gestió de l'App: Instal·lació PWA i centre de versions",
    highlights: [
      "Reorganització del modal de Guia Docent amb barra lateral en dos blocs lògics (Pedagogia i Aula / Aplicació i Suport).",
      "Nou apartat «Instal·lació i accés» amb comparativa de formes d'ús, botó intel·ligent d'instal·lació PWA (beforeinstallprompt) i guia pas a pas per a PC/Chromebook, iPad/iPhone i Android.",
      "Integració de «Versions i novetats» i comprovació d'actualitzacions dins la Guia Docent, deixant el peu de pàgina net de distraccions per a l'alumnat."
    ]
  },
  {
    version: "2.8",
    date: "2026-12-12",
    title: "Nivells progressius, Repte Global, arquitectura modular i gestor d'actualitzacions",
    highlights: [
      "Nivell 2 (🚀 Frases i Lectura) als reptes: escolta d'oracions model completes i pràctica sense traducció pont.",
      "Nou minijoc «🧩 Ordena la frase» per treballar l'estructura sintàctica a partir de les frases model.",
      "Nou mode «🌟 Repte Global» per practicar totes les categories barrejades en una sola sessió.",
      "Sistema modular de paquets de dades (js/data-packs.js) preparat per afegir nous blocs temàtics en fitxers independents.",
      "Finestra d'historial de versions amb comprovació en línia i actualització directa de la PWA."
    ]
  },
  {
    version: "2.7",
    date: "2026-09-29",
    title: "Laboratori de Veu «Escolta't i Repeteix» (DUA)",
    highlights: [
      "Enregistrament de veu local en memòria RAM volàtil (MediaRecorder API) amb zero dades al servidor.",
      "Compatibilitat multiplataforma (WebM/Opus per a Chrome/Chromebook/Android i MP4/AAC per a iPad/iOS).",
      "Aturada automàtica als 6 segons, filtres de soroll d'aula i botons no punitius per escoltar-se i repetir."
    ]
  },
  {
    version: "2.6",
    date: "2026-09-25",
    title: "Revisió ergonòmica i arquitectura de modals sense desbordaments",
    highlights: [
      "Capçaleres i peus fixats als modals amb desplaçament intern independent per a pantalles petites.",
      "Pestanyes adaptatives a la Guia Docent i barra superior optimitzada per a tauletes."
    ]
  },
  {
    version: "2.5",
    date: "2026-09-20",
    title: "Ampliació a 8 llengües pont: Romanès i Urdú / Panjabi",
    highlights: [
      "Traducció completa de la interfície, 11 categories i 60 paraules/frases al romanès i a l'urdú.",
      "Suport tipogràfic RTL natiu per a urdú (Noto Nastaliq Urdu) i transliteració fonètica."
    ]
  },
  {
    version: "2.4",
    date: "2026-09-15",
    title: "Quadern Multialumne, Informes Bilingües i Guia Docent",
    highlights: [
      "Gestió persistent de perfils d'alumnes per a tauletes compartides d'aula.",
      "Informes formatius bilingües imprimibles per a famílies i la CAD.",
      "Guia Docent de 4 mòduls (Marc Normatiu SLS, Metodologia, Protocol d'Acollida i Estratègies DUA) amb dossier PDF."
    ]
  },
  {
    version: "2.3",
    date: "2026-09-10",
    title: "Minijoc «Troba l'intrús» i celebració visual",
    highlights: [
      "Nou repte de classificació semàntica amb explicació pedagògica de la categoria de l'intrús.",
      "Efecte festiu de confeti en HTML5 Canvas per a tots els jocs."
    ]
  },
  {
    version: "2.2",
    date: "2026-09-05",
    title: "Generador de Fitxes d'Aula i nou iconisme PWA",
    highlights: [
      "Fitxes imprimibles A4 amb pauta cal·ligràfica, unió amb fletxes i sopes de lletres 8×8 generades dinàmicament.",
      "Nou favicon vectorial i icones PWA (192px i 512px)."
    ]
  },
  {
    version: "2.1",
    date: "2026-09-01",
    title: "Espai Docent, 360 àudios natius i funcionament 100% offline",
    highlights: [
      "Panell docent per afegir vocabulari propi del centre amb exportació/importació JSON.",
      "11a categoria «El nostre centre escolar» i paquet complet de 360 MP3 locals (àrab, ucraïnès i xinès).",
      "Service Worker per a ús sense connexió a internet."
    ]
  }
];
