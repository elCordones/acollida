/**
 * Registre modular de paquets de dades per a Aula d'Acollida Digital.
 * Permet afegir nous fitxers de dades (p. ex. data-fase2.js, data-eso.js)
 * sense modificar el nucli js/data.js ni js/app.js.
 */

window.ACOLLIDA_PACKS = window.ACOLLIDA_PACKS || {
  categories: [],
  vocabulary: [],
  loadedPacks: []
};

window.registerAcollidaPack = function(pack) {
  if (!pack || typeof pack !== "object") return;
  if (pack.id && !window.ACOLLIDA_PACKS.loadedPacks.includes(pack.id)) {
    window.ACOLLIDA_PACKS.loadedPacks.push(pack.id);
  }
  if (Array.isArray(pack.categories)) {
    pack.categories.forEach(cat => {
      if (cat && cat.id && !window.ACOLLIDA_PACKS.categories.some(c => c.id === cat.id)) {
        window.ACOLLIDA_PACKS.categories.push(cat);
      }
    });
  }
  if (Array.isArray(pack.vocabulary)) {
    pack.vocabulary.forEach(word => {
      if (word && word.id && !window.ACOLLIDA_PACKS.vocabulary.some(w => w.id === word.id)) {
        window.ACOLLIDA_PACKS.vocabulary.push(word);
      }
    });
  }
};
