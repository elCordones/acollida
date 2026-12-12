/**
 * Lògica de l'Aplicació - Aula d'Acollida Digital
 * Gestiona l'estat de l'alumne, el multilingüisme, les activitats interactives i el registre de progrés.
 */

const App = {
  state: {
    studentName: "",
    bridgeLang: "es", // es, fr, en, ar, uk, zh
    currentStudentId: null,
    guideTab: "pedagogia",
    currentCategory: null,
    currentMode: "discover", // discover | practice
    practiceType: "listen", // listen | memory | intruder | sentence
    practiceLevel: 1, // 1 = Paraules (Inicial) | 2 = Frases i Lectura (Avançat)
    sentenceGame: null,
    startTime: null,
    discoveredWords: new Set(),
    quizAnswers: [],
    customVocabulary: [],
    worksheetState: {
      categoryId: null,
      type: "standard", // standard | wordsearch
      letterCase: "lowercase", // lowercase | uppercase
      showBridge: false,
      seed: 1
    }
  },

  // --- MÈTODES DE SEGURETAT I UTILITATS (SECURITY-AND-HARDENING) ---
  escapeHTML(str) {
    if (typeof str !== "string") return "";
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  },

  sanitizeCSV(val) {
    if (val === null || val === undefined) return "";
    let str = String(val).trim();
    if (/^[=\+\-@\t\r]/.test(str)) {
      str = "'" + str;
    }
    return str.replace(/"/g, '""');
  },

  // --- GESTIÓ DEL VOCABULARI PERSONALITZAT (ESPAI DOCENT) ---
  loadCustomVocabulary() {
    try {
      const saved = localStorage.getItem("acollida_custom_vocab");
      this.state.customVocabulary = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(this.state.customVocabulary)) {
        this.state.customVocabulary = [];
      }
    } catch (e) {
      console.warn("Error carregant vocabulari personalitzat:", e);
      this.state.customVocabulary = [];
    }
  },

  saveCustomVocabulary() {
    try {
      localStorage.setItem("acollida_custom_vocab", JSON.stringify(this.state.customVocabulary));
    } catch (e) {
      console.warn("Error desant vocabulari personalitzat:", e);
    }
  },

  getAllCategories() {
    const extraCats = (window.ACOLLIDA_PACKS && Array.isArray(window.ACOLLIDA_PACKS.categories))
      ? window.ACOLLIDA_PACKS.categories
      : [];
    return [...ACOLLIDA_DATA.categories, ...extraCats];
  },

  getAllVocabulary() {
    const extraVocab = (window.ACOLLIDA_PACKS && Array.isArray(window.ACOLLIDA_PACKS.vocabulary))
      ? window.ACOLLIDA_PACKS.vocabulary
      : [];
    const custom = Array.isArray(this.state.customVocabulary) ? this.state.customVocabulary : [];
    return [...ACOLLIDA_DATA.vocabulary, ...extraVocab, ...custom];
  },

  getCategoryWords(catId) {
    if (catId === "__global__") {
      return this.getAllVocabulary();
    }
    return this.getAllVocabulary().filter(v => v.categoria === catId);
  },

  getWord(wordId) {
    return this.getAllVocabulary().find(v => v.id === wordId);
  },

  deferredInstallPrompt: null,
  isStandalone: false,

  init() {
    this.initPwaInstall();
    this.loadCustomVocabulary();
    this.restoreFromStorage();
    this.renderInitialScreen();
    this.attachGlobalEvents();
  },

  // --- GESTIÓ D'INSTAL·LACIÓ PWA ---
  initPwaInstall() {
    this.isStandalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
      || window.navigator.standalone === true;

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      this.refreshInstallTab();
    });

    window.addEventListener("appinstalled", () => {
      this.deferredInstallPrompt = null;
      this.isStandalone = true;
      this.refreshInstallTab();
    });
  },

  detectInstallPlatform() {
    const ua = navigator.userAgent || "";
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (isIOS) return "ios";
    if (/android/i.test(ua)) return "android";
    return "desktop";
  },

  async triggerPwaInstall() {
    if (!this.deferredInstallPrompt) return;
    try {
      this.deferredInstallPrompt.prompt();
      const choiceResult = await this.deferredInstallPrompt.userChoice;
      if (choiceResult && choiceResult.outcome === "accepted") {
        this.deferredInstallPrompt = null;
      }
      this.refreshInstallTab();
    } catch (err) {
      console.warn("No s'ha pogut llançar la instal·lació PWA:", err);
    }
  },

  refreshInstallTab() {
    const modal = document.getElementById("guide-modal");
    if (modal && this.state.guideTab === "install") {
      this.showGuideModal("install");
    }
  },

  // --- PERSISTÈNCIA A LOCALSTORAGE ---
  saveToStorage() {
    const dataToSave = {
      studentName: this.state.studentName,
      bridgeLang: this.state.bridgeLang,
      currentStudentId: this.state.currentStudentId,
      startTime: this.state.startTime ? this.state.startTime.toISOString() : null,
      discoveredWords: Array.from(this.state.discoveredWords),
      quizAnswers: this.state.quizAnswers
    };
    try {
      localStorage.setItem("acollida_session", JSON.stringify(dataToSave));
    } catch (e) {
      console.warn("No s'ha pogut desar a localStorage:", e);
    }
    this.syncActiveStudentProfile();
  },

  restoreFromStorage() {
    try {
      const saved = localStorage.getItem("acollida_session");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.studentName) this.state.studentName = parsed.studentName;
        if (parsed.bridgeLang) this.state.bridgeLang = parsed.bridgeLang;
        if (parsed.currentStudentId) this.state.currentStudentId = parsed.currentStudentId;
        if (parsed.startTime) this.state.startTime = new Date(parsed.startTime);
        if (parsed.discoveredWords) this.state.discoveredWords = new Set(parsed.discoveredWords);
        if (parsed.quizAnswers) this.state.quizAnswers = parsed.quizAnswers;
      }
    } catch (e) {
      console.warn("Error en restaurar la sessió prèvia:", e);
    }
  },

  clearSession() {
    localStorage.removeItem("acollida_session");
    this.state.studentName = "";
    this.state.currentStudentId = null;
    this.state.bridgeLang = "es";
    this.state.currentCategory = null;
    this.state.currentMode = "discover";
    this.state.practiceType = "listen";
    this.state.startTime = null;
    this.state.discoveredWords = new Set();
    this.state.quizAnswers = [];
    this.renderInitialScreen();
  },

  // --- GESTIÓ D'EVENTS GLOBALS ---
  attachGlobalEvents() {
    // Gestió del canvi de llengua de suport
    document.addEventListener("click", (e) => {
      const langBtn = e.target.closest(".lang-btn");
      if (langBtn) {
        document.querySelectorAll(".lang-btn").forEach(b => b.classList.remove("active"));
        langBtn.classList.add("active");
        this.state.bridgeLang = langBtn.dataset.lang;

        // Si som a la pantalla de benvinguda, actualitzem els textos dinàmicament conservant el nom
        const nameInput = document.getElementById("student-name");
        if (nameInput) {
          this.state.studentName = nameInput.value;
          this.renderInitialScreen();
        }
      }
    });
  },

  // --- RENDERITZACIÓ DE PANTALLES ---
  renderInitialScreen() {
    const mainWrapper = document.getElementById("main-wrapper");
    const userBadge = document.getElementById("user-badge");

    if (this.state.studentName && this.state.startTime) {
      // Si ja hi ha una sessió activa
      this.updateHeaderBadge();
      this.renderCategoriesView();
      return;
    }

    userBadge.style.display = "none";

    // Carregar alumnes existents per mostrar xips d'accés ràpid
    const students = this.loadStudents();
    const flags = { es: "🇪🇸", fr: "🇫🇷", en: "🇬🇧", ar: "🇲🇦", uk: "🇺🇦", zh: "🇨🇳", ro: "🇷🇴", ur: "🇵🇰" };

    let quickChipsHtml = "";
    if (students.length > 0) {
      const chips = students.map(s => {
        const flag = flags[s.bridgeLang] || "🌍";
        const count = (s.discoveredWords || []).length;
        return `
          <button type="button" class="student-chip-btn" onclick="App.activateStudent('${s.id}')" title="Entrar com a ${this.escapeHTML(s.name)} (${flag})">
            <span>${s.avatar || '👤'}</span>
            <span>${this.escapeHTML(s.name)}</span>
            <span>${flag}</span>
            <span style="font-size: 0.75rem; opacity: 0.85;">⭐ ${count}</span>
          </button>
        `;
      }).join("");

      quickChipsHtml = `
        <div class="students-quick-wrap">
          <div class="students-quick-title">
            <span>👥 Alumnes d'aquesta tauleta / aula:</span>
            <button type="button" onclick="App.showStudentsModal()" style="background: none; border: none; color: var(--primary-color); font-size: 0.85rem; font-weight: 700; cursor: pointer; text-decoration: underline;">
              Quadern complet ⚙️
            </button>
          </div>
          <div class="students-chips-list">
            ${chips}
          </div>
        </div>
      `;
    }

    mainWrapper.innerHTML = `
      <div class="welcome-screen">
        <div style="font-size: 3rem; margin-bottom: 0.5rem;">🌟</div>
        <h2>${ACOLLIDA_DATA.ui.appTitle[this.state.bridgeLang] || ACOLLIDA_DATA.ui.appTitle.ca}</h2>
        <p class="subtitle">${ACOLLIDA_DATA.ui.appSubtitle[this.state.bridgeLang] || ACOLLIDA_DATA.ui.appSubtitle.ca}</p>

        ${quickChipsHtml}

        <form class="config-form" id="session-form" onsubmit="App.handleStartSession(event)">
          <div class="form-group">
            <label for="student-name">
              <span>👤 ${ACOLLIDA_DATA.ui.studentNameLabel[this.state.bridgeLang] || "El teu nom (o nou alumne):"}</span>
            </label>
            <input 
              type="text" 
              id="student-name" 
              class="form-input" 
              placeholder="Ex: Fatima, Omar, Lucas..." 
              required
              autocomplete="off"
              value="${this.escapeHTML(this.state.studentName || '')}"
            />
          </div>

          <div class="form-group">
            <label>
              <span>🌍 ${ACOLLIDA_DATA.ui.bridgeLangLabel[this.state.bridgeLang] || "La teva llengua de suport:"}</span>
            </label>
            <div class="lang-selector-grid">
              <button type="button" class="lang-btn ${this.state.bridgeLang === 'es' ? 'active' : ''}" data-lang="es">
                <span class="flag">🇪🇸</span>
                <span class="name">Castellano</span>
              </button>
              <button type="button" class="lang-btn ${this.state.bridgeLang === 'fr' ? 'active' : ''}" data-lang="fr">
                <span class="flag">🇫🇷</span>
                <span class="name">Français</span>
              </button>
              <button type="button" class="lang-btn ${this.state.bridgeLang === 'en' ? 'active' : ''}" data-lang="en">
                <span class="flag">🇬🇧</span>
                <span class="name">English</span>
              </button>
              <button type="button" class="lang-btn ${this.state.bridgeLang === 'ar' ? 'active' : ''}" data-lang="ar">
                <span class="flag">🇲🇦</span>
                <span class="name arabic-text">العربية</span>
              </button>
              <button type="button" class="lang-btn ${this.state.bridgeLang === 'uk' ? 'active' : ''}" data-lang="uk">
                <span class="flag">🇺🇦</span>
                <span class="name">Українська</span>
              </button>
              <button type="button" class="lang-btn ${this.state.bridgeLang === 'zh' ? 'active' : ''}" data-lang="zh">
                <span class="flag">🇨🇳</span>
                <span class="name">中文</span>
              </button>
              <button type="button" class="lang-btn ${this.state.bridgeLang === 'ro' ? 'active' : ''}" data-lang="ro">
                <span class="flag">🇷🇴</span>
                <span class="name">Română</span>
              </button>
              <button type="button" class="lang-btn ${this.state.bridgeLang === 'ur' ? 'active' : ''}" data-lang="ur">
                <span class="flag">🇵🇰</span>
                <span class="name arabic-text">اردو</span>
              </button>
            </div>
          </div>

          <button type="submit" class="btn-primary" style="margin-top: 1rem;">
            <span>🚀 ${ACOLLIDA_DATA.ui.startSessionBtn[this.state.bridgeLang] || "Comença la sessió"}</span>
          </button>
        </form>
      </div>
    `;
  },

  handleStartSession(e) {
    e.preventDefault();
    const nameInput = document.getElementById("student-name");
    const name = nameInput.value.trim();
    if (!name) return;

    this.state.studentName = name;
    if (!this.state.startTime) {
      this.state.startTime = new Date();
    }
    this.syncActiveStudentProfile();
    this.saveToStorage();
    this.updateHeaderBadge();
    this.renderCategoriesView();

    // Salutació inicial amb síntesi de veu en català
    AudioManager.speak(`Hola ${name}! Benvingut a l'aula d'acollida.`);
  },

  updateHeaderBadge() {
    const userBadge = document.getElementById("user-badge");
    const userNameSpan = document.getElementById("user-name-display");
    if (userBadge && userNameSpan) {
      const flags = { es: "🇪🇸", fr: "🇫🇷", en: "🇬🇧", ar: "🇲🇦", uk: "🇺🇦", zh: "🇨🇳", ro: "🇷🇴", ur: "🇵🇰" };
      const flag = flags[this.state.bridgeLang] || "🌍";
      userNameSpan.innerHTML = `${this.escapeHTML(this.state.studentName)} <span title="Llengua de suport: ${this.state.bridgeLang.toUpperCase()}" style="font-size: 1.1em; margin-left: 0.25rem;">${flag}</span>`;
      userBadge.style.display = "flex";
    }
  },

  // --- VISTA DE TEMES I CATEGORIES ---
  renderCategoriesView() {
    if (typeof VoiceLab !== "undefined") VoiceLab.clearAll();
    this.state.currentCategory = null;
    const mainWrapper = document.getElementById("main-wrapper");
    const lang = this.state.bridgeLang;
    const isArabic = lang === "ar" || lang === "ur";

    let cardsHtml = this.getAllCategories().map(cat => {
      const titleBridge = cat.titol[lang] || cat.titol.es;
      const descBridge = cat.descripcio[lang] || cat.descripcio.es;

      // Comptar paraules completades
      const totalWords = this.getCategoryWords(cat.id).length;
      const doneWords = this.getCategoryWords(cat.id).filter(v => this.state.discoveredWords.has(v.id)).length;

      return `
        <div class="category-card" style="--cat-color: ${cat.color}" onclick="App.openCategory('${cat.id}')">
          <div class="cat-icon">${cat.icon}</div>
          <h3 class="cat-title-ca">${cat.titol.ca}</h3>
          <p class="cat-title-bridge ${isArabic ? 'arabic-text' : ''}">${titleBridge}</p>
          <p class="cat-desc ${isArabic ? 'arabic-text' : ''}">${descBridge}</p>
          <div style="margin-top: 1rem; font-size: 0.82rem; font-weight: 700; color: var(--text-muted);">
            Progrés: ${doneWords} / ${totalWords} paraules
          </div>
        </div>
      `;
    }).join("");

    mainWrapper.innerHTML = `
      <div class="section-header">
        <div>
          <h2 class="section-title">Temes d'Aprenentatge</h2>
          <p style="color: var(--text-muted);">Tria un tema per començar a descobrir vocabulari i practicar:</p>
        </div>
        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
          <button class="btn-primary ${isArabic ? 'arabic-text' : ''}" onclick="App.openGlobalChallenge()" title="Practicar totes les categories barrejades">
            🌟 ${ACOLLIDA_DATA.ui.globalChallengeBtn[lang] || "Repte Global"}
          </button>
          <button class="btn-secondary" onclick="App.showTeacherPanel()" title="Espai docent: gestionar vocabulari propi de l'escola">
            🏫 Espai Docent
          </button>
          <button class="btn-secondary" onclick="App.showFinishModal()">
            📄 ${ACOLLIDA_DATA.ui.finishSessionBtn[lang] || "Finalitza i Descarrega"}
          </button>
        </div>
      </div>
      <div class="categories-grid">
        ${cardsHtml}
      </div>
    `;
  },

  // --- VISTA DETALLADA DEL TEMA (DESCOBREIX & REPTES) ---
  openCategory(catId) {
    if (typeof VoiceLab !== "undefined") VoiceLab.clearAll();
    this.state.currentCategory = catId;
    this.state.sentenceGame = null;
    this.initMemoryGame();
    this.renderCategoryContent();
  },

  openGlobalChallenge() {
    if (typeof VoiceLab !== "undefined") VoiceLab.clearAll();
    this.state.currentCategory = "__global__";
    this.state.currentMode = "practice";
    this.state.intruderGame = null;
    this.state.sentenceGame = null;
    this.initMemoryGame();
    this.renderCategoryContent();
  },

  setPracticeLevel(level) {
    this.state.practiceLevel = level === 2 ? 2 : 1;
    if (this.state.practiceType === 'sentence') {
      this.initSentenceGame();
    }
    this.renderCategoryContent();
  },

  setPracticeType(type) {
    this.state.practiceType = type;
    if (type === 'memory') {
      this.initMemoryGame();
    } else if (type === 'intruder') {
      this.initIntruderGame();
    } else if (type === 'sentence') {
      this.initSentenceGame();
    }
    this.renderCategoryContent();
  },

  setMode(mode) {
    this.state.currentMode = mode;
    this.renderCategoryContent();
  },

  renderCategoryContent() {
    const isGlobal = this.state.currentCategory === "__global__";
    const lang = this.state.bridgeLang;
    const isArabic = lang === "ar" || lang === "ur";
    const cat = isGlobal
      ? {
          id: "__global__",
          icon: "🌟",
          titol: { ca: ACOLLIDA_DATA.ui.globalChallengeTitle[lang] || "Repte Global · Tots els temes" }
        }
      : this.getAllCategories().find(c => c.id === this.state.currentCategory);
    if (!cat) return;

    const mainWrapper = document.getElementById("main-wrapper");
    const words = this.getCategoryWords(cat.id);

    mainWrapper.innerHTML = `
      <div class="topic-top-bar">
        <button class="btn-secondary" onclick="App.renderCategoriesView()">
          ⬅️ ${ACOLLIDA_DATA.ui.changeCategoryBtn[lang] || "Tornar"}
        </button>

        <div style="text-align: center;">
          <h2 style="font-size: 1.35rem; color: var(--text-main);" class="${isGlobal && isArabic ? 'arabic-text' : ''}">
            ${cat.icon} ${cat.titol.ca}
          </h2>
          ${!isGlobal ? `
            <span style="font-size: 0.95rem; color: var(--text-muted);" class="${isArabic ? 'arabic-text' : ''}">
              ${cat.titol[lang] || ''}
            </span>
          ` : `
            <span style="font-size: 0.9rem; color: var(--text-muted);" class="${isArabic ? 'arabic-text' : ''}">
              ${ACOLLIDA_DATA.ui.globalChallengeSubtitle[lang] || "Repàs combinat de tots els conceptes"} (${words.length})
            </span>
          `}
        </div>

        ${!isGlobal ? `
          <div style="display: flex; gap: 0.6rem; align-items: center; flex-wrap: wrap;">
            <button class="btn-secondary" onclick="App.showFlashcardsModal()" title="Imprimir targetes de vocabulari d'aquest tema">
              🖨️ Targetes
            </button>
            <button class="btn-secondary" onclick="App.showWorksheetModal()" title="Generar fitxes d'activitats de treball en paper d'aquest tema">
              📝 Fitxa de treball
            </button>
            <div class="tabs-container">
              <button 
                class="tab-btn ${this.state.currentMode === 'discover' ? 'active' : ''}" 
                onclick="App.setMode('discover')">
                ${ACOLLIDA_DATA.ui.modeDiscover[lang] || "Descobreix 🎧"}
              </button>
              <button 
                class="tab-btn ${this.state.currentMode === 'practice' ? 'active' : ''}" 
                onclick="App.setMode('practice')">
                ${ACOLLIDA_DATA.ui.modePractice[lang] || "Reptes 🎯"}
              </button>
            </div>
          </div>
        ` : '<div></div>'}
      </div>

      <div id="mode-content-container">
        ${(isGlobal || this.state.currentMode === 'practice') ? this.renderPracticeArea(words) : this.renderDiscoverCards(words)}
      </div>
    `;
  },

  // --- MODE DESCOBREIX: TARGETES LÈXIQUES AMB ÀUDIO ---
  renderDiscoverCards(words) {
    const lang = this.state.bridgeLang;
    const isArabic = lang === "ar" || lang === "ur";

    return `
      <div class="vocab-grid">
        ${words.map(w => {
          const bridgeWord = w[lang] || w.es;
          const phonetic = (lang === 'ar' && w.ar_fonetica) 
            ? `<div class="card-phonetic">Pronunciació: ${w.ar_fonetica}</div>` 
            : ((lang === 'ur' && w.ur_fonetica) ? `<div class="card-phonetic">Pronunciació: ${w.ur_fonetica}</div>` : '');
          const phraseCa = w.frase_model ? w.frase_model.ca : '';
          const phraseBridge = (w.frase_model && w.frase_model[lang]) ? w.frase_model[lang] : '';

          return `
            <div class="vocab-card" id="card-${w.id}">
              <div class="card-img-wrap">
                <span class="emoji-fallback">${w.icon}</span>
              </div>
              <div class="card-word-ca">${w.ca}</div>
              <div class="card-word-bridge ${isArabic ? 'arabic-text' : ''}">${bridgeWord}</div>
              ${phonetic}

              <div class="card-audio-actions">
                <button class="btn-speak" onclick="App.listenWord('${w.id}', 'ca')">
                  🔊 Català
                </button>
                <button class="btn-speak btn-speak-bridge" onclick="App.listenWord('${w.id}', '${lang}')">
                  🎧 ${lang.toUpperCase()}
                </button>
              </div>

              <div class="card-voice-lab" id="voice-lab-${w.id}">
                ${this.renderVoiceLabControls(w.id)}
              </div>

              ${phraseCa ? `
                <div class="card-phrase-box">
                  <p class="phrase-ca">
                    <span>💬 "${phraseCa}"</span>
                    <button 
                      style="background:none; border:none; cursor:pointer; font-size: 1rem;" 
                      title="Escolta la frase en català"
                      aria-label="Escolta la frase en català"
                      onclick="App.listenPhrase('${w.id}', 'ca')">🔊</button>
                  </p>
                  <p class="phrase-bridge ${isArabic ? 'arabic-text' : ''}">
                    <span>${phraseBridge}</span>
                    <button 
                      style="background:none; border:none; cursor:pointer; font-size: 1rem; margin-inline-start: 0.35rem;" 
                      title="Escolta la frase en ${lang.toUpperCase()}"
                      aria-label="Escolta la frase en ${lang.toUpperCase()}"
                      onclick="App.listenPhrase('${w.id}', '${lang}')">🎧</button>
                  </p>
                </div>
              ` : ''}
            </div>
          `;
        }).join("")}
      </div>
    `;
  },

  listenWord(wordId, lang) {
    const item = this.getWord(wordId);
    if (!item) return;

    this.state.discoveredWords.add(wordId);
    this.saveToStorage();

    const textToSpeak = lang === 'ca' ? item.ca : (item[lang] || item.es);
    // Si la llengua disposa de fitxers d'àudio natius locals (ar, uk, zh), els prioritzem
    const localAudio = (lang === 'ar' || lang === 'uk' || lang === 'zh')
      ? `audio/${lang}/${item.id}.mp3`
      : null;

    AudioManager.speak(textToSpeak, lang, localAudio);

    // Feedback visual a la targeta
    const card = document.getElementById(`card-${wordId}`);
    if (card) {
      card.style.borderColor = "var(--primary-color)";
      card.classList.add("playing-audio");
      setTimeout(() => { 
        card.style.borderColor = ""; 
        card.classList.remove("playing-audio");
      }, 700);
    }
  },

  listenPhrase(wordId, lang) {
    const item = this.getWord(wordId);
    if (!item || !item.frase_model) return;

    const textToSpeak = lang === 'ca' ? item.frase_model.ca : (item.frase_model[lang] || item.frase_model.es);
    const localAudio = (lang === 'ar' || lang === 'uk' || lang === 'zh')
      ? `audio/${lang}/${item.id}_frase.mp3`
      : null;

    AudioManager.speak(textToSpeak, lang, localAudio);
  },

  // --- LABORATORI DE VEU «ESCOLTA'T I REPETEIX» (PROPOSTA 2) ---
  renderVoiceLabControls(wordId) {
    const lang = this.state.bridgeLang || 'es';
    if (typeof VoiceLab !== "undefined" && VoiceLab.isRecording(wordId)) {
      return `
        <div class="recording-badge" role="status" aria-live="assertive">
          <span class="rec-dot" aria-hidden="true">🔴</span>
          <span>${ACOLLIDA_DATA.ui.recordingNow[lang] || "Gravant..."} (<span id="rec-sec-${wordId}">6</span>s)</span>
          <button class="btn-stop-rec" onclick="App.stopRecordingVoice('${wordId}')" title="${ACOLLIDA_DATA.ui.stopRecordingBtn[lang] || 'Atura'}" aria-label="${ACOLLIDA_DATA.ui.stopRecordingBtn[lang] || 'Atura ⏹️'}">
            ${ACOLLIDA_DATA.ui.stopRecordingBtn[lang] || 'Atura ⏹️'}
          </button>
        </div>
      `;
    }

    if (typeof VoiceLab !== "undefined" && VoiceLab.hasRecording(wordId)) {
      return `
        <div class="voice-lab-controls">
          <button class="btn-play-rec" id="btn-play-${wordId}" onclick="App.playRecordedVoice('${wordId}')" title="${ACOLLIDA_DATA.ui.listenYourselfBtn[lang] || 'Escolta\'t'}" aria-label="${ACOLLIDA_DATA.ui.listenYourselfBtn[lang] || 'Escolta\'t'}">
            ${ACOLLIDA_DATA.ui.listenYourselfBtn[lang] || 'Escolta\'t ▶️'}
          </button>
          <button class="btn-retry-rec" onclick="App.startRecordingVoice('${wordId}')" title="${ACOLLIDA_DATA.ui.reRecordBtn[lang] || 'Repeteix'}" aria-label="${ACOLLIDA_DATA.ui.reRecordBtn[lang] || 'Repeteix'}">
            ${ACOLLIDA_DATA.ui.reRecordBtn[lang] || 'Repeteix 🔄'}
          </button>
        </div>
      `;
    }

    return `
      <button class="btn-record-trigger" onclick="App.startRecordingVoice('${wordId}')" title="${ACOLLIDA_DATA.ui.recordVoiceBtn[lang] || 'Grava\'t'}" aria-label="${ACOLLIDA_DATA.ui.recordVoiceBtn[lang] || 'Grava\'t'}">
        ${ACOLLIDA_DATA.ui.recordVoiceBtn[lang] || 'Grava\'t 🎙️'}
      </button>
    `;
  },

  startRecordingVoice(wordId) {
    if (typeof VoiceLab === "undefined" || !VoiceLab.isSupported()) {
      this.showVoiceLabPermissionModal("unsupported");
      return;
    }

    // Aturem qualsevol reproducció de síntesi de veu o àudio natiu previ per no gravar soroll
    if (typeof AudioManager !== "undefined" && typeof AudioManager.stop === "function") {
      AudioManager.stop();
    }

    // Si hi havia un altre mot gravant-se, restaurem el seu contenidor visual
    if (VoiceLab.activeWordId && VoiceLab.activeWordId !== wordId) {
      const prevId = VoiceLab.activeWordId;
      VoiceLab.stopRecording();
      const prevContainer = document.getElementById(`voice-lab-${prevId}`);
      if (prevContainer) {
        prevContainer.innerHTML = this.renderVoiceLabControls(prevId);
      }
    }

    // Actualització immediata de la targeta seleccionada a l'estat "gravant"
    const container = document.getElementById(`voice-lab-${wordId}`);
    const lang = this.state.bridgeLang || 'es';
    if (container) {
      container.innerHTML = `
        <div class="recording-badge" role="status" aria-live="assertive">
          <span class="rec-dot" aria-hidden="true">🔴</span>
          <span>${ACOLLIDA_DATA.ui.recordingNow[lang] || "Gravant..."} (<span id="rec-sec-${wordId}">6</span>s)</span>
          <button class="btn-stop-rec" onclick="App.stopRecordingVoice('${wordId}')" title="${ACOLLIDA_DATA.ui.stopRecordingBtn[lang] || 'Atura'}" aria-label="${ACOLLIDA_DATA.ui.stopRecordingBtn[lang] || 'Atura ⏹️'}">
            ${ACOLLIDA_DATA.ui.stopRecordingBtn[lang] || 'Atura ⏹️'}
          </button>
        </div>
      `;
    }

    VoiceLab.startRecording(
      wordId,
      (secondsLeft) => {
        const span = document.getElementById(`rec-sec-${wordId}`);
        if (span) span.textContent = secondsLeft;
      },
      (finishedWordId) => {
        const c = document.getElementById(`voice-lab-${finishedWordId}`);
        if (c) c.innerHTML = this.renderVoiceLabControls(finishedWordId);
      },
      (errorType) => {
        const c = document.getElementById(`voice-lab-${wordId}`);
        if (c) c.innerHTML = this.renderVoiceLabControls(wordId);
        this.showVoiceLabPermissionModal(errorType);
      }
    );
  },

  stopRecordingVoice(wordId) {
    if (typeof VoiceLab !== "undefined") {
      VoiceLab.stopRecording();
      const container = document.getElementById(`voice-lab-${wordId}`);
      if (container) {
        setTimeout(() => {
          if (container) container.innerHTML = this.renderVoiceLabControls(wordId);
        }, 120);
      }
    }
  },

  playRecordedVoice(wordId) {
    if (typeof VoiceLab === "undefined") return;
    const btn = document.getElementById(`btn-play-${wordId}`);
    VoiceLab.playRecording(
      wordId,
      () => {
        if (btn) btn.classList.add("playing");
      },
      () => {
        if (btn) btn.classList.remove("playing");
      }
    );
  },

  showVoiceLabPermissionModal(errorType) {
    let title = "🎙️ Accés al Micròfon";
    let message = "";
    let help = "";

    if (errorType === "permission_denied") {
      title = "🎙️ Permís de Micròfon Denegat";
      message = "El navegador o el sistema operatiu ha bloquejat l'accés al micròfon.";
      help = `
        <div style="background: var(--card-subtle-bg); padding: 1rem; border-radius: var(--radius-md); font-size: 0.9rem; text-align: left; margin: 1rem 0;">
          <strong>Com solucionar-ho:</strong>
          <ul style="margin: 0.5rem 0 0 1.25rem; padding: 0; line-height: 1.5;">
            <li><strong>A Chrome / Edge / Chromebook:</strong> Clica a la icona del candau o ajustos al costat de l'adreça web (URL) i activa l'opció <em>Micròfon</em>.</li>
            <li><strong>A Safari / iPadOS / iOS:</strong> Vés a <em>Ajustos > Safari > Micròfon</em> i selecciona <em>Permetre</em> o <em>Preguntar</em>. Assegura't també que la pestanya no estigui silenciada.</li>
            <li><strong>A Android:</strong> Comprova que el navegador tingui permís de micròfon concedit als ajustos d'aplicacions del dispositiu.</li>
          </ul>
        </div>
      `;
    } else if (errorType === "no_device") {
      title = "🎙️ Micròfon No Detectat";
      message = "No s'ha detectat cap micròfon o entrada d'àudio connectada al dispositiu.";
      help = "<p style='font-size: 0.9rem; color: var(--text-muted);'>Connecta uns auriculars amb micròfon o revisa la configuració de so del teu dispositiu.</p>";
    } else if (errorType === "unsupported" || errorType === "insecure_context") {
      title = "⚠️ Funcionalitat no disponible";
      message = "L'enregistrament de veu requereix connexió segura (HTTPS) o un navegador compatible amb l'estàndard MediaStream.";
      help = "<p style='font-size: 0.9rem; color: var(--text-muted);'>Si estàs provant l'aplicació en un entorn local o xarxa escolar, assegura't d'accedir via HTTPS o localhost.</p>";
    } else {
      title = "🎙️ Avís del Laboratori de Veu";
      message = "No s'ha pogut iniciar l'enregistrament.";
      help = "<p style='font-size: 0.9rem; color: var(--text-muted);'>Torna-ho a provar d'aquí a uns segons o comprova que cap altra aplicació estigui blocant el micròfon.</p>";
    }

    const modalHtml = `
      <div class="modal-overlay" id="voicelab-modal" role="dialog" aria-modal="true" aria-labelledby="voicelab-title">
        <div class="modal-content modal-dialog-flex" style="max-width: 520px; text-align: center;">
          <div class="modal-header-pinned">
            <h3 id="voicelab-title" style="margin: 0; color: var(--text-heading); font-size: 1.15rem;">
              ${title}
            </h3>
            <button class="btn-secondary" onclick="App.closeModal()" aria-label="Tancar finestra">✖️</button>
          </div>
          <div style="padding: 1.25rem 0.5rem;">
            <p style="font-size: 0.95rem; color: var(--text-main); margin-bottom: 0.5rem;">${message}</p>
            ${help}
            <p style="font-size: 0.8rem; color: var(--text-muted); margin-top: 1rem; border-top: 1px dashed var(--border-color); padding-top: 0.75rem;">
              🔒 <strong>Privacitat DUA:</strong> La teva veu es processa 100% a la memòria RAM del teu dispositiu i s'esborra automàticament en canviar de tema o tancar la sessió. Mai s'envia a cap servidor extern.
            </p>
          </div>
          <div class="modal-footer-pinned">
            <button class="btn-primary" onclick="App.closeModal()" style="width: 100%;">D'acord, entesos 👍</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById("modal-container").innerHTML = modalHtml;
  },

  // --- MODE PRÀCTICA / REPTES AUTOAVALUATIUS ---
  renderPracticeArea(words) {
    const lang = this.state.bridgeLang;
    const isArabic = lang === "ar" || lang === "ur";
    const type = this.state.practiceType || "listen";
    const level = this.state.practiceLevel || 1;

    let gameHtml = "";
    if (type === 'listen') {
      gameHtml = this.renderListenChallenge(words);
    } else if (type === 'memory') {
      gameHtml = this.renderMemoryGame(words);
    } else if (type === 'intruder') {
      gameHtml = this.renderIntruderGame(words);
    } else {
      gameHtml = this.renderSentenceGame(words);
    }

    return `
      <div class="practice-container">
        <div class="practice-level-bar" role="group" aria-label="Nivell de dificultat">
          <span class="level-label ${isArabic ? 'arabic-text' : ''}">${ACOLLIDA_DATA.ui.levelLabel[lang] || "Nivell:"}</span>
          <button 
            class="level-pill ${level === 1 ? 'active' : ''} ${isArabic ? 'arabic-text' : ''}" 
            onclick="App.setPracticeLevel(1)"
            title="Mode inicial amb paraules soltes i suport de llengua pont">
            🌱 ${ACOLLIDA_DATA.ui.level1Btn[lang] || "Nivell 1 · Paraules"}
          </button>
          <button 
            class="level-pill ${level === 2 ? 'active' : ''} ${isArabic ? 'arabic-text' : ''}" 
            onclick="App.setPracticeLevel(2)"
            title="Mode avançat amb frases completes i lectura sense traducció pont">
            🚀 ${ACOLLIDA_DATA.ui.level2Btn[lang] || "Nivell 2 · Frases i Lectura"}
          </button>
        </div>

        <div class="practice-subnav" role="tablist" aria-label="Tipus de repte">
          <button 
            class="subnav-btn ${type === 'listen' ? 'active' : ''} ${isArabic ? 'arabic-text' : ''}" 
            onclick="App.setPracticeType('listen')"
            role="tab"
            aria-selected="${type === 'listen'}">
            🎧 ${ACOLLIDA_DATA.ui.challengeListenTitle[lang] || "Repte auditiu"}
          </button>
          <button 
            class="subnav-btn ${type === 'memory' ? 'active' : ''} ${isArabic ? 'arabic-text' : ''}" 
            onclick="App.setPracticeType('memory')"
            role="tab"
            aria-selected="${type === 'memory'}">
            🃏 ${ACOLLIDA_DATA.ui.challengeMemoryTitle[lang] || "Joc de parelles (Memory)"}
          </button>
          <button 
            class="subnav-btn ${type === 'intruder' ? 'active' : ''} ${isArabic ? 'arabic-text' : ''}" 
            onclick="App.setPracticeType('intruder')"
            role="tab"
            aria-selected="${type === 'intruder'}">
            🕵️‍♂️ ${ACOLLIDA_DATA.ui.challengeIntruderTitle[lang] || "Troba l'intrús"}
          </button>
          <button 
            class="subnav-btn ${type === 'sentence' ? 'active' : ''} ${isArabic ? 'arabic-text' : ''}" 
            onclick="App.setPracticeType('sentence')"
            role="tab"
            aria-selected="${type === 'sentence'}">
            🧩 ${ACOLLIDA_DATA.ui.challengeSentenceOrderTitle[lang] || "Ordena la frase"}
          </button>
        </div>

        ${gameHtml}
      </div>
    `;
  },

  // --- REPTE AUDITIU: ESCOLTA I TRIA ---
  renderListenChallenge(words) {
    const lang = this.state.bridgeLang;
    const isArabic = lang === "ar" || lang === "ur";
    const level = this.state.practiceLevel || 1;

    // En Nivell 2 prioritzem paraules que tinguin frase_model.ca
    const pool = (level === 2)
      ? words.filter(w => w.frase_model && w.frase_model.ca)
      : words;
    const activePool = pool.length ? pool : words;

    // Triem una paraula aleatòria com a repte
    const targetWord = activePool[Math.floor(Math.random() * activePool.length)];

    // Triem 3 distractors
    const otherWords = words.filter(w => w.id !== targetWord.id);
    const shuffledOthers = otherWords.sort(() => 0.5 - Math.random()).slice(0, 3);
    const options = [targetWord, ...shuffledOthers].sort(() => 0.5 - Math.random());

    // Guardem el repte actual en memòria
    this.currentChallenge = {
      targetId: targetWord.id,
      answered: false
    };

    const instrText = level === 2
      ? (ACOLLIDA_DATA.ui.challengeListenL2Instr[lang] || "Escolta la frase sencera i selecciona el concepte corresponent:")
      : (ACOLLIDA_DATA.ui.challengeListenInstr[lang] || "Clica l'altaveu i selecciona la imatge corresponent:");

    const listenHint = level === 2
      ? (ACOLLIDA_DATA.ui.clickToListenPhrase[lang] || "(Fes clic per escoltar la frase)")
      : (ACOLLIDA_DATA.ui.clickToListen[lang] || "(Fes clic per escoltar)");

    return `
      <div class="practice-header">
        <h3 class="${isArabic ? 'arabic-text' : ''}">🎯 ${ACOLLIDA_DATA.ui.challengeListenTitle[lang] || "Repte auditiu"}</h3>
        <p class="${isArabic ? 'arabic-text' : ''}">
          ${instrText}
        </p>
      </div>

      <div class="challenge-box">
        <button class="big-speaker-btn" onclick="App.playChallengeAudio('${targetWord.id}')" title="Escolta en català" aria-label="Escolta en català">
          🔊
        </button>
        <span class="${isArabic ? 'arabic-text' : ''}" style="font-weight: 600; color: var(--text-muted);">
          ${listenHint}
        </span>

        <div class="challenge-options-grid">
          ${options.map(opt => `
            <button 
              class="option-btn" 
              id="opt-${opt.id}" 
              onclick="App.checkOption('${opt.id}', '${targetWord.id}')">
              <span class="opt-icon">${opt.icon}</span>
              <span class="opt-text">${this.escapeHTML(opt.ca)}</span>
            </button>
          `).join("")}
        </div>

        <div id="feedback-box" class="feedback-banner"></div>

        <div id="next-challenge-wrap" style="display: none; margin-top: 1rem;">
          <button class="btn-primary" onclick="App.nextChallenge()">
            Següent repte ➡️
          </button>
        </div>
      </div>
    `;
  },

  playChallengeAudio(wordId) {
    const item = this.getWord(wordId);
    if (!item) return;
    if (this.state.practiceLevel === 2 && item.frase_model && item.frase_model.ca) {
      AudioManager.speak(item.frase_model.ca, 'ca');
    } else {
      AudioManager.speak(item.ca, 'ca');
    }
  },

  checkOption(selectedId, targetId) {
    if (this.currentChallenge.answered) return;

    const feedbackBox = document.getElementById("feedback-box");
    const nextWrap = document.getElementById("next-challenge-wrap");
    const isCorrect = (selectedId === targetId);

    // Registre de l'intent
    this.state.quizAnswers.push({
      wordId: targetId,
      selectedId: selectedId,
      isCorrect: isCorrect,
      timestamp: new Date().toISOString()
    });
    this.saveToStorage();

    const selectedBtn = document.getElementById(`opt-${selectedId}`);

    if (isCorrect) {
      this.currentChallenge.answered = true;
      if (selectedBtn) selectedBtn.classList.add("correct");
      AudioManager.playSuccessSound();
      this.launchConfetti();

      feedbackBox.className = "feedback-banner success";
      feedbackBox.innerHTML = `🌟 ${ACOLLIDA_DATA.ui.wellDone[this.state.bridgeLang] || "Molt bé! Felicitats!"}`;
      nextWrap.style.display = "block";
    } else {
      if (selectedBtn) {
        selectedBtn.classList.add("wrong");
        setTimeout(() => selectedBtn.classList.remove("wrong"), 600);
      }
      AudioManager.playRetrySound();

      feedbackBox.className = "feedback-banner retry";
      feedbackBox.innerHTML = `💪 ${ACOLLIDA_DATA.ui.tryAgain[this.state.bridgeLang] || "Torna-ho a provar!"}`;
    }
  },

  nextChallenge() {
    this.renderCategoryContent();
  },

  // --- JOC DE PARELLES (MEMORY GAME) ---
  initMemoryGame() {
    const isGlobal = this.state.currentCategory === "__global__";
    const catWords = this.getCategoryWords(this.state.currentCategory);
    if (!catWords.length) return;

    // En Repte Global barregem fins a 6 parelles (12 cartes); en categoria, fins a 4 parelles
    const maxPairs = isGlobal ? 6 : 4;
    const shuffled = [...catWords].sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, Math.min(maxPairs, shuffled.length));

    const cards = [];
    selected.forEach(item => {
      // Carta tipus icona
      cards.push({
        id: `mem_icon_${item.id}`,
        wordId: item.id,
        type: 'icon',
        icon: item.icon,
        ca: item.ca,
        flipped: false,
        matched: false
      });
      // Carta tipus paraula escrita
      cards.push({
        id: `mem_word_${item.id}`,
        wordId: item.id,
        type: 'word',
        icon: item.icon,
        ca: item.ca,
        flipped: false,
        matched: false
      });
    });

    cards.sort(() => 0.5 - Math.random());

    this.memoryGame = {
      cards: cards,
      selectedCards: [],
      matchedPairs: 0,
      totalPairs: selected.length,
      isLocked: false
    };
  },

  renderMemoryGame(words) {
    if (!this.memoryGame || !this.memoryGame.cards || !this.memoryGame.cards.length) {
      this.initMemoryGame();
    }

    const lang = this.state.bridgeLang;
    const isArabic = lang === "ar" || lang === "ur";
    const mg = this.memoryGame;
    const isFinished = mg.matchedPairs >= mg.totalPairs && mg.totalPairs > 0;

    return `
      <div class="practice-header">
        <h3>🃏 ${ACOLLIDA_DATA.ui.challengeMemoryTitle[lang] || "Joc de parelles (Memory)"}</h3>
        <p class="${isArabic ? 'arabic-text' : ''}">
          ${ACOLLIDA_DATA.ui.challengeMemoryInstr[lang] || "Gira dues targetes per associar la imatge amb la paraula en català:"}
        </p>
        <div id="memory-score-display" style="margin-top: 0.6rem; font-weight: 700; color: var(--primary-color);">
          Parelles trobades: ${mg.matchedPairs} / ${mg.totalPairs}
        </div>
      </div>

      <div class="memory-grid" id="memory-grid">
        ${mg.cards.map((card, idx) => `
          <div 
            class="memory-card ${card.flipped ? 'flipped' : ''} ${card.matched ? 'matched' : ''}" 
            id="mcard-${card.id}"
            onclick="App.flipMemoryCard('${card.id}')"
            onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();App.flipMemoryCard('${card.id}');}"
            tabindex="0"
            role="button"
            aria-label="${card.flipped || card.matched ? (card.type === 'icon' ? 'Imatge ' + card.ca : 'Paraula ' + card.ca) : 'Targeta oculta ' + (idx + 1)}">
            <div class="memory-card-face memory-card-back">
              🎒
            </div>
            <div class="memory-card-face memory-card-front">
              ${card.type === 'icon' 
                ? `<span class="memory-card-icon">${card.icon}</span>` 
                : `<span class="memory-card-word">${card.ca}</span>`}
            </div>
          </div>
        `).join("")}
      </div>

      ${isFinished ? `
        <div class="memory-victory-box">
          <div style="font-size: 2.2rem; margin-bottom: 0.5rem;">🌟🎉👏</div>
          <h4 style="font-size: 1.3rem; color: #10b981; margin-bottom: 0.5rem;">
            ${ACOLLIDA_DATA.ui.memoryWellDone[lang] || "Fantàstic! Has trobat totes les parelles!"}
          </h4>
          <button class="btn-primary" onclick="App.restartMemoryGame()" style="margin-top: 1rem;">
            ${ACOLLIDA_DATA.ui.playAgainBtn[lang] || "Jugar una altra partida 🔄"}
          </button>
        </div>
      ` : ''}
    `;
  },

  flipMemoryCard(cardId) {
    const mg = this.memoryGame;
    if (!mg || mg.isLocked) return;

    const card = mg.cards.find(c => c.id === cardId);
    if (!card || card.flipped || card.matched) return;

    // Gira la targeta
    card.flipped = true;
    mg.selectedCards.push(card);

    // Pronunciem la paraula en català per reforçar el so
    AudioManager.speak(card.ca, 'ca');

    // Actualitzem l'element al DOM
    const el = document.getElementById(`mcard-${card.id}`);
    if (el) el.classList.add("flipped");

    if (mg.selectedCards.length === 2) {
      const [c1, c2] = mg.selectedCards;
      if (c1.wordId === c2.wordId) {
        // Parella correcta!
        c1.matched = true;
        c2.matched = true;
        mg.matchedPairs++;
        mg.selectedCards = [];

        this.state.discoveredWords.add(c1.wordId);
        this.state.quizAnswers.push({
          wordId: c1.wordId,
          selectedId: c2.wordId,
          isCorrect: true,
          timestamp: new Date().toISOString()
        });
        this.saveToStorage();

        setTimeout(() => {
          const el1 = document.getElementById(`mcard-${c1.id}`);
          const el2 = document.getElementById(`mcard-${c2.id}`);
          if (el1) el1.classList.add("matched");
          if (el2) el2.classList.add("matched");
          AudioManager.playSuccessSound();

          if (mg.matchedPairs >= mg.totalPairs) {
            this.launchConfetti();
            this.renderCategoryContent();
          } else {
            const scoreDisplay = document.getElementById("memory-score-display");
            if (scoreDisplay) {
              scoreDisplay.textContent = `Parelles trobades: ${mg.matchedPairs} / ${mg.totalPairs}`;
            }
          }
        }, 300);
      } else {
        // No coincideixen
        mg.isLocked = true;
        setTimeout(() => {
          AudioManager.playRetrySound();
        }, 350);

        setTimeout(() => {
          c1.flipped = false;
          c2.flipped = false;
          mg.selectedCards = [];
          mg.isLocked = false;
          const el1 = document.getElementById(`mcard-${c1.id}`);
          const el2 = document.getElementById(`mcard-${c2.id}`);
          if (el1) el1.classList.remove("flipped");
          if (el2) el2.classList.remove("flipped");
        }, 1100);
      }
    }
  },

  restartMemoryGame() {
    this.initMemoryGame();
    this.renderCategoryContent();
  },

  // --- NOU MINIJOC: TROBA L'INTRÚS (ODD ONE OUT) ---
  initIntruderGame() {
    const allCats = this.getAllCategories();
    const isGlobal = this.state.currentCategory === "__global__";
    const baseCat = isGlobal
      ? allCats[Math.floor(Math.random() * allCats.length)]
      : allCats.find(c => c.id === this.state.currentCategory);
    if (!baseCat) return;

    const catWords = this.getCategoryWords(baseCat.id);
    if (!catWords.length) return;

    // Triem 3 paraules de la categoria base
    const shuffledCurrent = [...catWords].sort(() => 0.5 - Math.random());
    const targetCurrentWords = shuffledCurrent.slice(0, Math.min(3, catWords.length)).map(w => ({
      ...w,
      isIntruder: false
    }));

    // Triem una altra categoria diferent per extreure l'intrús
    const otherCats = allCats.filter(c => c.id !== baseCat.id);
    const otherCat = otherCats[Math.floor(Math.random() * otherCats.length)];
    const otherWords = this.getCategoryWords(otherCat.id);
    const intruderWordRaw = otherWords[Math.floor(Math.random() * otherWords.length)];

    const intruderWord = {
      ...intruderWordRaw,
      isIntruder: true
    };

    // Barregem els 4 elements resultants
    const allOptions = [...targetCurrentWords, intruderWord].sort(() => 0.5 - Math.random());

    const currentScore = (this.state.intruderGame && this.state.intruderGame.category === this.state.currentCategory)
      ? this.state.intruderGame.score
      : 0;

    this.state.intruderGame = {
      category: this.state.currentCategory,
      catObj: baseCat,
      intruderWord: intruderWord,
      intruderCat: otherCat,
      options: allOptions,
      answered: false,
      score: currentScore
    };
  },

  renderIntruderGame(words) {
    if (!this.state.intruderGame || this.state.intruderGame.category !== this.state.currentCategory) {
      this.initIntruderGame();
    }
    const game = this.state.intruderGame;
    if (!game) return '';

    const lang = this.state.bridgeLang;
    const isArabic = lang === "ar" || lang === "ur";
    const level = this.state.practiceLevel || 1;

    return `
      <div class="practice-header">
        <h3>🕵️‍♂️ ${ACOLLIDA_DATA.ui.challengeIntruderTitle[lang] || "Troba l'intrús"} ${level === 2 ? '· Lectura' : ''}</h3>
        <p class="${isArabic ? 'arabic-text' : ''}">
          ${ACOLLIDA_DATA.ui.challengeIntruderInstr[lang] || "Tres elements pertanyen a aquest tema. Quin és l'intrús que no hi pertany?"}
        </p>
      </div>

      <div class="intruder-box">
        <div class="intruder-meta">
          <div class="intruder-score" id="intruder-score-display">
            🏆 Intrusos descoberts: ${game.score}
          </div>
          <button class="btn-secondary" onclick="App.nextRoundIntruder()" style="padding: 0.35rem 0.8rem; font-size: 0.85rem;" title="Generar un nou repte d'intrús">
            🔄 Nou repte
          </button>
        </div>

        <div class="intruder-grid">
          ${game.options.map(opt => `
            <div 
              class="intruder-card" 
              id="icard-${opt.id}" 
              onclick="App.checkIntruder('${opt.id}', ${opt.isIntruder})"
              role="button"
              tabindex="0"
              aria-label="${this.escapeHTML(opt.ca)}">
              <span class="intruder-card-icon">${opt.icon}</span>
              <span class="intruder-card-word">${this.escapeHTML(opt.ca)}</span>
              ${level === 1 ? `
                <span class="intruder-card-bridge ${isArabic ? 'arabic-text' : ''}">
                  ${this.escapeHTML(opt[lang] || opt.es || '')}
                </span>
              ` : ''}
              <button 
                class="intruder-audio-btn" 
                onclick="event.stopPropagation(); AudioManager.speak('${this.escapeHTML(opt.ca).replace(/'/g, "\\'")}', 'ca')" 
                title="Escolta com es diu en català"
                aria-label="Escolta la pronunciació">
                🔊
              </button>
            </div>
          `).join("")}
        </div>

        <div id="intruder-feedback" class="feedback-banner"></div>
        <div id="intruder-actions"></div>
      </div>
    `;
  },

  checkIntruder(optId, isIntruder) {
    const game = this.state.intruderGame;
    if (!game || game.answered) return;

    const clickedEl = document.getElementById(`icard-${optId}`);
    const feedbackBox = document.getElementById("intruder-feedback");
    const actionsBox = document.getElementById("intruder-actions");
    const lang = this.state.bridgeLang;
    const isArabic = lang === "ar" || lang === "ur";

    if (isIntruder) {
      game.answered = true;
      game.score++;

      AudioManager.playSuccessSound();
      this.launchConfetti();

      // Pronunciar el mot intrús
      setTimeout(() => {
        AudioManager.speak(game.intruderWord.ca, 'ca');
      }, 300);

      this.state.discoveredWords.add(game.intruderWord.id);
      this.state.quizAnswers.push({
        wordId: game.intruderWord.id,
        selectedId: optId,
        isCorrect: true,
        timestamp: new Date().toISOString()
      });
      this.saveToStorage();

      if (clickedEl) {
        clickedEl.classList.add("intruder-correct");
      }
      game.options.forEach(opt => {
        if (!opt.isIntruder) {
          const el = document.getElementById(`icard-${opt.id}`);
          if (el) el.classList.add("intruder-dimmed");
        }
      });

      const intruderCatName = game.intruderCat.titol[lang] || game.intruderCat.titol.ca;
      if (feedbackBox) {
        feedbackBox.className = "feedback-banner success";
        feedbackBox.innerHTML = `
          <div style="font-size: 1.1rem; line-height: 1.4;">
            🎉 <strong>Molt bé!</strong> L'intrús és <strong>${game.intruderWord.icon} ${this.escapeHTML(game.intruderWord.ca)}</strong> perquè pertany a: <em>${game.intruderCat.icon} ${this.escapeHTML(intruderCatName)}</em>!
          </div>
        `;
      }

      if (actionsBox) {
        actionsBox.innerHTML = `
          <button class="btn-primary" onclick="App.nextRoundIntruder()" style="margin: 1.25rem auto 0 auto; animation: popSuccess 0.4s ease;">
            Següent intrús ➡️
          </button>
        `;
      }

      const scoreEl = document.getElementById("intruder-score-display");
      if (scoreEl) {
        scoreEl.textContent = `🏆 Intrusos descoberts: ${game.score}`;
      }
    } else {
      AudioManager.playRetrySound();

      if (clickedEl) {
        clickedEl.classList.add("intruder-wrong");
        setTimeout(() => {
          clickedEl.classList.remove("intruder-wrong");
        }, 800);
      }

      const clickedWord = game.options.find(o => o.id === optId);
      const clickedName = clickedWord ? clickedWord.ca : "";

      if (feedbackBox) {
        feedbackBox.className = "feedback-banner warning";
        feedbackBox.innerHTML = `
          <div>
            🤔 <strong>${this.escapeHTML(clickedName)}</strong> sí que pertany a aquest tema. Busca quin no hi té res a veure!
          </div>
        `;
      }
    }
  },

  nextRoundIntruder() {
    this.initIntruderGame();
    this.renderCategoryContent();
  },

  // --- NOU MINIJOC: ORDENA LA FRASE (SINTAXI BICS) ---
  initSentenceGame() {
    const words = this.getCategoryWords(this.state.currentCategory).filter(
      w => w.frase_model && w.frase_model.ca && w.frase_model.ca.trim().split(/\s+/).length >= 3
    );
    if (!words.length) {
      this.state.sentenceGame = null;
      return;
    }

    const item = words[Math.floor(Math.random() * words.length)];
    const targetTokens = item.frase_model.ca.trim().split(/\s+/);
    let pool = targetTokens.map((text, idx) => ({ idx, text, used: false }));

    // Assegurem que les fitxes no surtin en l'ordre exacte
    for (let attempt = 0; attempt < 10; attempt++) {
      pool = [...pool].sort(() => 0.5 - Math.random());
      if (pool.some((t, i) => t.text !== targetTokens[i])) break;
    }

    const prevScore = (this.state.sentenceGame && this.state.sentenceGame.category === this.state.currentCategory)
      ? this.state.sentenceGame.score
      : 0;

    this.state.sentenceGame = {
      category: this.state.currentCategory,
      word: item,
      targetTokens,
      pool,
      selectedIndices: [],
      answered: false,
      feedback: null,
      score: prevScore
    };
  },

  renderSentenceGame(words) {
    if (!this.state.sentenceGame || this.state.sentenceGame.category !== this.state.currentCategory) {
      this.initSentenceGame();
    }
    const sg = this.state.sentenceGame;
    if (!sg) {
      return `
        <div class="challenge-box">
          <p style="color: var(--text-muted);">No hi ha frases model disponibles en aquesta categoria.</p>
        </div>
      `;
    }

    const lang = this.state.bridgeLang;
    const isArabic = lang === "ar" || lang === "ur";
    const level = this.state.practiceLevel || 1;
    const bridgePhrase = (sg.word.frase_model && (sg.word.frase_model[lang] || sg.word.frase_model.es)) || "";

    const builtHtml = sg.selectedIndices.length
      ? sg.selectedIndices.map((poolPos, stepIdx) => {
          const tok = sg.pool[poolPos];
          return `
            <button 
              class="sentence-chip built" 
              onclick="App.removeSentenceToken(${stepIdx})"
              ${sg.answered ? 'disabled' : ''}
              title="Clica per treure aquesta paraula">
              ${this.escapeHTML(tok.text)}
            </button>
          `;
        }).join("")
      : `<span class="sentence-placeholder ${isArabic ? 'arabic-text' : ''}">${ACOLLIDA_DATA.ui.sentencePlaceholder[lang] || "Clica les paraules de sota en ordre per formar la frase..."}</span>`;

    const poolHtml = sg.pool.map((tok, poolPos) => `
      <button 
        class="sentence-chip pool ${tok.used ? 'used' : ''}" 
        onclick="App.pickSentenceToken(${poolPos})"
        ${tok.used || sg.answered ? 'disabled' : ''}>
        ${this.escapeHTML(tok.text)}
      </button>
    `).join("");

    let feedbackHtml = "";
    if (sg.feedback === "success") {
      feedbackHtml = `
        <div class="feedback-banner success ${isArabic ? 'arabic-text' : ''}">
          🌟 <strong>${ACOLLIDA_DATA.ui.sentenceSuccessFeedback[lang] || "Molt bé! Has construït la frase correctament:"}</strong> <em dir="ltr">"${this.escapeHTML(sg.word.frase_model.ca)}"</em>
        </div>
      `;
    } else if (sg.feedback === "retry") {
      feedbackHtml = `
        <div class="feedback-banner error ${isArabic ? 'arabic-text' : ''}">
          💪 ${ACOLLIDA_DATA.ui.sentenceRetryFeedback[lang] || "Gairebé! Revisa l'ordre de les paraules o escolta la frase un altre cop."}
        </div>
      `;
    }

    return `
      <div class="practice-header">
        <h3 class="${isArabic ? 'arabic-text' : ''}">🧩 ${ACOLLIDA_DATA.ui.challengeSentenceOrderTitle[lang] || "Ordena la frase"}</h3>
        <p class="${isArabic ? 'arabic-text' : ''}">${ACOLLIDA_DATA.ui.challengeSentenceOrderInstr[lang] || "Escolta la frase model i col·loca les paraules en l'ordre correcte:"}</p>
      </div>

      <div class="challenge-box sentence-box">
        <div class="intruder-meta" style="width: 100%;">
          <div class="intruder-score ${isArabic ? 'arabic-text' : ''}">🏆 ${ACOLLIDA_DATA.ui.sentenceScoreLabel[lang] || "Frases completades:"} ${sg.score}</div>
          <button class="btn-secondary ${isArabic ? 'arabic-text' : ''}" onclick="App.nextSentenceRound()" style="padding: 0.35rem 0.8rem; font-size: 0.85rem;">
            🔄 ${ACOLLIDA_DATA.ui.sentenceAnotherBtn[lang] || "Altra frase"}
          </button>
        </div>

        <div class="sentence-prompt-row">
          <span class="sentence-word-icon">${sg.word.icon}</span>
          <button class="big-speaker-btn" onclick="AudioManager.speak('${this.escapeHTML(sg.word.frase_model.ca).replace(/'/g, "\\'")}', 'ca')" title="Escolta la frase en català" aria-label="Escolta la frase en català">
            🔊
          </button>
        </div>

        ${level === 1 && bridgePhrase ? `
          <p class="sentence-bridge-hint ${isArabic ? 'arabic-text' : ''}">
            ${this.escapeHTML(bridgePhrase)}
          </p>
        ` : ''}

        <div class="sentence-tray" dir="ltr" aria-label="Frase construïda">
          ${builtHtml}
        </div>

        <div class="sentence-pool" dir="ltr" aria-label="Paraules disponibles">
          ${poolHtml}
        </div>

        ${!sg.answered && sg.selectedIndices.length > 0 ? `
          <div style="margin-top: 0.75rem;">
            <button class="btn-secondary ${isArabic ? 'arabic-text' : ''}" onclick="App.clearSentenceTokens()" style="padding: 0.4rem 0.9rem; font-size: 0.85rem;">
              🧹 ${ACOLLIDA_DATA.ui.sentenceClearBtn[lang] || "Neteja"}
            </button>
          </div>
        ` : ''}

        ${feedbackHtml}

        ${sg.answered ? `
          <div style="margin-top: 1rem;">
            <button class="btn-primary ${isArabic ? 'arabic-text' : ''}" onclick="App.nextSentenceRound()">
              ${ACOLLIDA_DATA.ui.sentenceNextBtn[lang] || "Següent frase ➡️"}
            </button>
          </div>
        ` : ''}
      </div>
    `;
  },

  pickSentenceToken(poolPos) {
    const sg = this.state.sentenceGame;
    if (!sg || sg.answered) return;
    const tok = sg.pool[poolPos];
    if (!tok || tok.used) return;

    tok.used = true;
    sg.selectedIndices.push(poolPos);
    sg.feedback = null;

    if (sg.selectedIndices.length === sg.targetTokens.length) {
      const built = sg.selectedIndices.map(idx => sg.pool[idx].text).join(" ");
      const target = sg.targetTokens.join(" ");
      const isCorrect = built === target;

      this.state.quizAnswers.push({
        wordId: sg.word.id,
        selectedId: isCorrect ? sg.word.id : "sentence_error",
        isCorrect: isCorrect,
        timestamp: new Date().toISOString()
      });
      this.saveToStorage();

      if (isCorrect) {
        sg.answered = true;
        sg.feedback = "success";
        sg.score += 1;
        this.state.discoveredWords.add(sg.word.id);
        this.saveToStorage();
        AudioManager.playSuccessSound();
        this.launchConfetti();
      } else {
        sg.feedback = "retry";
        AudioManager.playRetrySound();
      }
    }

    this.renderCategoryContent();
  },

  removeSentenceToken(stepIdx) {
    const sg = this.state.sentenceGame;
    if (!sg || sg.answered) return;
    const poolPos = sg.selectedIndices[stepIdx];
    if (poolPos === undefined) return;
    sg.pool[poolPos].used = false;
    sg.selectedIndices.splice(stepIdx, 1);
    sg.feedback = null;
    this.renderCategoryContent();
  },

  clearSentenceTokens() {
    const sg = this.state.sentenceGame;
    if (!sg || sg.answered) return;
    sg.pool.forEach(t => { t.used = false; });
    sg.selectedIndices = [];
    sg.feedback = null;
    this.renderCategoryContent();
  },

  nextSentenceRound() {
    this.initSentenceGame();
    this.renderCategoryContent();
  },

  // --- EFECTE CELEBRATIU VISUAL AMB CANVAS (CONFETI DUA) ---
  launchConfetti() {
    let canvas = document.getElementById("confetti-canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "confetti-canvas";
      canvas.style.position = "fixed";
      canvas.style.top = "0";
      canvas.style.left = "0";
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.style.pointerEvents = "none";
      canvas.style.zIndex = "99999";
      document.body.appendChild(canvas);
    }

    const ctx = canvas.getContext("2d");
    const width = (canvas.width = window.innerWidth);
    const height = (canvas.height = window.innerHeight);

    const colors = ["#2563eb", "#38bdf8", "#f59e0b", "#fbbf24", "#10b981", "#ec4899", "#8b5cf6"];
    const particles = [];
    const count = 75;

    for (let i = 0; i < count; i++) {
      particles.push({
        x: width / 2 + (Math.random() - 0.5) * 200,
        y: height / 2 + (Math.random() - 0.5) * 80,
        vx: (Math.random() - 0.5) * 14,
        vy: (Math.random() - 1.2) * 12,
        size: Math.random() * 8 + 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 10,
        opacity: 1
      });
    }

    let start = null;
    const duration = 2200;

    function render(time) {
      if (!start) start = time;
      const progress = time - start;

      ctx.clearRect(0, 0, width, height);

      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.35;
        p.vx *= 0.98;
        p.rotation += p.rotationSpeed;
        p.opacity = Math.max(0, 1 - progress / duration);

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.opacity;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      });

      if (progress < duration) {
        requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    }

    requestAnimationFrame(render);
  },

  // --- GENERADOR DE FLASHCARDS D'AULA IMPRIMIBLES (RETOLACIÓ FÍSICA) ---
  showFlashcardsModal() {
    const cat = this.getAllCategories().find(c => c.id === this.state.currentCategory);
    if (!cat) return;

    const words = this.getCategoryWords(cat.id);
    const lang = this.state.bridgeLang;
    const isArabic = lang === "ar" || lang === "ur";

    const cardsHtml = words.map(w => {
      const bridgeWord = w[lang] || w.es;
      const phonetic = (lang === 'ar' && w.ar_fonetica) 
        ? `<div class="flashcard-phonetic">(${w.ar_fonetica})</div>` 
        : ((lang === 'ur' && w.ur_fonetica) ? `<div class="flashcard-phonetic">(${w.ur_fonetica})</div>` : '');

      return `
        <div class="flashcard-item">
          <div class="flashcard-icon">${w.icon}</div>
          <div class="flashcard-word-ca">${w.ca}</div>
          <div class="flashcard-word-bridge ${isArabic ? 'arabic-text' : ''}">${bridgeWord}</div>
          ${phonetic}
          <div class="flashcard-footer-cut">✂️ Retalla per la línia discontínua • Aula d'Acollida</div>
        </div>
      `;
    }).join("");

    const modalHtml = `
      <div class="modal-overlay" id="flashcards-modal" role="dialog" aria-modal="true" aria-labelledby="modal-flashcards-title">
        <div class="modal-content" style="max-width: 900px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem;">
            <div>
              <h3 id="modal-flashcards-title" style="font-size: 1.4rem; color: var(--text-heading); margin-bottom: 0.25rem;">
                🖨️ Targetes de Vocabulari (Flashcards) per a l'Aula
              </h3>
              <p style="color: var(--text-muted); font-size: 0.9rem;">
                Tema: <strong>${cat.icon} ${cat.titol.ca}</strong> • Ideals per retolar l'aula física o fer jocs manipulatius
              </p>
            </div>
            <button class="btn-secondary" onclick="App.closeModal()" aria-label="Tancar finestra">✖️</button>
          </div>

          <div class="flashcards-sheet">
            ${cardsHtml}
          </div>

          <div class="modal-actions" style="margin-top: 1.5rem;">
            <button class="btn-primary" onclick="window.print()" aria-label="Imprimir les targetes en PDF o paper">
              🖨️ Imprimeix les Targetes (PDF)
            </button>
            <button class="btn-secondary" onclick="App.closeModal()" aria-label="Tancar finestra">
              Tancar ✖️
            </button>
          </div>
        </div>
      </div>
    `;

    document.getElementById("modal-container").innerHTML = modalHtml;
  },

  // --- GENERADOR DE FITXES D'ACTIVITATS D'AULA IMPRIMIBLES (WORKSHEETS) ---
  showWorksheetModal(catId) {
    if (!catId) {
      catId = (this.state.currentCategory && this.state.currentCategory !== "__global__")
        ? this.state.currentCategory
        : (this.getAllCategories()[0] ? this.getAllCategories()[0].id : "urgencies");
    }
    this.state.worksheetState.categoryId = catId;
    this.renderWorksheetModal();
  },

  setWorksheetOption(key, val) {
    this.state.worksheetState[key] = val;
    this.renderWorksheetModal();
  },

  regenerateWorksheet() {
    this.state.worksheetState.seed = Math.floor(Math.random() * 10000);
    this.renderWorksheetModal();
  },

  cleanWordForSearch(str) {
    if (!str) return "";
    return str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z]/g, '')
      .toUpperCase();
  },

  generateWordSearchGrid(words, size = 8) {
    const grid = Array.from({ length: size }, () => Array(size).fill(''));
    const placedWords = [];

    const candidates = words
      .map(w => ({ raw: w.ca, icon: w.icon, clean: this.cleanWordForSearch(w.ca), orig: w }))
      .filter(w => w.clean.length >= 3 && w.clean.length <= size)
      .sort((a, b) => b.clean.length - a.clean.length);

    for (const item of candidates) {
      if (placedWords.length >= 5) break;
      const word = item.clean;
      let placed = false;
      let attempts = 0;

      while (!placed && attempts < 100) {
        attempts++;
        const dir = Math.random() < 0.5 ? 'H' : 'V';
        const row = Math.floor(Math.random() * (dir === 'V' ? (size - word.length + 1) : size));
        const col = Math.floor(Math.random() * (dir === 'H' ? (size - word.length + 1) : size));

        let canPlace = true;
        for (let i = 0; i < word.length; i++) {
          const r = dir === 'V' ? row + i : row;
          const c = dir === 'H' ? col + i : col;
          if (grid[r][c] !== '' && grid[r][c] !== word[i]) {
            canPlace = false;
            break;
          }
        }

        if (canPlace) {
          for (let i = 0; i < word.length; i++) {
            const r = dir === 'V' ? row + i : row;
            const c = dir === 'H' ? col + i : col;
            grid[r][c] = word[i];
          }
          placed = true;
          placedWords.push(item);
        }
      }
    }

    const letters = 'ABCDEEFGHIIJLMNNOOPQRSTUUV';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] === '') {
          grid[r][c] = letters[Math.floor(Math.random() * letters.length)];
        }
      }
    }

    return { grid, placedWords };
  },

  renderWorksheetModal() {
    const ws = this.state.worksheetState;
    const allCats = this.getAllCategories();
    const cat = allCats.find(c => c.id === ws.categoryId) || allCats[0];
    if (!cat) return;

    const words = this.getCategoryWords(cat.id);
    const lang = this.state.bridgeLang;
    const isArabic = lang === 'ar' || lang === 'ur';

    // Generació d'opcions de categories per al selector
    const catOptionsHtml = allCats.map(c => `
      <option value="${c.id}" ${c.id === cat.id ? 'selected' : ''}>${c.icon} ${this.escapeHTML(c.titol.ca)}</option>
    `).join("");

    let worksheetBodyHtml = "";

    if (ws.type === 'standard') {
      // --- FITXA ESTÀNDARD: RELACIONA + PAUTA + DIBUIX ---
      // 1. Unir amb fletxes (fins a 5 paraules)
      const matchCount = Math.min(5, words.length);
      const matchWords = words.slice(0, matchCount);

      // Barrejada de la columna dreta
      const rightColWords = [...matchWords];
      for (let i = rightColWords.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [rightColWords[i], rightColWords[j]] = [rightColWords[j], rightColWords[i]];
      }
      // Assegurar diferent ordre si hi ha més de 2 paraules
      if (matchWords.length > 2 && rightColWords.every((w, idx) => w.id === matchWords[idx].id)) {
        [rightColWords[0], rightColWords[1]] = [rightColWords[1], rightColWords[0]];
      }

      // 2. Pauta cal·ligràfica (3 paraules)
      const calligraphyWords = words.slice(0, Math.min(3, words.length));
      const calligraphyRows = calligraphyWords.map(w => {
        const wordText = ws.letterCase === 'uppercase' ? w.ca.toUpperCase() : w.ca;
        return `
          <div class="ws-calligraphy-row">
            <div class="ws-calligraphy-model">
              <span class="icon">${w.icon}</span>
              <span>${this.escapeHTML(wordText)}</span>
            </div>
            <div class="ws-pauta-box">
              <div class="ws-pauta-line-mid"></div>
              <div class="ws-pauta-line-base"></div>
            </div>
            <div class="ws-pauta-box">
              <div class="ws-pauta-line-mid"></div>
              <div class="ws-pauta-line-base"></div>
            </div>
          </div>
        `;
      }).join("");

      worksheetBodyHtml = `
        <!-- ACTIVITAT 1: RELACIONAR -->
        <div class="ws-activity-block">
          <div class="ws-activity-title">
            <span>1.</span> Uneix cada imatge amb la seva paraula: ✏️
          </div>
          <div class="ws-matching-grid">
            <div class="ws-matching-col">
              ${matchWords.map(w => `
                <div class="ws-match-item-left">
                  <span class="ws-match-icon">${w.icon}</span>
                  <span class="ws-match-connector"></span>
                </div>
              `).join("")}
            </div>
            <div class="ws-matching-col">
              ${rightColWords.map(w => {
                const wText = ws.letterCase === 'uppercase' ? w.ca.toUpperCase() : w.ca;
                const bridge = ws.showBridge ? `<span class="ws-match-word-bridge ${isArabic ? 'arabic-text' : ''}">(${this.escapeHTML(w[lang] || w.es)})</span>` : '';
                return `
                  <div class="ws-match-item-right">
                    <span class="ws-match-connector"></span>
                    <div>
                      <span class="ws-match-word-ca">${this.escapeHTML(wText)}</span>
                      ${bridge}
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        </div>

        <!-- ACTIVITAT 2: CAL·LIGRAFIA I TRAÇ -->
        <div class="ws-activity-block">
          <div class="ws-activity-title">
            <span>2.</span> Copia i practica l'escriptura dels mots a la pauta: ✍️
          </div>
          <div class="ws-calligraphy-list">
            ${calligraphyRows}
          </div>
        </div>

        <!-- ACTIVITAT 3: DIBUIX I FRASE -->
        <div class="ws-activity-block" style="margin-bottom: 0.6rem;">
          <div class="ws-activity-title">
            <span>3.</span> Dibuixa el teu concepte preferit i completa: 🎨
          </div>
          <div class="ws-draw-container">
            <div class="ws-draw-box">
              Dibuixa aquí i pinta 🖍️
            </div>
            <div class="ws-sentence-box">
              <div>Això és un / una:</div>
              <div class="ws-sentence-pauta"></div>
            </div>
          </div>
        </div>
      `;
    } else {
      // --- FITXA DE SOPA DE LLETRES (WORDSEARCH) ---
      const { grid, placedWords } = this.generateWordSearchGrid(words, 8);

      const gridRowsHtml = grid.map(row => `
        <tr>
          ${row.map(cell => `<td class="ws-grid-cell">${cell}</td>`).join("")}
        </tr>
      `).join("");

      const wordsListHtml = placedWords.map(item => {
        const bridge = ws.showBridge ? `<span style="font-size: 0.85rem; color: #64748b; font-style: italic;">(${this.escapeHTML(item.orig[lang] || item.orig.es)})</span>` : '';
        return `
          <div class="ws-find-item">
            <span class="ws-checkbox"></span>
            <span>${item.icon}</span>
            <span style="letter-spacing: 0.05em;">${item.clean}</span>
            ${bridge}
          </div>
        `;
      }).join("");

      worksheetBodyHtml = `
        <div class="ws-activity-block" style="margin-bottom: 0.8rem;">
          <div class="ws-activity-title">
            <span>🔍</span> Troba les ${placedWords.length} paraules amagades en línia recta (➡️ horitzontal o ⬇️ vertical):
          </div>
          <div class="ws-wordsearch-layout">
            <table class="ws-grid-table" aria-label="Sopa de lletres">
              ${gridRowsHtml}
            </table>
            <div class="ws-words-to-find">
              <h4 style="font-size: 0.95rem; font-weight: 800; color: #0f172a; margin-bottom: 0.4rem; text-transform: uppercase;">
                📋 Llista de paraules a cercar:
              </h4>
              ${wordsListHtml}
            </div>
          </div>
        </div>

        <!-- ACTIVITAT COMPLEMENTÀRIA: COPIAR EL MOT TROBAT -->
        <div class="ws-activity-block" style="margin-bottom: 0.6rem;">
          <div class="ws-activity-title">
            <span>✍️</span> Tria una paraula que hagis trobat i copia-la a la pauta:
          </div>
          <div class="ws-pauta-box" style="height: 42px; width: 100%;">
            <div class="ws-pauta-line-mid"></div>
            <div class="ws-pauta-line-base"></div>
          </div>
        </div>
      `;
    }

    const modalHtml = `
      <div class="modal-overlay" id="worksheet-modal" role="dialog" aria-modal="true" aria-labelledby="modal-ws-title">
        <div class="modal-content modal-dialog-flex" style="max-width: 920px;">
          
          <!-- BARRA D'EINES I PERSONALITZACIÓ DOCENT DUA -->
          <div class="worksheet-toolbar" style="flex-shrink: 0; margin-bottom: 0.75rem;">
            <div class="worksheet-toolbar-group">
              <label for="ws-cat-select" style="font-size: 0.85rem; font-weight: 700;">Tema:</label>
              <select id="ws-cat-select" onchange="App.setWorksheetOption('categoryId', this.value)" aria-label="Seleccionar categoria de fitxa">
                ${catOptionsHtml}
              </select>

              <button 
                class="worksheet-btn-toggle ${ws.type === 'standard' ? 'active' : ''}" 
                onclick="App.setWorksheetOption('type', 'standard')" 
                title="Fitxa d'aprenentatge amb unió de fletxes, pauta de traç i dibuix">
                ✍️ Fitxa d'Escriptura
              </button>
              <button 
                class="worksheet-btn-toggle ${ws.type === 'wordsearch' ? 'active' : ''}" 
                onclick="App.setWorksheetOption('type', 'wordsearch')" 
                title="Sopa de lletres visual amb les paraules del tema">
                🔍 Sopa de Lletres
              </button>
            </div>

            <div class="worksheet-toolbar-group">
              ${ws.type === 'standard' ? `
                <button 
                  class="worksheet-btn-toggle ${ws.letterCase === 'lowercase' ? 'active' : ''}" 
                  onclick="App.setWorksheetOption('letterCase', 'lowercase')" 
                  title="Lletra d'impremta minúscula">
                  🔤 Minúscula
                </button>
                <button 
                  class="worksheet-btn-toggle ${ws.letterCase === 'uppercase' ? 'active' : ''}" 
                  onclick="App.setWorksheetOption('letterCase', 'uppercase')" 
                  title="Lletra majúscula (Pal) per a iniciació">
                  🔠 Majúscula
                </button>
              ` : ''}

              <label class="worksheet-checkbox-label" title="Mostrar la traducció en la llengua d'origen de l'alumne com a bastiment d'aprenentatge">
                <input 
                  type="checkbox" 
                  ${ws.showBridge ? 'checked' : ''} 
                  onchange="App.setWorksheetOption('showBridge', this.checked)">
                <span>Llengua pont</span>
              </label>

              <button class="btn-secondary" onclick="App.regenerateWorksheet()" title="Generar noves combinacions de posició" style="padding: 0.4rem 0.6rem;">
                🔄
              </button>
              <button class="btn-primary" onclick="window.print()" title="Imprimir la fitxa en paper o desar com a PDF" style="padding: 0.45rem 1rem;">
                🖨️ Imprimeix (PDF)
              </button>
              <button class="btn-secondary" onclick="App.closeModal()" title="Tancar finestra" style="padding: 0.4rem 0.6rem;">
                ✖️
              </button>
            </div>
          </div>

          <div class="worksheet-scroll-area">
          <!-- FULL DE TREBALL SIMULAT A4 (IMPRIMIBLE) -->
          <div class="worksheet-paper">
            
            <!-- CAPÇALERA DE FITXA -->
            <div class="ws-header">
              <div class="ws-top-banner">
                <span>Aula d'Acollida • Suport Lingüístic i Social</span>
                <span>Generalitat de Catalunya</span>
              </div>
              <div class="ws-student-meta">
                <div>Nom i cognoms: <span class="ws-field-line" style="min-width: 220px;"></span></div>
                <div style="text-align: right;">Data: <span class="ws-field-line" style="min-width: 100px;"></span></div>
              </div>
              <div class="ws-topic-badge">
                <span>Tema:</span>
                <span>${cat.icon} ${this.escapeHTML(cat.titol.ca)}</span>
                ${ws.showBridge ? `<span style="font-weight: 500; font-size: 0.85rem; color: #475569;" class="${isArabic ? 'arabic-text' : ''}">(${this.escapeHTML(cat.titol[lang] || '')})</span>` : ''}
              </div>
            </div>

            <!-- COS D'ACTIVITATS -->
            ${worksheetBodyHtml}

            <!-- PEU DE FITXA I AUTOAVALUACIÓ FORMATIVA -->
            <div class="ws-footer-bar">
              <div class="ws-self-eval">
                <span>Autoavaluació:</span>
                <div class="ws-eval-option"><span class="ws-checkbox"></span> 😊 Molt bé</div>
                <div class="ws-eval-option"><span class="ws-checkbox"></span> 😐 Bé</div>
                <div class="ws-eval-option"><span class="ws-checkbox"></span> 🤔 M'ha costat</div>
              </div>
              <span>Aula d'Acollida Digital • David Cordones (2026)</span>
            </div>

          </div>

          </div>

        </div>
      </div>
    `;

    document.getElementById("modal-container").innerHTML = modalHtml;
  },

  // --- FINALITZACIÓ DE SESSIÓ, INFORME CSV I PASSAPORT IMPRIMIBLE ---
  showFinishModal() {
    const totalDiscovered = this.state.discoveredWords.size;
    const totalQuiz = this.state.quizAnswers.length;
    const correctQuiz = this.state.quizAnswers.filter(q => q.isCorrect).length;
    const accuracy = totalQuiz > 0 ? Math.round((correctQuiz / totalQuiz) * 100) : 0;

    const wordsMastered = Array.from(this.state.discoveredWords).map(id => {
      const item = this.getWord(id);
      return item ? `<span class="word-badge">${item.icon} ${item.ca}</span>` : '';
    }).join("");

    const nowFormatted = new Date().toLocaleDateString('ca-ES', {
      day: '2-digit', month: '2-digit', year: 'numeric'
    });

    const modalHtml = `
      <div class="modal-overlay" id="finish-modal" role="dialog" aria-modal="true" aria-labelledby="modal-student-title">
        <div class="modal-content">
          <div class="passport-certificate">
            <div class="passport-header">
              <h3 id="modal-student-title">🎓 Passaport d'Aprenentatge - Aula d'Acollida</h3>
              <p style="color: var(--text-muted); font-size: 0.9rem;">Generalitat de Catalunya • Servei Educatiu</p>
            </div>

            <div class="passport-student-name">
              ${this.escapeHTML(this.state.studentName || 'Alumne')}
            </div>
            <p style="color: var(--text-main); font-weight: 500;">
              Ha completat satisfactòriament la seva sessió de suport lingüístic el dia <strong>${nowFormatted}</strong>.
            </p>

            <div class="passport-metrics">
              <div class="metric-item">
                <div class="num">${totalDiscovered}</div>
                <div class="lbl">Paraules treballades</div>
              </div>
              <div class="metric-item">
                <div class="num">${accuracy}%</div>
                <div class="lbl">Precisió en reptes</div>
              </div>
              <div class="metric-item">
                <div class="num">${correctQuiz} / ${totalQuiz}</div>
                <div class="lbl">Encerts als jocs</div>
              </div>
            </div>

            <h4 style="font-size: 1rem; color: var(--text-heading); margin-bottom: 0.5rem;">Vocabulari adquirit en aquesta sessió:</h4>
            <div class="passport-words-list">
              ${wordsMastered || '<span style="color: var(--text-muted);">Cap paraula registrada encara.</span>'}
            </div>

            <div style="margin-top: 2rem; border-top: 1px dashed var(--border-color); padding-top: 1rem; display: flex; justify-content: space-between; font-size: 0.85rem; color: var(--text-muted);">
              <span>Segell de l'Aula d'Acollida: ⭐⭐⭐</span>
              <span>Signatura del/de la docent: _______________</span>
            </div>
          </div>

          <div class="modal-actions">
            <button class="btn-primary" onclick="window.print()" aria-label="Imprimir el passaport en PDF o paper">
              🖨️ Imprimeix el Passaport (PDF)
            </button>
            <button class="btn-secondary" onclick="App.showStudentReportModal()" aria-label="Veure l'informe bilingüe de seguiment">
              💌 Informe Bilingüe Família
            </button>
            <button class="btn-secondary" onclick="App.exportCSV()" aria-label="Descarregar les dades en full de càlcul">
              📥 Descarrega Full de Càlcul (.CSV)
            </button>
            <button class="btn-secondary" onclick="App.closeModal()" aria-label="Tancar la finestra">
              Tancar ✖️
            </button>
          </div>
        </div>
      </div>
    `;

    const modalContainer = document.getElementById("modal-container");
    modalContainer.innerHTML = modalHtml;
  },

  closeModal() {
    document.getElementById("modal-container").innerHTML = "";
  },

  // --- QUADERN DE SEGUIMENT MULTIALUMNE (PROPOSTA 3) ---
  loadStudents() {
    try {
      const raw = localStorage.getItem("acollida_students");
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) {
      console.warn("Error carregant alumnes de localStorage:", e);
      return [];
    }
  },

  saveStudents(students) {
    try {
      localStorage.setItem("acollida_students", JSON.stringify(students));
    } catch (e) {
      console.warn("Error desant alumnes a localStorage:", e);
    }
  },

  getStudent(studentId) {
    const list = this.loadStudents();
    return list.find(s => s.id === studentId);
  },

  syncActiveStudentProfile() {
    if (!this.state.studentName || !this.state.studentName.trim()) return;
    const nameTrimmed = this.state.studentName.trim();
    let students = this.loadStudents();
    let student = null;

    if (this.state.currentStudentId) {
      student = students.find(s => s.id === this.state.currentStudentId);
    }
    if (!student) {
      student = students.find(s => s.name.toLowerCase() === nameTrimmed.toLowerCase());
      if (student) {
        this.state.currentStudentId = student.id;
      }
    }

    const currentWords = Array.from(this.state.discoveredWords);
    const nowIso = new Date().toISOString();

    if (student) {
      student.name = nameTrimmed;
      student.bridgeLang = this.state.bridgeLang || student.bridgeLang || "es";
      student.lastActive = nowIso;
      // Combinar paraules sense duplicats
      const mergedWords = Array.from(new Set([...(student.discoveredWords || []), ...currentWords]));
      student.discoveredWords = mergedWords;
      if (Array.isArray(this.state.quizAnswers) && this.state.quizAnswers.length > 0) {
        student.quizAnswers = this.state.quizAnswers;
      }
    } else {
      const newStudent = {
        id: "std_" + Date.now() + "_" + Math.random().toString(36).substr(2, 4),
        name: nameTrimmed,
        bridgeLang: this.state.bridgeLang || "es",
        avatar: "👤",
        createdAt: nowIso,
        lastActive: nowIso,
        discoveredWords: currentWords,
        quizAnswers: this.state.quizAnswers || [],
        notes: ""
      };
      this.state.currentStudentId = newStudent.id;
      students.push(newStudent);
    }

    this.saveStudents(students);
  },

  activateStudent(studentId) {
    const student = this.getStudent(studentId);
    if (!student) return;

    this.state.currentStudentId = student.id;
    this.state.studentName = student.name;
    this.state.bridgeLang = student.bridgeLang || "es";
    this.state.startTime = new Date();
    this.state.discoveredWords = new Set(student.discoveredWords || []);
    this.state.quizAnswers = student.quizAnswers || [];
    this.state.currentCategory = null;
    this.state.currentMode = "discover";
    this.state.practiceType = "listen";

    this.saveToStorage();
    this.closeModal();
    this.updateHeaderBadge();
    this.renderCategoriesView();

    AudioManager.speak(`Hola ${student.name}! Benvingut de nou.`);
  },

  deleteStudent(studentId) {
    const student = this.getStudent(studentId);
    if (!student) return;
    if (!confirm(`Segur que vols eliminar l'alumne/a "${student.name}" i tot el seu historial de progrés?`)) {
      return;
    }

    let students = this.loadStudents();
    students = students.filter(s => s.id !== studentId);
    this.saveStudents(students);

    if (this.state.currentStudentId === studentId) {
      this.clearSession();
    } else {
      this.showStudentsModal();
    }
  },

  saveStudentNotes(studentId, notes) {
    const students = this.loadStudents();
    const student = students.find(s => s.id === studentId);
    if (student) {
      student.notes = notes;
      this.saveStudents(students);
    }
  },

  showStudentsModal() {
    const students = this.loadStudents();
    const totalVocab = this.getAllVocabulary().length || 40;
    const flags = { es: "🇪🇸", fr: "🇫🇷", en: "🇬🇧", ar: "🇲🇦", uk: "🇺🇦", zh: "🇨🇳", ro: "🇷🇴", ur: "🇵🇰" };

    const studentsHtml = students.length ? students.map(s => {
      const wordsCount = (s.discoveredWords || []).length;
      const pct = Math.min(100, Math.round((wordsCount / totalVocab) * 100));
      const flag = flags[s.bridgeLang] || "🌍";
      const isActive = this.state.currentStudentId === s.id;
      
      const correctQuiz = (s.quizAnswers || []).filter(q => q.isCorrect).length;
      const totalQuiz = (s.quizAnswers || []).length;
      const accuracy = totalQuiz > 0 ? Math.round((correctQuiz / totalQuiz) * 100) : 0;
      const lastDate = s.lastActive ? new Date(s.lastActive).toLocaleDateString('ca-ES') : "Recent";

      return `
        <div class="student-profile-card ${isActive ? 'active-student' : ''}">
          <div class="student-card-header">
            <div class="student-card-avatar">${s.avatar || '👤'}</div>
            <div class="student-card-meta">
              <h4>${this.escapeHTML(s.name)} ${flag} ${isActive ? '<span style="font-size:0.75rem; background:#10b981; color:#fff; padding:0.15rem 0.45rem; border-radius:10px; margin-left:0.25rem;">ACTIU</span>' : ''}</h4>
              <span>Llengua pont: <strong>${(s.bridgeLang || 'es').toUpperCase()}</strong> • Darrera sessió: ${lastDate}</span>
            </div>
          </div>

          <div style="margin-top: 0.5rem;">
            <div style="display:flex; justify-content:space-between; font-size: 0.85rem; font-weight:700;">
              <span>Vocabulari assolit:</span>
              <span>${wordsCount} / ${totalVocab} (${pct}%)</span>
            </div>
            <div class="progress-bar-wrap">
              <div class="progress-bar-fill" style="width: ${pct}%;"></div>
            </div>
          </div>

          <div class="student-card-stats">
            <span>🎯 Precisió en reptes: <strong>${totalQuiz > 0 ? accuracy + '%' : 'Sense dades'}</strong></span>
            <span>⭐ Descobertes: <strong>${wordsCount}</strong></span>
          </div>

          <div class="student-card-actions">
            ${!isActive ? `
              <button class="btn-primary" style="padding: 0.45rem 0.85rem; font-size: 0.88rem;" onclick="App.activateStudent('${s.id}')">
                🚀 Activar
              </button>
            ` : `
              <button class="btn-secondary" style="padding: 0.45rem 0.85rem; font-size: 0.88rem; background: #e0f2fe; color: #0369a1; border-color: #7dd3fc;" disabled>
                ✓ En curs
              </button>
            `}
            <button class="btn-secondary" style="padding: 0.45rem 0.85rem; font-size: 0.88rem;" onclick="App.showStudentReportModal('${s.id}')" title="Generar informe de progrés per a la família i la CAD">
              📄 Informe
            </button>
            <button class="btn-secondary" style="padding: 0.45rem 0.65rem; font-size: 0.88rem; color: #ef4444;" onclick="App.deleteStudent('${s.id}')" title="Eliminar perfil d'alumne">
              🗑️
            </button>
          </div>
        </div>
      `;
    }).join("") : `
      <div style="text-align: center; padding: 2.5rem 1rem; color: var(--text-muted); grid-column: 1 / -1;">
        <div style="font-size: 3rem; margin-bottom: 0.5rem;">👥</div>
        <h4 style="color: var(--text-heading); font-size: 1.2rem; margin-bottom: 0.4rem;">Cap alumne/a registrat encara</h4>
        <p>Quan els alumnes inicien la sessió o prems "➕ Nou Alumne", es crearan els seus perfils acumulatius aquí.</p>
      </div>
    `;

    const modalHtml = `
      <div class="modal-overlay" id="students-modal" role="dialog" aria-modal="true" aria-labelledby="modal-students-title">
        <div class="modal-content modal-dialog-flex" style="max-width: 920px;">
          <div class="modal-header-pinned">
            <div>
              <h3 id="modal-students-title">
                👥 Quadern de Seguiment d'Alumnes
              </h3>
              <p style="color: var(--text-muted); font-size: 0.88rem; margin: 0;">
                Gestió de perfils multialumne, historial de progrés acumulatiu i informes formatius per a famílies i la CAD.
              </p>
            </div>
            <button class="btn-secondary" onclick="App.closeModal()" aria-label="Tancar finestra">✖️</button>
          </div>

          <div class="students-toolbar" style="flex-shrink: 0; margin-bottom: 0.75rem;">
            <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
              <button class="btn-primary" style="padding: 0.5rem 1rem; font-size: 0.9rem;" onclick="App.toggleNewStudentForm()">
                ➕ Nou Alumne
              </button>
              <button class="btn-secondary" style="padding: 0.5rem 0.9rem; font-size: 0.9rem;" onclick="App.showGuideModal('centre')" title="Protocol d'Acollida del Centre">
                📖 Protocol CAD
              </button>
              <button class="btn-secondary" style="padding: 0.5rem 0.9rem; font-size: 0.9rem;" onclick="App.exportStudentsJSON()" title="Descarregar còpia de seguretat de tots els alumnes">
                💾 Exportar Dades (.JSON)
              </button>
            </div>
            <div style="font-size: 0.88rem; color: var(--text-muted); font-weight: 700;">
              Total registrats: ${students.length} alumnes
            </div>
          </div>

          <div style="flex: 1 1 auto; min-height: 0; overflow-y: auto; padding-right: 0.25rem;">
            <!-- Formulari per afegir nou alumne -->
            <div id="new-student-form-wrap" style="display: none; background: var(--card-subtle-bg); border: 1.5px solid var(--border-color); border-radius: var(--radius-md); padding: 1.25rem; margin-bottom: 1.25rem;">
              <h4 style="font-size: 1.05rem; color: var(--text-heading); margin-bottom: 0.85rem;">➕ Registrar un nou alumne/a</h4>
              <form onsubmit="App.handleCreateStudent(event)" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)) auto; gap: 0.75rem; align-items: flex-end;">
                <div>
                  <label style="display:block; font-size: 0.85rem; font-weight:700; margin-bottom: 0.35rem;">Nom de l'alumne/a *</label>
                  <input type="text" id="new-std-name" class="form-input" placeholder="Ex: Fatima, Omar, Chen..." required autocomplete="off" style="padding: 0.55rem 0.75rem;">
                </div>
                <div>
                  <label style="display:block; font-size: 0.85rem; font-weight:700; margin-bottom: 0.35rem;">Llengua pont inicial *</label>
                  <select id="new-std-lang" class="form-input" style="padding: 0.55rem 0.75rem;">
                    <option value="es">🇪🇸 Castellano</option>
                    <option value="fr">🇫🇷 Français</option>
                    <option value="en">🇬🇧 English</option>
                    <option value="ar">🇲🇦 العربية (Àrab)</option>
                    <option value="uk">🇺🇦 Українська (Ucraïnès)</option>
                    <option value="zh">🇨🇳 中文 (Xinès)</option>
                    <option value="ro">🇷🇴 Română (Romanès)</option>
                    <option value="ur">🇵🇰 اردو (Urdú / Panjabi)</option>
                  </select>
                </div>
                <div style="display:flex; gap:0.4rem;">
                  <button type="submit" class="btn-primary" style="padding: 0.58rem 1rem;">Desar Alumne</button>
                  <button type="button" class="btn-secondary" style="padding: 0.58rem 0.8rem;" onclick="App.toggleNewStudentForm()">Cancel·lar</button>
                </div>
              </form>
            </div>

            <div class="students-grid">
              ${studentsHtml}
            </div>
          </div>

          <div class="modal-actions modal-footer-pinned">
            <button class="btn-secondary" onclick="App.closeModal()">Tancar ✖️</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById("modal-container").innerHTML = modalHtml;
  },

  toggleNewStudentForm() {
    const wrap = document.getElementById("new-student-form-wrap");
    if (wrap) {
      wrap.style.display = wrap.style.display === "none" ? "block" : "none";
      if (wrap.style.display === "block") {
        document.getElementById("new-std-name").focus();
      }
    }
  },

  handleCreateStudent(e) {
    e.preventDefault();
    const nameInput = document.getElementById("new-std-name");
    const langInput = document.getElementById("new-std-lang");
    const name = nameInput ? nameInput.value.trim() : "";
    const bridgeLang = langInput ? langInput.value : "es";

    if (!name) return;

    const students = this.loadStudents();
    const nowIso = new Date().toISOString();
    const newStudent = {
      id: "std_" + Date.now() + "_" + Math.random().toString(36).substr(2, 4),
      name: name,
      bridgeLang: bridgeLang,
      avatar: "👤",
      createdAt: nowIso,
      lastActive: nowIso,
      discoveredWords: [],
      quizAnswers: [],
      notes: ""
    };

    students.push(newStudent);
    this.saveStudents(students);
    this.showStudentsModal();
  },

  exportStudentsJSON() {
    const students = this.loadStudents();
    if (!students.length) {
      alert("No hi ha alumnes registrats per exportar.");
      return;
    }
    const jsonStr = JSON.stringify(students, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `quadern_alumnes_acollida_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  },

  // --- INFORME FORMATIU BILINGÜE PER A FAMÍLIES I CAD ---
  showStudentReportModal(studentId) {
    let student = null;
    if (studentId) {
      student = this.getStudent(studentId);
    }
    if (!student && this.state.studentName) {
      const students = this.loadStudents();
      student = students.find(s => s.id === this.state.currentStudentId || s.name.toLowerCase() === this.state.studentName.toLowerCase());
    }
    if (!student) {
      student = {
        id: "temp",
        name: this.state.studentName || "Alumne/a",
        bridgeLang: this.state.bridgeLang || "es",
        createdAt: new Date().toISOString(),
        lastActive: new Date().toISOString(),
        discoveredWords: Array.from(this.state.discoveredWords),
        quizAnswers: this.state.quizAnswers || [],
        notes: ""
      };
    }

    const lang = student.bridgeLang || "es";
    const flags = { es: "🇪🇸", fr: "🇫🇷", en: "🇬🇧", ar: "🇲🇦", uk: "🇺🇦", zh: "🇨🇳", ro: "🇷🇴", ur: "🇵🇰" };
    const langNames = {
      es: "Castellà",
      fr: "Francès",
      en: "Anglès",
      ar: "Àrab",
      uk: "Ucraïnès",
      zh: "Xinès",
      ro: "Romanès",
      ur: "Urdú / Panjabi"
    };

    const allVocab = this.getAllVocabulary();
    const totalVocabCount = allVocab.length;
    const discoveredWordsList = (student.discoveredWords || []).map(id => this.getWord(id)).filter(Boolean);
    const discoveredCount = discoveredWordsList.length;
    const progressPct = totalVocabCount > 0 ? Math.min(100, Math.round((discoveredCount / totalVocabCount) * 100)) : 0;

    const quizAnswers = student.quizAnswers || [];
    const correctQuiz = quizAnswers.filter(q => q.isCorrect).length;
    const totalQuiz = quizAnswers.length;
    const accuracy = totalQuiz > 0 ? Math.round((correctQuiz / totalQuiz) * 100) : 0;

    const dateFormatted = student.lastActive ? new Date(student.lastActive).toLocaleDateString('ca-ES', {
      year: 'numeric', month: 'long', day: 'numeric'
    }) : new Date().toLocaleDateString('ca-ES');

    // Missatge familiar bilingüe
    const familyMessages = {
      ca: `${this.escapeHTML(student.name)} està fent grans progressos en l'adquisició del català a través de l'Aula d'Acollida Digital. Us animem a continuar recolzant el seu aprenentatge compartint moments de conversa a casa i valorant la seva curiositat per la nova llengua de l'escola.`,
      es: `${this.escapeHTML(student.name)} está progresando muy positivamente en la adquisición del catalán mediante el Aula de Acogida Digital. Les animamos a seguir apoyando su aprendizaje compartiendo momentos de conversación en casa y valorando su curiosidad por la nueva lengua escolar.`,
      fr: `${this.escapeHTML(student.name)} fait d'excellents progrès dans l'apprentissage du catalan grâce à la Salle d'Accueil Numérique. Nous vous encourageons à soutenir son apprentissage par des moments d'échange et de discussion à la maison.`,
      en: `${this.escapeHTML(student.name)} is making great progress in learning Catalan through the Digital Welcome Classroom. We encourage you to support their learning journey by sharing conversations at home and valuing their curiosity.`,
      ar: `يحرز ${this.escapeHTML(student.name)} تقدماً ممتازاً في تعلم اللغة الكتالونية من خلال فصل الاستقبال الرقمي. نشجعكم على مواصلة دعمه من خلال التحدث والمشاركة في المنزل والثناء على مجهوده.`,
      uk: `${this.escapeHTML(student.name)} робить чудові успіхи у засвоєнні каталонської мови через Цифровий Клас Прийому. Заохочуємо підтримувати дитину вдома спільними розмовами та схвалювати її старанність.`,
      zh: `${this.escapeHTML(student.name)} 通过数字化迎新课堂在加泰罗尼亚语学习方面取得了显著进步。我们鼓励家长在家中多陪伴交流，共同促进语言学习与融入。`,
      ro: `${this.escapeHTML(student.name)} face progrese remarcabile în învățarea limbii catalane prin Clasa Digitală de Primire. Vă încurajăm să continuați să-i susțineți învățarea prin momente de conversație acasă și apreciindu-i curiozitatea pentru noua limbă școlară.`,
      ur: `${this.escapeHTML(student.name)} ڈیجیٹل ویلکم کلاس کے ذریعے کاتالان زبان سیکھنے میں شاندار پیش رفت کر رہا/رہی ہے۔ ہم آپ کی حوصلہ افزائی کرتے ہیں کہ گھر میں بات چیت کے ذریعے ان کی تعلیم میں تعاون جاری رکھیں اور ان کی لگن کو سراہیں۔`
    };

    const isArabic = lang === "ar" || lang === "ur";
    const familyMsgBridge = familyMessages[lang] || familyMessages.es;

    // Repartiment per categories
    const categoryStats = this.getAllCategories().map(cat => {
      const catWords = allVocab.filter(w => w.categoria === cat.id);
      const learned = catWords.filter(w => (student.discoveredWords || []).includes(w.id)).length;
      return { cat, learned, total: catWords.length };
    }).filter(c => c.learned > 0);

    const categoriesBreakdownHtml = categoryStats.length ? categoryStats.map(c => `
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 0.5rem 0.75rem; font-size: 0.85rem; display: flex; justify-content: space-between; align-items: center;">
        <span>${c.cat.icon} <strong>${c.cat.titol.ca}</strong></span>
        <span style="font-weight: 700; color: #0284c7;">${c.learned} / ${c.total}</span>
      </div>
    `).join("") : `<p style="color: #64748b; font-size: 0.85rem; grid-column: 1 / -1;">Encara no s'ha explorat cap categoria en detall.</p>`;

    const wordsBadgesHtml = discoveredWordsList.slice(0, 32).map(w => {
      const bridgeWord = w[lang] || w.es || "";
      return `<span style="background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; border-radius: 4px; padding: 0.2rem 0.5rem; font-size: 0.8rem; font-weight: 600;">${this.escapeHTML(w.ca)} <em style="font-weight: 400; opacity: 0.8;">(${this.escapeHTML(bridgeWord)})</em></span>`;
    }).join(" ");

    const modalHtml = `
      <div class="modal-overlay" id="student-report-modal" role="dialog" aria-modal="true" aria-labelledby="report-doc-title">
        <div class="modal-content modal-dialog-flex" style="max-width: 860px;">
          <div class="modal-header-pinned">
            <div>
              <h3 style="font-size: 1.25rem; color: var(--text-heading); margin-bottom: 0.2rem;">
                💌 Informe de Seguiment de l'Alumne/a
              </h3>
              <p style="color: var(--text-muted); font-size: 0.88rem; margin: 0;">
                Document oficial per a la família i la Comissió d'Atenció a la Diversitat (CAD).
              </p>
            </div>
            <button class="btn-secondary" onclick="App.closeModal()" aria-label="Tancar finestra">✖️</button>
          </div>

          <div style="flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 0.5rem 0.25rem;">
            <div class="student-report-paper">
              <div class="report-header">
                <div style="font-size: 0.85rem; font-weight: 700; color: #64748b; letter-spacing: 0.05em; margin-bottom: 0.25rem;">
                  GENERALITAT DE CATALUNYA • SERVEI EDUCATIU
                </div>
                <h2 id="report-doc-title">INFORME DE SEGUIMENT DE L'AULA D'ACOLLIDA</h2>
                <div style="font-size: 0.95rem; color: #475569;">
                  Suport Lingüístic i Social (SLS) • Document per a la Família i la CAD
                </div>
              </div>

              <div class="report-grid">
                <div>
                  <p style="margin: 0 0 0.4rem 0;"><strong>Alumne/a:</strong> ${this.escapeHTML(student.name)}</p>
                  <p style="margin: 0 0 0.4rem 0;"><strong>Llengua de suport inicial:</strong> ${flags[lang] || ''} ${langNames[lang] || lang.toUpperCase()}</p>
                  <p style="margin: 0;"><strong>Data de l'informe:</strong> ${dateFormatted}</p>
                </div>
                <div>
                  <p style="margin: 0 0 0.4rem 0;"><strong>Vocabulari assolit:</strong> <strong>${discoveredCount}</strong> de ${totalVocabCount} paraules (${progressPct}%)</p>
                  <p style="margin: 0 0 0.4rem 0;"><strong>Precisió en activitats i reptes:</strong> <strong>${totalQuiz > 0 ? accuracy + '%' : 'En procés d\'avaluació'}</strong> (${correctQuiz}/${totalQuiz})</p>
                  <p style="margin: 0;"><strong>Estat d'incorporació:</strong> Fase d'immersió i acollida</p>
                </div>
              </div>

              <!-- Missatge per a la família en català i en la llengua d'origen -->
              <div class="report-family-message">
                <div style="font-weight: 800; font-size: 0.95rem; margin-bottom: 0.4rem; color: #1e40af;">
                  💌 Comunicació amb la Família / Carta a la llar:
                </div>
                <p style="margin: 0 0 0.6rem 0; font-size: 0.92rem; line-height: 1.5;">
                  "${familyMessages.ca}"
                </p>
                ${lang !== 'ca' ? `
                  <div style="border-top: 1px dashed #93c5fd; padding-top: 0.5rem; margin-top: 0.5rem; font-style: italic; font-size: 0.9rem; line-height: 1.5; color: #1e3a8a;" class="${isArabic ? 'arabic-text' : ''}">
                    "${familyMsgBridge}"
                  </div>
                ` : ''}
              </div>

              <h4 style="font-size: 1rem; color: #0f172a; margin: 1rem 0 0.5rem 0;">Distribució del lèxic treballat per àmbits:</h4>
              <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.5rem; margin-bottom: 1.25rem;">
                ${categoriesBreakdownHtml}
              </div>

              <h4 style="font-size: 1rem; color: #0f172a; margin: 1rem 0 0.5rem 0;">Mostra de vocabulari adquirit (${discoveredCount} paraules):</h4>
              <div style="display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 1.25rem; max-height: 140px; overflow-y: auto; padding: 0.5rem; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px;">
                ${wordsBadgesHtml || '<span style="color: #94a3b8; font-size: 0.85rem;">Cap paraula registrada encara.</span>'}
              </div>

              <div style="margin-top: 1rem;">
                <label for="report-student-notes" style="font-size: 0.88rem; font-weight: 700; color: #334155; display: block; margin-bottom: 0.3rem;">
                  Observacions pedagògiques del docent / Mesures DUA aplicades:
                </label>
                <textarea 
                  id="report-student-notes" 
                  class="form-input" 
                  rows="3" 
                  placeholder="Ex: Mostra bona comprensió auditiva i interès per participar. Respon favorablement al suport visual i als jocs de discriminació auditiva..."
                  style="width: 100%; font-size: 0.88rem; box-sizing: border-box;"
                  onchange="App.saveStudentNotes('${student.id}', this.value)"
                >${this.escapeHTML(student.notes || '')}</textarea>
              </div>

              <div class="report-signature-row">
                <div class="report-sig-box">
                  Segell del Centre Educatiu
                </div>
                <div class="report-sig-box">
                  Signatura del/de la Docent d'Acollida
                </div>
                <div class="report-sig-box">
                  Rebut de la Família
                </div>
              </div>
            </div>
          </div>

          <div class="modal-actions modal-footer-pinned">
            <button class="btn-primary" onclick="window.print()" aria-label="Imprimir informe en PDF o paper">
              🖨️ Imprimir Informe (PDF)
            </button>
            <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
              <button class="btn-secondary" onclick="App.showStudentsModal()" aria-label="Tornar al quadern de seguiment">
                👥 Tornar al Quadern
              </button>
              <button class="btn-secondary" onclick="App.closeModal()" aria-label="Tancar finestra">
                Tancar ✖️
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById("modal-container").innerHTML = modalHtml;
  },

  // --- GUIA DOCENT I ORIENTACIONS PEDAGÒGIQUES ---
  showGuideModal(tabId = "pedagogia") {
    this.state.guideTab = tabId;
    const modalContainer = document.getElementById("modal-container");

    const sections = {
      pedagogia: `
        <div class="guide-section">
          <h3>🏛️ Marc Normatiu i Suport Lingüístic i Social (SLS)</h3>
          <p>
            L'atenció educativa a l'alumnat d'origen estranger a Catalunya s'emmarca en la <strong>Llei 12/2009 d'Educació (LEC)</strong> i el <strong>Decret 150/2017</strong> d'atenció educativa a l'alumnat en el marc d'un sistema educatiu inclusiu. L'<strong>Aula d'Acollida</strong> no constitueix un itinerari paral·lel ni un espai segregador, sinó un recurs de suport intensiu, flexible i temporal integrat en el Projecte Educatiu de Centre (PEC).
          </p>

          <div class="guide-callout">
            <strong>🎯 Objectiu central:</strong> Capacitar comunicativament l'alumne perquè pugui participar progressivament, amb autonomia i benestar emocional, en les activitats educatives i relacionals del seu grup-classe ordinari.
          </div>

          <h3>🧠 La distinció BICS vs. CALP (Jim Cummins)</h3>
          <p>
            Segons les investigacions del sociolingüista Jim Cummins, en el desenvolupament lingüístic d'una segona llengua (L2) intervenen dos nivells de competència clarament diferenciats:
          </p>

          <div class="guide-grid-features">
            <div class="guide-feature-card">
              <h4>🗣️ BICS (Habilitats Conversacionals Bàsiques)</h4>
              <p>
                <strong>Basic Interpersonal Communicative Skills:</strong> Llenguatge contextualitzat, quotidià, de comunicació cara a cara (salutacions, necessitats bàsiques, jocs al pati). S'adquireix habitualment en <strong>1 o 2 anys</strong>. Aquesta aplicació se centra fonamentalment a bastir aquest nivell d'arrencada amb eficàcia.
              </p>
            </div>
            <div class="guide-feature-card">
              <h4>📚 CALP (Competència Acadèmica Cognitiva)</h4>
              <p>
                <strong>Cognitive Academic Language Proficiency:</strong> Llenguatge formal, descontextualitzat i abstracte propi de les àrees de coneixement (matemàtiques, ciències naturals, ciències socials). Requereix habitualment d'entre <strong>5 i 7 anys</strong> d'acompanyament docent continuat.
              </p>
            </div>
          </div>

          <h3>🌱 Disseny Universal per a l'Aprenentatge (DUA)</h3>
          <p>
            L'arquitectura tecnopedagògica d'<em>Aula d'Acollida Digital</em> segueix les tres pautes essencials del DUA:
          </p>
          <ul style="padding-left: 1.25rem; margin-bottom: 1rem; color: var(--text-main);">
            <li style="margin-bottom: 0.4rem;"><strong>Múltiples mitjans de representació:</strong> Cada terme s'ofereix mitjançant canal visual (icona clara d'alta llegibilitat), canal acústic (síntesi de veu catalana d'alta fidelitat amb velocitat natural regulada), canal ortogràfic i ancoratge semàntic en la llengua d'origen.</li>
            <li style="margin-bottom: 0.4rem;"><strong>Múltiples mitjans d'acció i expressió:</strong> L'alumnat pot interactuar mitjançant respostes tàctils, jocs de discriminació auditiva, emparellament lúdic de memòria, detecció d'intrusos i pràctica grafomotora sobre paper imprès.</li>
            <li style="margin-bottom: 0.4rem;"><strong>Múltiples mitjans d'implicació:</strong> Feedback formatiu immediat, gamificació sense penalitzacions punitives que redueix el filtre afectiu (Krashen) i reconeixement de l'èxit a través del Passaport d'Acollida i el Quadern de Seguiment.</li>
          </ul>

          <h3>🌍 Valoració de la Llengua Materna (L1) com a Palanca</h3>
          <p>
            L'alumnat nouvingut posseeix un ric bagatge lingüístic i cultural previ. L'ús de les llengües pont (castellà, francès, anglès, àrab, ucraïnès, xinès) activa el principi d'intercomprensió: l'infant no aprèn el concepte de nou, sinó que transfereix el significat que ja coneix a la nova etiqueta lèxica en català.
          </p>
        </div>
      `,

      eines: `
        <div class="guide-section">
          <h3>🛠️ Metodologia Pedagògica de les Eines de l'App</h3>
          <p>
            Cada funcionalitat d'<em>Aula d'Acollida Digital</em> ha estat dissenyada per cobrir una fase concreta de l'itinerari d'aprenentatge lingüístic:
          </p>

          <div class="guide-grid-features">
            <div class="guide-feature-card">
              <h4>🔍 Mode Descobreix</h4>
              <p>
                Exploració autònoma i guiada. L'alumne escolta la veu en català, observa la representació gràfica i comprova la traducció de suport. Ideal per a la fase inicial d'escolta i immersió passiva.
              </p>
            </div>
            <div class="guide-feature-card">
              <h4>👂 Repte d'Escolta i Reconeixement</h4>
              <p>
                Entrena la discriminació fonològica i la comprensió auditiva abans d'exigir la producció oral. L'alumne escolta la paraula i selecciona la targeta corresponent.
              </p>
            </div>
            <div class="guide-feature-card">
              <h4>🧩 Joc de Memòria (Memory)</h4>
              <p>
                Estimula la memòria de treball visuoespacial i l'associació concepte-paraula mitjançant la repetició lúdica i el descobriment actiu per parelles.
              </p>
            </div>
            <div class="guide-feature-card">
              <h4>🕵️ Minijoc "Troba l'intrús"</h4>
              <p>
                Fomenta el raonament semàntic de nivell superior. L'alumne identifica l'element que no pertany al grup temàtic, reforçant els límits de cada camp lèxic.
              </p>
            </div>
            <div class="guide-feature-card">
              <h4>📝 Generador de Fitxes d'Aula</h4>
              <p>
                Connecta el món digital amb la realitat manuscrita. Permet generar a l'instant fulls de feina amb pauta escolar (doble línia i quadrícula), unió amb fletxes i sopa de lletres 8x8.
              </p>
            </div>
            <div class="guide-feature-card">
              <h4>🏫 Espai Docent de Centre</h4>
              <p>
                Personalització del lèxic propi de la vostra escola (noms d'espais, serveis, persones clau). Permet exportar i importar en format JSON per compartir-ho entre equips docents.
              </p>
            </div>
            <div class="guide-feature-card">
              <h4>👥 Quadern Multialumne</h4>
              <p>
                Gestió de perfils per a tauletes compartides d'aula. Guarda de forma persistent les paraules explorades, percentatges de precisió i historial individualitzat.
              </p>
            </div>
            <div class="guide-feature-card">
              <h4>💌 Informes Bilingües de Progrés</h4>
              <p>
                Avaluació formadora i comunicació amb les famílies. Genera informes imprimibles amb missatges encoratjadors en la llengua d'origen de la llar i espai per a la CAD.
              </p>
            </div>
            <div class="guide-feature-card">
              <h4>🎙️ Laboratori de Veu (Escolta't)</h4>
              <p>
                Autoavaluació fonètica DUA: l'alumne s'enregistra en memòria volàtil (sense enviar dades) per comparar la seva pronunciació amb el model natiu.
              </p>
            </div>
            <div class="guide-feature-card">
              <h4>🌟 Nivell 2, Ordena la frase i Repte Global</h4>
              <p>
                Progressió des de la paraula aïllada fins a la comprensió i construcció sintàctica de frases model, amb repàs combinat de tots els temes.
              </p>
            </div>
          </div>
        </div>
      `,

      centre: `
        <div class="guide-section">
          <h3>🏫 Protocol d'Acollida al Centre Educatiu</h3>
          <p>
            L'arribada d'un nou alumne a l'escola requereix una planificació coordinada entre l'equip directiu, el tutor o tutora de grup-classe, el professorat d'aula d'acollida i la Comissió d'Atenció a la Diversitat (CAD):
          </p>

          <div style="background: var(--card-subtle-bg); border-left: 4px solid var(--primary-color); padding: 1rem 1.25rem; border-radius: 0 var(--radius-md) var(--radius-md) 0; margin-bottom: 1.25rem;">
            <h4 style="margin: 0 0 0.35rem 0; color: var(--text-heading);">📅 Fases Temporals Recomanades:</h4>
            <ol style="margin: 0; padding-left: 1.25rem; line-height: 1.6;">
              <li><strong>Primeres 48 hores (Benvinguda i Seguretat Afectiva):</strong> Recepció de la família amb suport visual o traductor, assignació d'una parella de suport d'alumnes a l'aula ordinària i recorregut físic pel centre.</li>
              <li><strong>Primeres 2 setmanes (Avaluació Inicial no Invasiva):</strong> Observació de les habilitats de comunicació i alfabetització utilitzant el mode Descobreix de l'app. No aplicar proves d'avaluació estressants.</li>
              <li><strong>Mesos 1 a 6 (Acollida Intensiva):</strong> Suport intensiu a l'Aula d'Acollida (màxim 50% de l'horari lectiu). Prioritzar l'assistència al grup ordinari en àrees d'alta interacció lúdica i baixa exigència de llenguatge acadèmic (Educació Física, Plàstica, Música).</li>
              <li><strong>Segon curs (Transició cap al CALP):</strong> Acompanyament compartit en el vocabulari de les àrees curriculars (matemàtiques, medi social i natural). Reducció progressiva de les hores d'aula d'acollida.</li>
            </ol>
          </div>

          <h3>📋 Coordinació amb la CAD (Comissió d'Atenció a la Diversitat)</h3>
          <p>
            La CAD és l'òrgan encarregat de fer el seguiment periòdic de les mesures aplicades a l'alumnat nouvingut:
          </p>
          <ul style="padding-left: 1.25rem; margin-bottom: 1rem;">
            <li>El <strong>Quadern de Seguiment</strong> de l'aplicació permet extreure dades objectives (paraules dominades, categories assolides, percentatge d'encert en discriminació auditiva).</li>
            <li>Aquestes dades es poden exportar directament en <strong>.CSV</strong> o imprimir en l'<strong>Informe de Progrés</strong> per adjuntar-les al Pla Individualitzat (PI) o expedient de seguiment del centre.</li>
          </ul>

          <h3>🤝 Comunicació i Vinculació amb la Família</h3>
          <p>
            Les famílies de l'alumnat nouvingut sovint experimenten incertesa o desconeixement sobre el funcionament del sistema educatiu català. Lliurar-los l'informe periòdic amb el missatge imprès en la seva pròpia llengua (àrab, ucraïnès, xinès, francès, anglès, castellà) és una estratègia d'alt valor per:
          </p>
          <ul style="padding-left: 1.25rem; margin-bottom: 0.5rem;">
            <li>Visibilitzar i valorar els progressos reals de l'infant, evitant la sensació d'estancament.</li>
            <li>Reconèixer la dignitat i el valor de la llengua familiar de la llar.</li>
            <li>Convidar les famílies a mantenir moments de conversa i compartir les paraules que l'infant aprèn cada dia.</li>
          </ul>
        </div>
      `,

      orientacions: `
        <div class="guide-section">
          <h3>💡 Estratègies d'Aula i Atenció a la Diversitat (DUA)</h3>
          <p>
            Pautes pràctiques per a la intervenció diària tant a l'Aula d'Acollida com a l'aula ordinària:
          </p>

          <div class="guide-callout" style="border-left-color: #3b82f6;">
            <strong>🤫 Respecte absolut pel "Període de Silenci" (Silent Period):</strong><br>
            Durant les primeres setmanes o mesos, és molt habitual que l'alumnat nouvingut no produeixi gairebé cap paraula en la nova llengua. Això no indica manca d'atenció ni retard en l'aprenentatge; el cervell està processant intensament la nova fonètica i estructurant el mapa conceptual. Mai forceu un alumne a parlar en públic si no se sent segur. Permeteu-li respondre assenyalant, triant a la pantalla o fent gestos.
          </div>

          <h3>🪜 Bastida Lingüística (Scaffolding) Efectiva</h3>
          <ul style="padding-left: 1.25rem; margin-bottom: 1rem;">
            <li style="margin-bottom: 0.5rem;"><strong>Rutines visuals estables:</strong> Comenceu i acabeu les sessions de la mateixa manera (passar llista, salutació inicial, revisió de l'agenda visual a la pissarra). La previsibilitat redueix l'estrès cognitiu.</li>
            <li style="margin-bottom: 0.5rem;"><strong>Input comprensible (Krashen - i+1):</strong> Parleu a velocitat moderada, amb una vocalització clara, fent pauses i acompanyant les instruccions amb gestos expressius o amb les imatges de l'aplicació.</li>
            <li style="margin-bottom: 0.5rem;"><strong>Reformulació i expansió:</strong> Si l'alumne diu "llapis", responeu confirmant la frase completa: <em>"Sí, molt bé, aquest és el llapis per escriure a la llibreta"</em>.</li>
            <li style="margin-bottom: 0.5rem;"><strong>Aprofitar els recursos tecnològics:</strong> Deixeu que l'infant repeteixi l'àudio de l'aplicació amb auriculars tantes vegades com necessiti sense por de fer judicis ni interrupcions.</li>
          </ul>

          <h3>👥 Dinàmiques d'Iguals i Treball Cooperatiu</h3>
          <p>
            L'aprenentatge d'una llengua s'accelera quan es produeix en contextos comunicatius reals d'interacció entre infants:
          </p>
          <ul style="padding-left: 1.25rem; margin-bottom: 0.5rem;">
            <li><strong>La parella lingüística:</strong> Asseieu l'alumne nouvingut al costat d'un/a company/a d'aula empàtic/a que parli el català de forma fluida i que actuï com a model lingüístic i guia d'aula.</li>
            <li><strong>Rols cooperatius concrets:</strong> En tasques de grup, assigneu a l'alumne nouvingut rols actius que no depenguin exclusivament d'una expressió escrita complexa (com ara repartidor de material, cronometrador, o dibuixant).</li>
            <li><strong>Celebració de la diversitat lingüística:</strong> Convidar tota la classe a aprendre algunes paraules en la llengua d'origen de l'alumne nouvingut (salutacions, números) transforma la seva condició de "diferent" en una riquesa col·lectiva per al grup.</li>
          </ul>
        </div>
      `,

      install: (() => {
        const platform = this.detectInstallPlatform();
        const isStandalone = this.isStandalone || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;

        let actionBoxHtml = "";
        if (isStandalone) {
          actionBoxHtml = `
            <div class="install-action-box installed" id="install-action-box">
              <div>
                <strong>✅ App instal·lada en aquest dispositiu</strong>
                <p style="margin: 0.25rem 0 0 0; font-size: 0.88rem; color: var(--text-muted);">
                  Ja estàs utilitzant Aula d'Acollida Digital en mode finestra dedicada (sense barres del navegador ni distraccions).
                </p>
              </div>
            </div>
          `;
        } else if (this.deferredInstallPrompt) {
          actionBoxHtml = `
            <div class="install-action-box ready" id="install-action-box">
              <div>
                <strong>📲 Instal·lació ràpida disponible</strong>
                <p style="margin: 0.25rem 0 0 0; font-size: 0.88rem; color: var(--text-muted);">
                  Pots instal·lar l'app directament amb un sol clic per tenir icona pròpia i accés fora de línia.
                </p>
              </div>
              <button class="btn-primary" onclick="App.triggerPwaInstall()">
                ⬇️ Instal·lar ara en aquest dispositiu
              </button>
            </div>
          `;
        } else if (platform === "ios") {
          actionBoxHtml = `
            <div class="install-action-box" id="install-action-box">
              <div>
                <strong>📱 Instal·lació a iPad / iPhone (Safari)</strong>
                <p style="margin: 0.25rem 0 0 0; font-size: 0.88rem; color: var(--text-muted);">
                  Apple requereix afegir-la manualment: prem el botó <strong>Compartir</strong> (quadrat amb fletxa ⬆️) a Safari i tria <strong>«Afegir a la pantalla d'inici»</strong>.
                </p>
              </div>
            </div>
          `;
        } else {
          actionBoxHtml = `
            <div class="install-action-box" id="install-action-box">
              <div>
                <strong>💻 Com instal·lar-la des del navegador</strong>
                <p style="margin: 0.25rem 0 0 0; font-size: 0.88rem; color: var(--text-muted);">
                  A Chrome o Edge, busca la icona d'instal·lació (monitor/fletxa) a la dreta de la barra d'adreces URL, o segueix la guia del teu dispositiu aquí sota.
                </p>
              </div>
            </div>
          `;
        }

        return `
          <div class="guide-section">
            <h3>📲 Accés i Instal·lació de l'Aplicació</h3>
            <p>
              <em>Aula d'Acollida Digital</em> és una aplicació web progressiva (PWA): es pot fer servir directament al navegador o instal·lar-se en segons sense botigues d'apps ni permisos d'administrador TIC.
            </p>

            ${actionBoxHtml}

            <h4 style="margin: 1.1rem 0 0.55rem 0; color: var(--text-heading);">🔀 Formes d'accedir-hi i avantatges</h4>
            <div class="access-modes-grid">
              <div class="access-mode-card">
                <h5>🌐 Navegador web</h5>
                <p>Ideal per a consultes puntuals o ordinadors d'ús esporàdic: zero configuració, obrir l'enllaç i treballar a l'instant.</p>
              </div>
              <div class="access-mode-card">
                <h5>💻 App d'escriptori (PC / Chromebook)</h5>
                <p>S'obre en una <strong>finestra dedicada</strong> sense pestanyes ni barra d'URL (màxima concentració) i crea una icona directa a l'escriptori.</p>
              </div>
              <div class="access-mode-card">
                <h5>📱 App en tauleta (iPad / Android)</h5>
                <p>Pantalla completa tàctil, accés en <strong>1 toc</strong> perquè l'alumne reconegui la icona i funcionament <strong>100 % offline</strong> a l'aula.</p>
              </div>
            </div>

            <h4 style="margin: 1.25rem 0 0.55rem 0; color: var(--text-heading);">🧭 Guia pas a pas per dispositiu</h4>
            <div class="install-steps-grid">
              <div class="install-step-card ${platform === 'desktop' ? 'is-current-device' : ''}">
                <div class="install-step-header">
                  <h5>💻 Ordinador / Chromebook</h5>
                  ${platform === 'desktop' ? '<span class="device-badge">El teu dispositiu</span>' : ''}
                </div>
                <ol>
                  <li>Obre l'app amb <strong>Google Chrome</strong> o <strong>Microsoft Edge</strong>.</li>
                  <li>Clica la icona d'instal·lació a la <strong>barra d'adreces (URL)</strong>, dalt a la dreta, o el botó superior si apareix actiu.</li>
                  <li>Confirma prement <strong>Instal·lar</strong>: s'obrirà en finestra pròpia.</li>
                </ol>
              </div>

              <div class="install-step-card ${platform === 'ios' ? 'is-current-device' : ''}">
                <div class="install-step-header">
                  <h5>📱 iPad / iPhone (Safari)</h5>
                  ${platform === 'ios' ? '<span class="device-badge">El teu dispositiu</span>' : ''}
                </div>
                <ol>
                  <li>Obre l'enllaç amb <strong>Safari</strong> (important: no des de Chrome a iOS).</li>
                  <li>Prem la icona de <strong>Compartir</strong> (quadrat amb fletxa cap amunt ⬆️).</li>
                  <li>Baixa i toca <strong>«Afegir a la pantalla d'inici»</strong> → <strong>Afegeix</strong>.</li>
                </ol>
              </div>

              <div class="install-step-card ${platform === 'android' ? 'is-current-device' : ''}">
                <div class="install-step-header">
                  <h5>🤖 Tauleta / Mòbil Android</h5>
                  ${platform === 'android' ? '<span class="device-badge">El teu dispositiu</span>' : ''}
                </div>
                <ol>
                  <li>Obre l'app amb <strong>Google Chrome</strong>.</li>
                  <li>Toca el menú dels tres punts (<strong>⋮</strong>) dalt a la dreta.</li>
                  <li>Selecciona <strong>«Instal·la l'aplicació»</strong> o <strong>«Afegeix a la pantalla d'inici»</strong>.</li>
                </ol>
              </div>
            </div>
          </div>
        `;
      })(),

      versions: (() => {
        const currentVer = typeof APP_VERSION !== "undefined" ? APP_VERSION : "2.9";
        const history = typeof APP_CHANGELOG !== "undefined" && Array.isArray(APP_CHANGELOG) ? APP_CHANGELOG : [];
        const historyHtml = history.map((entry, idx) => `
          <div class="changelog-entry ${idx === 0 ? 'latest' : ''}">
            <div class="changelog-entry-header">
              <span class="changelog-ver-pill">v${this.escapeHTML(entry.version)}</span>
              <strong class="changelog-entry-title">${this.escapeHTML(entry.title)}</strong>
              <span class="changelog-date">${this.escapeHTML(entry.date)}</span>
            </div>
            <ul class="changelog-highlights">
              ${(entry.highlights || []).map(h => `<li>${this.escapeHTML(h)}</li>`).join("")}
            </ul>
          </div>
        `).join("");

        return `
          <div class="guide-section">
            <h3>🔄 Versions i Actualitzacions de l'App</h3>
            <p>
              Versió instal·lada actualment: <strong>v${this.escapeHTML(currentVer)}</strong>. Pots comprovar si hi ha millores noves publicades i forçar la renovació de la memòria cau PWA.
            </p>

            <div class="update-check-box" id="update-check-box">
              <div class="update-check-info">
                <strong>🔄 Estat de l'aplicació (PWA)</strong>
                <p id="update-status-text" style="margin: 0.25rem 0 0 0; font-size: 0.88rem; color: var(--text-muted);">
                  Comprova si hi ha una versió més recent publicada a GitHub Pages.
                </p>
              </div>
              <div class="update-check-actions" id="update-check-actions">
                <button class="btn-primary" id="btn-check-updates" onclick="App.checkAppUpdates()">
                  🔄 Comprovar actualitzacions
                </button>
              </div>
            </div>

            <div class="changelog-list">
              ${historyHtml || '<p style="color: var(--text-muted);">No hi ha registres disponibles.</p>'}
            </div>
          </div>
        `;
      })()
    };

    const currentVer = typeof APP_VERSION !== "undefined" ? APP_VERSION : "2.9";
    const activeContent = sections[tabId] || sections.pedagogia;

    const modalHtml = `
      <div class="modal-overlay" id="guide-modal" role="dialog" aria-modal="true" aria-labelledby="modal-guide-title">
        <div class="modal-content modal-dialog-flex" style="max-width: 960px;">
          <div class="modal-header-pinned">
            <div>
              <h3 id="modal-guide-title">
                📖 Guia Docent i Gestió de l'App
              </h3>
              <p style="color: var(--text-muted); font-size: 0.88rem; margin: 0;">
                Orientacions pedagògiques SLS/DUA, instal·lació en dispositius i historial de versions.
              </p>
            </div>
            <button class="btn-secondary" onclick="App.closeModal()" aria-label="Tancar finestra">✖️</button>
          </div>

          <div class="guide-layout">
            <aside class="guide-sidebar" role="tablist" aria-label="Seccions de la guia docent">
              <div class="guide-nav-group">
                <div class="guide-nav-group-title">Pedagogia i Aula</div>
                <div class="guide-nav-group-list">
                  <button class="guide-tab-btn ${tabId === 'pedagogia' ? 'active' : ''}" onclick="App.showGuideModal('pedagogia')" role="tab" aria-selected="${tabId === 'pedagogia'}">
                    🏛️ Marc normatiu (SLS)
                  </button>
                  <button class="guide-tab-btn ${tabId === 'eines' ? 'active' : ''}" onclick="App.showGuideModal('eines')" role="tab" aria-selected="${tabId === 'eines'}">
                    🛠️ Eines de l'app
                  </button>
                  <button class="guide-tab-btn ${tabId === 'centre' ? 'active' : ''}" onclick="App.showGuideModal('centre')" role="tab" aria-selected="${tabId === 'centre'}">
                    🏫 Protocol i CAD
                  </button>
                  <button class="guide-tab-btn ${tabId === 'orientacions' ? 'active' : ''}" onclick="App.showGuideModal('orientacions')" role="tab" aria-selected="${tabId === 'orientacions'}">
                    💡 Estratègies DUA
                  </button>
                </div>
              </div>

              <div class="guide-nav-group">
                <div class="guide-nav-group-title">Aplicació i Suport</div>
                <div class="guide-nav-group-list">
                  <button class="guide-tab-btn ${tabId === 'install' ? 'active' : ''}" onclick="App.showGuideModal('install')" role="tab" aria-selected="${tabId === 'install'}">
                    📲 Instal·lació i accés
                  </button>
                  <button class="guide-tab-btn ${tabId === 'versions' ? 'active' : ''}" onclick="App.showGuideModal('versions')" role="tab" aria-selected="${tabId === 'versions'}">
                    <span>🔄 Versions i novetats</span>
                    <span class="guide-ver-mini">v${this.escapeHTML(currentVer)}</span>
                  </button>
                </div>
              </div>
            </aside>

            <div class="guide-content-area" id="guide-content-area">
              ${activeContent}
            </div>
          </div>

          <div class="modal-actions modal-footer-pinned">
            <button class="btn-primary" onclick="App.printGuideDossier()" title="Imprimir el dossier pedagògic complet en PDF o paper">
              🖨️ Imprimeix Dossier Pedagògic (PDF)
            </button>
            <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
              <button class="btn-secondary" onclick="App.showStudentsModal()" title="Obrir quadern de seguiment d'alumnes">
                👥 Quadern d'Alumnes
              </button>
              <button class="btn-secondary" onclick="App.closeModal()">
                Tancar ✖️
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    modalContainer.innerHTML = modalHtml;
  },

  printGuideDossier() {
    const modalContainer = document.getElementById("modal-container");
    const fullDossierHtml = `
      <div class="modal-overlay" id="guide-print-modal" role="dialog" aria-modal="true">
        <div class="modal-content" style="max-width: 900px;">
          <div class="guide-print-sheet">
            <div class="report-header">
              <div style="font-size: 0.85rem; font-weight: 700; color: #64748b; letter-spacing: 0.05em; margin-bottom: 0.25rem;">
                AULA D'ACOLLIDA DIGITAL • GENERALITAT DE CATALUNYA
              </div>
              <h2 style="font-size: 1.4rem; font-weight: 800; color: #0f172a; margin-bottom: 0.35rem;">
                DOSSIER DE GUIA DOCENT I ORIENTACIONS PEDAGÒGIQUES
              </h2>
              <p style="color: #475569; font-size: 0.95rem; margin: 0;">
                Marc Normatiu, Metodologia DUA, Protocols de Centre i Estratègies d'Atenció a la Diversitat Lingüística
              </p>
            </div>

            <div style="margin-bottom: 2rem;">
              <h3 style="font-size: 1.2rem; color: #0f172a; border-bottom: 1.5px solid #0f172a; padding-bottom: 0.35rem; margin-bottom: 0.75rem;">
                1. MARC NORMATIU I SUPORT LINGÜÍSTIC I SOCIAL (SLS)
              </h3>
              <p style="line-height: 1.5; font-size: 0.92rem; color: #1e293b;">
                L'atenció educativa a l'alumnat d'origen estranger s'emmarca en la Llei 12/2009 d'Educació (LEC) i el Decret 150/2017 d'atenció inclusiva. L'Aula d'Acollida és un recurs de suport intensiu, flexible i temporal integrat en el Projecte Educatiu de Centre (PEC).
              </p>
              <p style="line-height: 1.5; font-size: 0.92rem; color: #1e293b;">
                <strong>BICS vs. CALP (Jim Cummins):</strong> Es distingeixen les habilitats comunicatives interpersonals bàsiques (BICS, 1-2 anys) de la competència cognitiva acadèmica (CALP, 5-7 anys). L'aplicació prioritza la consolidació de les BICS com a plataforma per al CALP.
              </p>
              <p style="line-height: 1.5; font-size: 0.92rem; color: #1e293b;">
                <strong>DUA (Disseny Universal per a l'Aprenentatge):</strong> Múltiples formes de representació (visual, àudio, text, llengua pont), d'expressió (tàctil, jocs, fitxes de cal·ligrafia) i d'implicació (reforç positiu, absència de penalització punitiva).
              </p>
            </div>

            <div style="margin-bottom: 2rem;">
              <h3 style="font-size: 1.2rem; color: #0f172a; border-bottom: 1.5px solid #0f172a; padding-bottom: 0.35rem; margin-bottom: 0.75rem;">
                2. METODOLOGIA DE LES EINES DE L'APLICACIÓ
              </h3>
              <p style="line-height: 1.5; font-size: 0.92rem; color: #1e293b;">
                <strong>Mode Descobreix:</strong> Exploració autònoma amb àudio natiu en català i ancoratge en la llengua de suport.<br>
                <strong>Reptes d'Escolta i Memory:</strong> Estimulació de la discriminació fonètica i memòria de treball visuoespacial.<br>
                <strong>Minijoc "Troba l'intrús":</strong> Treball de categorització semàntica superior.<br>
                <strong>Generador de Fitxes d'Aula:</strong> Transferència al paper amb pauta doble línia i quadrícula, unió i sopes de lletres 8x8.<br>
                <strong>Espai Docent i Quadern Multialumne:</strong> Personalització lèxica de centre i seguiment de progrés amb informes bilingües.
              </p>
            </div>

            <div style="margin-bottom: 2rem;">
              <h3 style="font-size: 1.2rem; color: #0f172a; border-bottom: 1.5px solid #0f172a; padding-bottom: 0.35rem; margin-bottom: 0.75rem;">
                3. PROTOCOL D'ACOLLIDA AL CENTRE I CAD
              </h3>
              <p style="line-height: 1.5; font-size: 0.92rem; color: #1e293b;">
                <strong>Primeres 48h:</strong> Recepció càlida, tutorització entre iguals (parella de suport), reconeixement d'espais.<br>
                <strong>Primeres 2 setmanes:</strong> Avaluació diagnòstica no invasiva a través de l'exploració lúdica de l'app.<br>
                <strong>Mesos 1 a 6:</strong> Immersió intensiva combinada amb aula ordinària en àrees d'alta interacció.<br>
                <strong>CAD i Famílies:</strong> Seguiment objectiu de dades mitjançant els informes bilingües i el quadern de seguiment.
              </p>
            </div>

            <div style="margin-bottom: 2rem;">
              <h3 style="font-size: 1.2rem; color: #0f172a; border-bottom: 1.5px solid #0f172a; padding-bottom: 0.35rem; margin-bottom: 0.75rem;">
                4. ESTRATÈGIES D'AULA I ATENCIÓ A LA DIVERSITAT
              </h3>
              <p style="line-height: 1.5; font-size: 0.92rem; color: #1e293b;">
                <strong>Període de Silenci:</strong> Respecte escrupolós de la fase receptiva inicial sense forçar la parla en públic.<br>
                <strong>Bastida Lingüística:</strong> Rutines estables, input comprensible (i+1), suport visual i gestual sistemàtic.<br>
                <strong>Cohesió Social:</strong> Tutorització entre iguals, aprenentatge cooperatiu i valoració del patrimoni multilingüe.
              </p>
            </div>

            <div style="margin-top: 2.5rem; border-top: 1px dashed #94a3b8; padding-top: 1rem; display: flex; justify-content: space-between; font-size: 0.85rem; color: #64748b;">
              <span>Aula d'Acollida Digital • David Cordones (2026)</span>
              <span>Llicència de codi: AGPL v3 • Continguts: CC BY-SA 4.0</span>
            </div>
          </div>

          <div class="modal-actions" style="margin-top: 1rem;">
            <button class="btn-primary" onclick="window.print()">🖨️ Imprimir Dossier ara</button>
            <button class="btn-secondary" onclick="App.showGuideModal('pedagogia')">⬅️ Tornar a la Guia Interactiva</button>
            <button class="btn-secondary" onclick="App.closeModal()">Tancar ✖️</button>
          </div>
        </div>
      </div>
    `;

    modalContainer.innerHTML = fullDossierHtml;
    setTimeout(() => {
      window.print();
    }, 300);
  },

  // Exportador de dades CSV compatible amb Excel i Google Sheets
  exportCSV() {
    const rawStudent = this.state.studentName || "Alumne";
    const safeStudentFilename = rawStudent.replace(/[^a-zA-Z0-9àèéíòóúçñÀÈÉÍÒÓÚÇÑ_\-]/g, '_').slice(0, 30) || "Alumne";
    const dateStr = new Date().toISOString().split('T')[0];
    const filename = `Acollida_${safeStudentFilename}_${dateStr}.csv`;

    // Capçaleres amb BOM UTF-8 per garantir que caràcters catalans i àrabs s'obrin bé a Excel
    let csvContent = "\uFEFF";
    csvContent += "REGISTRE DE SESSIÓ - AULA D'ACOLLIDA\n";
    csvContent += `Alumne/a;${this.sanitizeCSV(this.state.studentName)}\n`;
    csvContent += `Llengua de suport;${this.sanitizeCSV(this.state.bridgeLang)}\n`;
    csvContent += `Data de la sessió;${dateStr}\n`;
    csvContent += `Hora d'inici;${this.state.startTime ? this.state.startTime.toLocaleTimeString() : ''}\n\n`;

    csvContent += "VOCABULARI EXPLORAT\n";
    csvContent += "ID;Categoria;Català;Llengua Pont\n";
    this.state.discoveredWords.forEach(id => {
      const item = this.getWord(id);
      if (item) {
        const bridgeWord = item[this.state.bridgeLang] || item.es;
        csvContent += `"${item.id}";"${item.categoria}";"${item.ca}";"${bridgeWord}"\n`;
      }
    });

    csvContent += "\nRESULTATS DELS REPTES I JOCS\n";
    csvContent += "Data/Hora;Paraula Objectiu;Opció Escollida;Correcte\n";
    this.state.quizAnswers.forEach(q => {
      const target = this.getWord(q.wordId);
      const selected = this.getWord(q.selectedId);
      csvContent += `"${q.timestamp}";"${target ? target.ca : q.wordId}";"${selected ? selected.ca : q.selectedId}";"${q.isCorrect ? 'SÍ' : 'NO'}"\n`;
    });

    // Descàrrega directa del fitxer
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  },

  // --- ESPAI DOCENT: GESTIÓ DE VOCABULARI PERSONALITZAT DE L'ESCOLA ---
  showTeacherPanel() {
    this.loadCustomVocabulary();
    const modalContainer = document.getElementById("modal-container");
    const lang = this.state.bridgeLang;
    const customList = this.state.customVocabulary || [];

    const allCats = this.getAllCategories();
    const categoryOptions = allCats.map(c => `
      <option value="${c.id}">${c.icon} ${c.titol.ca}</option>
    `).join("");

    const itemsHtml = customList.length ? customList.map(item => {
      const bridgeWord = item[lang] || item.es || "";
      const cat = allCats.find(c => c.id === item.categoria);
      const catName = cat ? `${cat.icon} ${cat.titol.ca}` : item.categoria;

      return `
        <div class="teacher-vocab-item" id="titem-${item.id}">
          <div class="teacher-vocab-info">
            <span class="teacher-vocab-icon">${item.icon || '🏫'}</span>
            <div class="teacher-vocab-texts">
              <span class="teacher-vocab-ca">${this.escapeHTML(item.ca)}</span>
              <span class="teacher-vocab-bridge">${this.escapeHTML(bridgeWord)}</span>
              <span class="teacher-vocab-cat-badge">${catName}</span>
            </div>
          </div>
          <div class="teacher-item-actions">
            <button class="btn-icon-action" onclick="AudioManager.speak('${this.escapeHTML(item.ca).replace(/'/g, "\\'")}', 'ca')" title="Escolta la pronunciació en català" aria-label="Escolta en català">🔊</button>
            <button class="btn-icon-action" onclick="App.openEditCustomWord('${item.id}')" title="Edita aquesta paraula" aria-label="Edita paraula">✏️</button>
            <button class="btn-icon-action danger" onclick="App.deleteCustomWord('${item.id}')" title="Elimina aquesta paraula" aria-label="Elimina paraula">🗑️</button>
          </div>
        </div>
      `;
    }).join("") : `
      <div class="teacher-empty-state">
        <div class="icon">🏫</div>
        <h4 style="color: var(--text-heading); font-size: 1.15rem; margin-bottom: 0.35rem;">Cap paraula pròpia afegida encara</h4>
        <p>Afegeix els espais, serveis o objectes de la vostra escola per adaptar l'aplicació a la realitat del vostre centre.</p>
      </div>
    `;

    modalContainer.innerHTML = `
      <div class="modal-overlay" id="teacher-modal" role="dialog" aria-modal="true" aria-labelledby="modal-teacher-title">
        <div class="modal-content modal-dialog-flex" style="max-width: 860px;">
          <div class="modal-header-pinned">
            <div>
              <h3 id="modal-teacher-title">
                🏫 Espai Docent: Vocabulari de l'Escola
              </h3>
              <p style="color: var(--text-muted); font-size: 0.88rem; margin: 0;">
                Crea, edita i comparteix paraules i espais propis del centre escolar.
              </p>
            </div>
            <button class="btn-secondary" onclick="App.closeModal()" aria-label="Tancar finestra">✖️</button>
          </div>

          <div class="teacher-toolbar" style="flex-shrink: 0; margin-bottom: 0.75rem; padding-bottom: 0.75rem;">
            <button class="teacher-btn-action primary" onclick="App.toggleCustomWordForm()">
              ➕ Nova Paraula / Espai
            </button>
            <button class="teacher-btn-action" onclick="App.showStudentsModal()" title="Quadern de seguiment d'alumnes">
              👥 Alumnes
            </button>
            <button class="teacher-btn-action" onclick="App.showGuideModal()" title="Guia Docent i Orientacions Pedagògiques">
              📖 Guia Docent
            </button>
            <button class="teacher-btn-action" onclick="App.showWorksheetModal()" title="Generar fitxes d'activitats en paper de qualsevol tema">
              📝 Fitxes d'Aula
            </button>
            <button class="teacher-btn-action" onclick="App.exportCustomVocabularyJSON()">
              💾 Exporta (.JSON)
            </button>
            <button class="teacher-btn-action" onclick="document.getElementById('import-json-input').click()">
              📂 Importa (.JSON)
            </button>
            <input type="file" id="import-json-input" accept=".json" style="display: none;" onchange="App.handleImportJSON(event)">
            ${customList.length ? `
              <button class="teacher-btn-action" onclick="App.clearAllCustomVocabulary()" style="color: #ef4444; margin-left: auto;">
                🗑️ Netejar tot
              </button>
            ` : ''}
          </div>

          <div style="flex: 1 1 auto; min-height: 0; overflow-y: auto; padding-right: 0.25rem;">
          <!-- Formulari d'afegir/editar (ocult per defecte) -->
          <div id="teacher-form-wrap" style="display: none;" class="teacher-form-card">
            <h4 id="teacher-form-title" style="font-size: 1.1rem; color: var(--text-heading); margin-bottom: 0.85rem;">
              ➕ Afegir nova paraula o espai
            </h4>
            <form id="custom-word-form" onsubmit="App.handleSaveCustomWord(event)">
              <input type="hidden" id="custom-word-id" value="">
              
              <div class="teacher-form-grid">
                <div class="teacher-form-group">
                  <label for="c-ca">Paraula en català *</label>
                  <input type="text" id="c-ca" placeholder="Ex: L'hort escolar, La consergeria..." required autocomplete="off">
                </div>

                <div class="teacher-form-group">
                  <label for="c-cat">Categoria</label>
                  <select id="c-cat">
                    ${categoryOptions}
                  </select>
                </div>

                <div class="teacher-form-group">
                  <label for="c-icon">Icona / Emoji</label>
                  <input type="text" id="c-icon" placeholder="🏫" value="🏫" maxlength="4" style="text-align: center; font-size: 1.25rem;">
                  <div class="emoji-pills-row">
                    ${['🏫', '📚', '🌱', '🔔', '🚪', '🧑‍🏫', '🏀', '🎨', '🔬', '💻', '🧃', '🥪', '🌳', '🚌'].map(em => `
                      <button type="button" class="emoji-pill" onclick="App.setFormEmoji('${em}')">${em}</button>
                    `).join("")}
                  </div>
                </div>
              </div>

              <div style="font-size: 0.85rem; font-weight: 700; color: var(--text-muted); margin: 0.75rem 0 0.4rem;">
                Traduccions a les llengües de suport:
              </div>
              <div class="teacher-form-grid">
                <div class="teacher-form-group">
                  <label for="c-es">Castellà (ES)</label>
                  <input type="text" id="c-es" placeholder="El huerto escolar">
                </div>
                <div class="teacher-form-group">
                  <label for="c-fr">Francès (FR)</label>
                  <input type="text" id="c-fr" placeholder="Le potager de l'école">
                </div>
                <div class="teacher-form-group">
                  <label for="c-en">Anglès (EN)</label>
                  <input type="text" id="c-en" placeholder="The school garden">
                </div>
                <div class="teacher-form-group">
                  <label for="c-ar">Àrab (AR)</label>
                  <input type="text" id="c-ar" placeholder="حديقة المدرسة" dir="rtl" class="arabic-text">
                </div>
                <div class="teacher-form-group">
                  <label for="c-uk">Ucraïnès (UK)</label>
                  <input type="text" id="c-uk" placeholder="Шкільний город">
                </div>
                <div class="teacher-form-group">
                  <label for="c-zh">Xinès (ZH)</label>
                  <input type="text" id="c-zh" placeholder="学校菜园">
                </div>
                <div class="teacher-form-group">
                  <label for="c-ro">Romanès (RO)</label>
                  <input type="text" id="c-ro" placeholder="Grădina școlară">
                </div>
                <div class="teacher-form-group">
                  <label for="c-ur">Urdú (UR)</label>
                  <input type="text" id="c-ur" placeholder="اسکول کا باغیچہ" dir="rtl" class="arabic-text">
                </div>
              </div>

              <div style="font-size: 0.85rem; font-weight: 700; color: var(--text-muted); margin: 0.75rem 0 0.4rem;">
                Frase model d'ús escolar:
              </div>
              <div class="teacher-form-grid">
                <div class="teacher-form-group">
                  <label for="c-frase-ca">Frase en català</label>
                  <input type="text" id="c-frase-ca" placeholder="Ex: Avui anem a l'hort a regar.">
                </div>
                <div class="teacher-form-group">
                  <label for="c-frase-bridge">Frase en la llengua de suport</label>
                  <input type="text" id="c-frase-bridge" placeholder="Ex: Hoy vamos al huerto a regar.">
                </div>
              </div>

              <div style="display: flex; gap: 0.5rem; justify-content: flex-end; margin-top: 1rem;">
                <button type="button" class="btn-secondary" onclick="App.toggleCustomWordForm(false)">Cancel·lar</button>
                <button type="submit" class="btn-primary" style="padding: 0.55rem 1.25rem; font-size: 0.95rem;">💾 Desar Paraula</button>
              </div>
            </form>
          </div>

          <div style="font-weight: 700; color: var(--text-main); margin-bottom: 0.6rem;">
            Llista de paraules de l'escola (${customList.length}):
          </div>

          <div class="teacher-vocab-items" id="teacher-vocab-list">
            ${itemsHtml}
          </div>

          </div>

          <div class="modal-actions modal-footer-pinned">
            <button class="btn-primary" onclick="App.closeModal()">
              Tanca l'Espai Docent ✖️
            </button>
          </div>
        </div>
      </div>
    `;
  },

  toggleCustomWordForm(forceState) {
    const wrap = document.getElementById("teacher-form-wrap");
    if (!wrap) return;
    const shouldShow = (typeof forceState === "boolean") ? forceState : (wrap.style.display === "none");
    wrap.style.display = shouldShow ? "block" : "none";
    if (shouldShow) {
      document.getElementById("teacher-form-title").textContent = "➕ Afegir nova paraula o espai";
      document.getElementById("custom-word-id").value = "";
      document.getElementById("c-ca").value = "";
      document.getElementById("c-icon").value = "🏫";
      document.getElementById("c-es").value = "";
      document.getElementById("c-fr").value = "";
      document.getElementById("c-en").value = "";
      document.getElementById("c-ar").value = "";
      document.getElementById("c-uk").value = "";
      document.getElementById("c-zh").value = "";
      document.getElementById("c-ro").value = "";
      document.getElementById("c-ur").value = "";
      document.getElementById("c-frase-ca").value = "";
      document.getElementById("c-frase-bridge").value = "";
      document.getElementById("c-ca").focus();
    }
  },

  setFormEmoji(emoji) {
    const input = document.getElementById("c-icon");
    if (input) {
      input.value = emoji;
    }
  },

  openEditCustomWord(id) {
    const item = (this.state.customVocabulary || []).find(w => w.id === id);
    if (!item) return;

    this.toggleCustomWordForm(true);
    document.getElementById("teacher-form-title").textContent = "✏️ Edita paraula o espai";
    document.getElementById("custom-word-id").value = item.id;
    document.getElementById("c-ca").value = item.ca || "";
    document.getElementById("c-cat").value = item.categoria || "centre";
    document.getElementById("c-icon").value = item.icon || "🏫";
    document.getElementById("c-es").value = item.es || "";
    document.getElementById("c-fr").value = item.fr || "";
    document.getElementById("c-en").value = item.en || "";
    document.getElementById("c-ar").value = item.ar || "";
    document.getElementById("c-uk").value = item.uk || "";
    document.getElementById("c-zh").value = item.zh || "";
    document.getElementById("c-ro").value = item.ro || "";
    document.getElementById("c-ur").value = item.ur || "";
    document.getElementById("c-frase-ca").value = item.frase_model ? (item.frase_model.ca || "") : "";
    document.getElementById("c-frase-bridge").value = item.frase_model ? (item.frase_model.es || item.frase_model[this.state.bridgeLang] || "") : "";
  },

  handleSaveCustomWord(e) {
    e.preventDefault();
    const id = document.getElementById("custom-word-id").value.trim();
    const ca = document.getElementById("c-ca").value.trim();
    if (!ca) return;

    const categoria = document.getElementById("c-cat").value;
    const icon = document.getElementById("c-icon").value.trim() || "🏫";
    const es = document.getElementById("c-es").value.trim() || ca;
    const fr = document.getElementById("c-fr").value.trim() || es;
    const en = document.getElementById("c-en").value.trim() || es;
    const ar = document.getElementById("c-ar").value.trim() || es;
    const uk = document.getElementById("c-uk").value.trim() || es;
    const zh = document.getElementById("c-zh").value.trim() || es;
    const ro = (document.getElementById("c-ro") && document.getElementById("c-ro").value.trim()) || es;
    const ur = (document.getElementById("c-ur") && document.getElementById("c-ur").value.trim()) || es;

    const fraseCa = document.getElementById("c-frase-ca").value.trim();
    const fraseBridge = document.getElementById("c-frase-bridge").value.trim();

    const wordObj = {
      id: id || ("cust_" + Date.now() + "_" + Math.random().toString(36).substr(2, 4)),
      categoria: categoria,
      icon: icon,
      ca: ca,
      es: es,
      fr: fr,
      en: en,
      ar: ar,
      uk: uk,
      zh: zh,
      ro: ro,
      ur: ur,
      frase_model: {
        ca: fraseCa || ca,
        es: fraseBridge || es,
        fr: fraseBridge || fr,
        en: fraseBridge || en,
        ar: fraseBridge || ar,
        uk: fraseBridge || uk,
        zh: fraseBridge || zh,
        ro: fraseBridge || ro,
        ur: fraseBridge || ur
      },
      isCustom: true
    };

    if (id) {
      const idx = this.state.customVocabulary.findIndex(w => w.id === id);
      if (idx >= 0) {
        this.state.customVocabulary[idx] = wordObj;
      } else {
        this.state.customVocabulary.push(wordObj);
      }
    } else {
      this.state.customVocabulary.push(wordObj);
    }

    this.saveCustomVocabulary();
    this.showTeacherPanel();

    if (this.state.currentCategory) {
      this.renderCategoryContent();
    } else if (this.state.studentName) {
      this.renderCategoriesView();
    }
  },

  deleteCustomWord(id) {
    if (!confirm("Vols eliminar aquesta paraula personalitzada?")) return;
    this.state.customVocabulary = (this.state.customVocabulary || []).filter(w => w.id !== id);
    this.saveCustomVocabulary();
    this.showTeacherPanel();

    if (this.state.currentCategory) {
      this.renderCategoryContent();
    } else if (this.state.studentName) {
      this.renderCategoriesView();
    }
  },

  clearAllCustomVocabulary() {
    if (!confirm("Segur que vols esborrar TOTES les paraules personalitzades de l'escola? Aquesta acció no es pot desfer.")) return;
    this.state.customVocabulary = [];
    this.saveCustomVocabulary();
    this.showTeacherPanel();

    if (this.state.currentCategory) {
      this.renderCategoryContent();
    } else if (this.state.studentName) {
      this.renderCategoriesView();
    }
  },

  exportCustomVocabularyJSON() {
    const data = this.state.customVocabulary || [];
    if (!data.length) {
      alert("Encara no hi ha cap paraula personalitzada per exportar. Afegeix-ne una primer!");
      return;
    }
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `vocabulari_escola_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  },

  handleImportJSON(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target.result);
        if (!Array.isArray(imported)) {
          alert("El fitxer no conté un format de vocabulari vàlid (ha de ser una llista JSON).");
          return;
        }

        const validItems = imported.filter(item => item && typeof item.ca === "string" && typeof item.categoria === "string");
        if (!validItems.length) {
          alert("No s'han trobat elements de vocabulari vàlids al fitxer.");
          return;
        }

        // Fusió amb les dades existents
        const current = this.state.customVocabulary || [];
        validItems.forEach(newItem => {
          if (!newItem.id) {
            newItem.id = "cust_" + Date.now() + "_" + Math.random().toString(36).substr(2, 4);
          }
          newItem.isCustom = true;
          const idx = current.findIndex(w => w.id === newItem.id);
          if (idx >= 0) {
            current[idx] = newItem;
          } else {
            current.push(newItem);
          }
        });

        this.state.customVocabulary = current;
        this.saveCustomVocabulary();
        this.showTeacherPanel();

        if (this.state.currentCategory) {
          this.renderCategoryContent();
        } else if (this.state.studentName) {
          this.renderCategoriesView();
        }

        alert(`S'han importat correctament ${validItems.length} paraules de l'escola!`);
      } catch (err) {
        console.error("Error analitzant el fitxer JSON:", err);
        alert("Error en llegir el fitxer JSON: Comprova que el fitxer sigui vàlid.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  },

  // --- HISTORIAL DE VERSIONS I ACTUALITZACIONS PWA ---
  showChangelogModal() {
    this.showGuideModal("versions");
  },

  async checkAppUpdates() {
    const statusText = document.getElementById("update-status-text");
    const actionsBox = document.getElementById("update-check-actions");
    const currentVer = typeof APP_VERSION !== "undefined" ? APP_VERSION : "2.9";

    if (!statusText || !actionsBox) return;

    if (window.location.protocol === "file:") {
      statusText.innerHTML = `ℹ️ Estàs executant l'app en local (<code>file://</code>). Versió actual: <strong>v${this.escapeHTML(currentVer)}</strong>.`;
      return;
    }

    statusText.textContent = "⏳ Comprovant connexió i última versió publicada...";

    try {
      let swUpdatePending = false;
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update();
          if (reg.waiting || reg.installing) {
            swUpdatePending = true;
          }
        }
      }

      const resp = await fetch(`./version.json?t=${Date.now()}`, { cache: "no-store" });
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      const remote = await resp.json();
      const remoteVer = remote && remote.version ? String(remote.version) : currentVer;

      if (remoteVer !== currentVer || swUpdatePending) {
        statusText.innerHTML = `🚀 <strong>Nova versió disponible: v${this.escapeHTML(remoteVer)}</strong> (actual: v${this.escapeHTML(currentVer)}).`;
        actionsBox.innerHTML = `
          <button class="btn-primary" onclick="App.applyAppUpdate()">
            ⬇️ Actualitzar ara
          </button>
        `;
      } else {
        statusText.innerHTML = `✅ <strong>Tens l'última versió instal·lada (v${this.escapeHTML(currentVer)})</strong>.`;
        actionsBox.innerHTML = `
          <button class="btn-secondary" onclick="App.checkAppUpdates()">
            🔄 Tornar a comprovar
          </button>
        `;
      }
    } catch (err) {
      statusText.innerHTML = `📡 No s'ha pogut comprovar en línia (sense connexió o entorn local). L'app continua funcionant 100% offline.`;
    }
  },

  async applyAppUpdate() {
    const statusText = document.getElementById("update-status-text");
    if (statusText) {
      statusText.textContent = "⏳ Descarregant la nova versió i netejant la memòria cau...";
    }

    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && reg.waiting) {
          reg.waiting.postMessage({ type: "SKIP_WAITING" });
        }
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
    } catch (e) {
      console.warn("Avís en actualitzar cau:", e);
    }

    window.location.reload();
  }
};

/**
 * Gestor de Tema (Mode Fosc / Clar)
 * Per defecte utilitza la preferència del sistema/dispositiu (prefers-color-scheme).
 * Permet a l'usuari commutar manualment i desa la preferència a localStorage.
 */
const ThemeManager = {
  init() {
    const saved = localStorage.getItem("acollida_theme");
    if (saved === "dark" || saved === "light") {
      this.applyTheme(saved, false);
    } else {
      const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      this.applyTheme(prefersDark ? "dark" : "light", false);
    }

    // Escoltar canvis dinàmics del sistema operatiu si l'usuari no ha forçat un tema manual
    try {
      if (window.matchMedia) {
        window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
          if (!localStorage.getItem("acollida_theme")) {
            this.applyTheme(e.matches ? "dark" : "light", false);
          }
        });
      }
    } catch (err) {
      console.warn("matchMedia listener no suportat:", err);
    }
  },

  applyTheme(theme, save = true) {
    document.documentElement.setAttribute("data-theme", theme);
    if (save) {
      localStorage.setItem("acollida_theme", theme);
    }
    this.updateIcon(theme);
  },

  toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") || 
      (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    this.applyTheme(next, true);
  },

  updateIcon(theme) {
    const btn = document.getElementById("theme-toggle-btn");
    if (btn) {
      btn.textContent = theme === "dark" ? "☀️" : "🌙";
      const titleText = theme === "dark" ? "Activar mode clar" : "Activar mode fosc";
      btn.setAttribute("title", titleText);
      btn.setAttribute("aria-label", titleText);
    }
  }
};

// Inicialització en carregar la pàgina
window.addEventListener("DOMContentLoaded", () => {
  ThemeManager.init();
  App.init();
});

