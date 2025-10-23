let translations = {};
const API_BASE = `http://${BASE_URL}/api`; // Shared API base

/**
 * Gets a translated string for a given key.
 * @param {string} key The key to translate.
 * @returns {string} The translated string or the key itself if not found.
 */
function t(key) {
    return translations[key] || key;
}

/**
 * Fetches the language JSON file and updates the UI.
 * @param {string} lang The language to load (e.g., 'ar', 'fr').
 */
async function loadTranslations(lang) {
    try {
        const response = await fetch(`../locales/${lang}.json`);
        if (!response.ok) {
            console.error(`Failed to load language file for ${lang}: ${response.status} ${response.statusText}`);
            throw new Error(`Language file for ${lang} not found`);
        }
        translations = await response.json();
        console.log(`Translations loaded successfully for ${lang}`);
        updateUI(lang);
    } catch (error) {
        console.error('Could not load translations:', error);
        if (lang !== 'ar') {
            console.log('Falling back to Arabic.');
            await loadTranslations('ar');
        } else {
            console.error('Fallback to Arabic failed. Using empty translations.');
            translations = {};
            updateUI(lang);
        }
    }
}

/**
 * Updates all text elements on the page with the 'data-translate' attribute.
 * @param {string} lang The current language.
 */
function updateUI(lang) {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

    document.querySelectorAll('[data-translate]').forEach(element => {
        const key = element.getAttribute('data-translate');
        const translatedText = t(key);
        if (translatedText) {
            element.textContent = translatedText;
        }
    });
}

/**
 * Changes the current language, saves the preference, and reloads translations.
 * @param {string} lang The new language to switch to.
 */
function changeLanguage(lang) {
    localStorage.setItem('lang', lang);
    loadTranslations(lang);
}

/**
 * Initializes the page by loading the saved or default language.
 * @returns {Promise<boolean>} Resolves to true when translations are loaded.
 */
async function initializePage() {
    const savedLang = localStorage.getItem('lang') || 'ar';
    await loadTranslations(savedLang);
    return true;
}