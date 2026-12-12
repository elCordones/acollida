<div align="center">
  <img src="icon-192.png" alt="Logo Aula d'Acollida Digital" width="96" height="96">

  <h1>Aula d'Acollida Digital</h1>

  <p>
    <strong>Aplicació web PWA autònoma, multilingüe i 100 % <em>offline</em> per a l'acollida d'alumnat nouvingut a Educació Primària.</strong>
  </p>

  <p>
    <a href="https://elcordones.github.io/acollida/"><img src="https://img.shields.io/badge/Demo-GitHub%20Pages-2563eb?style=flat-square&logo=githubpages&logoColor=white" alt="Demo GitHub Pages"></a>
    <img src="https://img.shields.io/badge/Versi%C3%B3-2.9-0ea5e9?style=flat-square" alt="Versió 2.9">
    <img src="https://img.shields.io/badge/PWA-100%25%20Offline-10b981?style=flat-square&logo=pwa&logoColor=white" alt="PWA Offline">
    <a href="LICENSE"><img src="https://img.shields.io/badge/Codi-AGPL%20v3-f97316?style=flat-square&logo=gnu&logoColor=white" alt="Llicència codi AGPL v3"></a>
    <a href="https://creativecommons.org/licenses/by-sa/4.0/"><img src="https://img.shields.io/badge/Continguts-CC%20BY--SA%204.0-64748b?style=flat-square&logo=creativecommons&logoColor=white" alt="CC BY-SA 4.0"></a>
  </p>

  <p>
    <a href="https://elcordones.github.io/acollida/"><strong>🌐 Obrir l'Aplicació en directe</strong></a>
    &nbsp;·&nbsp;
    <a href="#-guia-ràpida-dús"><strong>🚀 Guia d'ús</strong></a>
    &nbsp;·&nbsp;
    <a href="https://github.com/elCordones/acollida/issues"><strong>🐛 Informar d'un error o millora</strong></a>
  </p>
</div>

---

## 📸 Vista prèvia de l'aplicació

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/home-light.png">
    <img src="docs/screenshots/home-light.png" alt="Pantalla principal d'Aula d'Acollida Digital amb els temes d'aprenentatge" width="100%">
  </picture>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/cards-rtl-dark.png">
        <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/cards-rtl-light.png">
        <img src="docs/screenshots/cards-rtl-light.png" alt="Mode Descobreix amb suport RTL i VoiceLab" width="100%">
      </picture>
      <br>
      <sub><b>Targetes visuals, suport RTL i Laboratori de Veu (VoiceLab)</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/challenge-sentence-light.png" alt="Minijoc Ordena la frase (Nivell 2)" width="100%">
      <br>
      <sub><b>Reptes progressius (Nivell 1 i 2) · Ordena la frase</b></sub>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="docs/screenshots/guide-light.png" alt="Guia Docent i Gestió de l'App" width="85%">
      <br>
      <sub><b>Guia Docent integrada (marc SLS/DUA, instal·lació PWA i centre de versions)</b></sub>
    </td>
  </tr>
</table>

---

## 🎯 Què és i a qui s'adreça?

**Aula d'Acollida Digital** és un recurs educatiu obert dissenyat per a l'adquisició inicial de la competència comunicativa interpersonal bàsica (**BICS**) i l'acollida emocional de l'alumnat nouvingut. Està fonamentat en els criteris psicopedagògics dels **Quaderns de Suport Lingüístic i Social (SLS)** i els materials d'acollida de la **XTEC** (Departament d'Educació, Generalitat de Catalunya).

* **Destinataris:** Alumnat nouvingut d'Educació Primària, docents d'Aules d'Acollida, tutories i mestres d'Educació Especial / SIEI.
* **Privacitat total (RGPD):** Sense servidors, sense comptes d'usuari ni rastrejadors. Totes les dades del seguiment es desen exclusivament al navegador del dispositiu (`localStorage`).

---

## 🌍 Llengües integrades (Català + 8 llengües pont)

| Llengua | Codi | Escriptura | Motor d'àudio principal |
| :--- | :---: | :---: | :--- |
| **Català (llengua meta)** | `ca-ES` | LTR | Web Speech API (velocitat normal 🐇 / lenta 🐢) |
| **Castellà** | `es` | LTR | Web Speech API |
| **Francès** | `fr` | LTR | Web Speech API |
| **Anglès** | `en` | LTR | Web Speech API |
| **Romanès** | `ro` | LTR | Web Speech API |
| **Àrab** | `ar` | **RTL** + fonètica | **Àudios MP3 locals** (`audio/ar/`) + fallback |
| **Ucraïnès** | `uk` | LTR | **Àudios MP3 locals** (`audio/uk/`) + fallback |
| **Xinès** | `zh` | LTR | **Àudios MP3 locals** (`audio/zh/`) + fallback |
| **Urdú / Panjabi** | `ur` | **RTL** + fonètica | Web Speech API / Google TTS fallback |

---

## ✨ Funcionalitats principals

* **11 blocs temàtics i 60 conceptes base:** Necessitats bàsiques, aula, pati, família, cos i emocions, menjador, roba i temps, nombres i calendari, casa, transport i entorn.
* **Seqüència pedagògica DUA en 2 fases:**
  * **Mode Descobreix 🎧:** Targetes visuals amb àudio en català i en la llengua pont, frase model contextualitzada i **Laboratori de Veu (*Escolta't i Repeteix*)** per gravar i comparar la pròpia pronunciació en RAM volàtil.
  * **Mode Reptes 🎯:** Nivell 1 (*Paraules*) i Nivell 2 (*Frases i lectura*) amb minijocs de discriminació auditiva, memòria, intrús, **«Ordena la frase»** i **«Repte Global»**.
* **Eines per al docent:**
  * **Espai Docent 🏫:** Personalització de vocabulari propi del centre i exportació/importació en `.JSON`.
  * **Quadern Multialumne 👥:** Gestió de perfils d'alumnat a la mateixa tauleta, exportació en **`.CSV`** (UTF-8 BOM per a Excel / Google Sheets) i **Passaport d'Aprenentatge** imprimible en A4.
  * **Fitxes i Targetes 🖨️:** Generació automàtica de fitxes de treball i targetes retallables preparades per imprimir.
  * **Guia Docent 📖:** Marc normatiu SLS/DUA, orientacions CAD, guia d'instal·lació PWA i centre de versions.
* **Mode Clar / Fosc automàtic 🌓** i interfície *responsive* adaptada a tauletes, pissarres digitals (PDI) i mòbils.

---

## 🚀 Guia ràpida d'ús

### Opció 1: Directament en línia o com a App (PWA)
1. Obre **[https://elcordones.github.io/acollida/](https://elcordones.github.io/acollida/)** des de Chrome, Edge o Safari.
2. Pots **instal·lar-la com a aplicació nativa** (botó d'instal·lació a la barra del navegador o *«Afegeix a la pantalla d'inici»* a iPad/Android). Un cop carregada, funciona **100 % sense connexió a internet** gràcies al *Service Worker*.

### Opció 2: Execució en local (sense servidor)
1. Descarrega o clona aquest repositori:
   ```bash
   git clone https://github.com/elCordones/acollida.git
   ```
2. Fes **doble clic sobre [`index.html`](index.html)** per obrir-la al navegador.

---

<details>
<summary><strong>🧱 Arquitectura tècnica i estructura del projecte</strong></summary>

L'aplicació està desenvolupada en **HTML5, CSS3 i Vanilla JavaScript** pur (zero dependències externes, zero *build step*), pensada per ser lleugera, durable i fàcil d'allotjar a qualsevol servidor estàtic o USB.

```text
acollida/
├── index.html              # App Shell accessible (WCAG / DUA) + Open Graph
├── manifest.json           # Configuració PWA (instal·lació standalone)
├── sw.js                   # Service Worker (Stale-While-Revalidate + Cache-First per a àudios)
├── version.json            # Control remot d'actualitzacions PWA
├── css/
│   └── style.css           # Disseny responsive, tema clar/fosc, RTL i estils @media print
├── js/
│   ├── data.js             # Nucli de dades (11 categories, 60 conceptes, 9 llengües)
│   ├── data-packs.js       # Sistema modular (registerAcollidaPack) per ampliar paquets
│   ├── audio.js            # Motor d'àudio híbrid (MP3 locals, Web Speech API) + VoiceLab
│   ├── changelog.js        # Historial de versions integrat a la Guia Docent
│   └── app.js              # Lògica principal, minijocs, exportació CSV/JSON i Passaport
├── audio/                  # 360 locucions locals en MP3 (ar, uk, zh)
└── docs/
    ├── referencies/        # Quaderns SLS oficials de referència (PDF)
    └── screenshots/        # Captures de pantalla per a la documentació
```

</details>

<details>
<summary><strong>✏️ Com ampliar el vocabulari amb paquets modulars</strong></summary>

Per afegir nous blocs de vocabulari sense modificar el nucli `js/data.js`, pots crear un fitxer nou (p. ex. `js/data-fase2.js`), carregar-lo a `index.html` i registrar-lo amb `registerAcollidaPack()` des de [`js/data-packs.js`](js/data-packs.js):

```javascript
registerAcollidaPack({
  id: "fase2_accions",
  categories: [
    {
      id: "accions",
      icon: "🏃",
      color: "#0ea5e9",
      titol: { ca: "Accions quotidianes", es: "Acciones cotidianas" },
      descripcio: { ca: "Verbs bàsics d'aula i joc.", es: "Verbos básicos de aula." }
    }
  ],
  vocabulary: [
    {
      id: "acc_escriure",
      categoria: "accions",
      icon: "✍️",
      ca: "Escriure",
      es: "Escribir",
      fr: "Écrire",
      en: "To write",
      ar: "يكتب",
      ar_fonetica: "Yaktub",
      frase_model: {
        ca: "Escric el meu nom a la llibreta.",
        es: "Escribo mi nombre en la libreta."
      }
    }
  ]
});
```

</details>

---

## 📚 Referències pedagògiques

* [Quaderns de Suport Lingüístic i Social (SLS)](docs/referencies/) inclosos com a documentació base del projecte.
* Orientacions d'Aules d'Acollida i bastiment lingüístic (BICS / CALP) de la XTEC (Generalitat de Catalunya).

---

## 📄 Llicència i autoria

© **David Cordones · 2026**

* **Codi font:** Llicenciat sota [**GNU AGPL v3**](LICENSE).
* **Continguts i recursos pedagògics:** Llicenciats sota [**Creative Commons BY-SA 4.0**](https://creativecommons.org/licenses/by-sa/4.0/).
