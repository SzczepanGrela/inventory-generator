// Cookie Helpers for User Preferences
function setCookie(name, value, days = 365) {
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)};expires=${expires};path=/;SameSite=Lax`;
}

function getCookie(name) {
  const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
}

// Application State - Local First
let appState = {
  attributes: [],
  products: [],
  nextProductId: 1,
  editingProductId: null,
  editingAttributeIndex: null,
  isEdited: getCookie('inventory_is_edited') === 'true',
  currentLanguage: getCookie('inventory_lang') || 'en',
  translations: {},
  currentTheme: getCookie('inventory_theme') || 'light',
  currentExportFormat: null,
  apiBase: window.location.origin
};

function markAsEdited(state = true) {
  if (appState.corruptedCache) return; // Do not persist edited preference cookie during temporary recovery session
  appState.isEdited = state;
  setCookie('inventory_is_edited', state ? 'true' : 'false');
}

// DOM Elements
const elements = {
  htmlElement: document.documentElement,
  dynamicFieldsContainer: document.getElementById('dynamic-fields-container'),
  productForm: document.getElementById('product-form'),
  formTitle: document.getElementById('form-title'),
  submitProductBtn: document.getElementById('submit-product-btn'),
  
  // Product Modal elements
  openProductModalBtn: document.getElementById('open-product-modal-btn'),
  productModal: document.getElementById('product-modal'),
  closeProductModalBtn: document.getElementById('close-product-modal-btn'),
  cancelProductBtn: document.getElementById('cancel-product-btn'),
  submitProductText: document.getElementById('submit-product-text'),
  productModalIcon: document.getElementById('product-modal-icon'),
  
  inventoryTableContainer: document.getElementById('inventory-table-container'),
  inventoryMainTable: document.getElementById('inventory-main-table'),
  inventoryThead: document.getElementById('inventory-thead'),
  inventoryTbody: document.getElementById('inventory-tbody'),
  emptyState: document.getElementById('empty-state'),
  emptyAddProductBtn: document.getElementById('empty-add-product-btn'),
  emptyImportJsonBtn: document.getElementById('empty-import-json-btn'),
  productCountBadge: document.getElementById('product-count-badge'),
  
  attributesPanel: document.getElementById('attributes-panel'),
  attributesListBody: document.getElementById('attributes-list-body'),
  
  // New Layout & Modals
  exportDropdownBtn: document.getElementById('export-dropdown-btn'),
  exportDropdownMenu: document.getElementById('export-dropdown-menu'),
  settingsModalTriggerBtn: document.getElementById('settings-modal-trigger-btn'),
  settingsModal: document.getElementById('settings-modal'),
  closeSettingsModalBtn: document.getElementById('close-settings-modal-btn'),
  
  // New Attribute Inputs
  newAttrName: document.getElementById('new-attr-name'),
  newAttrType: document.getElementById('new-attr-type'),
  newAttrEnumGroup: document.getElementById('enum-values-group'),
  newAttrEnum: document.getElementById('new-attr-enum'),
  newAttrWidth: document.getElementById('new-attr-width'),
  newAttrEmpty: document.getElementById('new-attr-empty'),
  newAttrBold: document.getElementById('new-attr-bold'),
  newAttrItalic: document.getElementById('new-attr-italic'),
  newAttrUnderline: document.getElementById('new-attr-underline'),
  addAttributeBtn: document.getElementById('add-attribute-btn'),
  
  // Actions
  saveAttributesBtn: document.getElementById('save-attributes-btn'),
  resetAttributesBtn: document.getElementById('reset-attributes-btn'),
  clearAllBtn: document.getElementById('clear-all-btn'),
  exportDocxBtn: document.getElementById('export-docx-btn'),
  exportCsvBtn: document.getElementById('export-csv-btn'),
  exportHtmlBtn: document.getElementById('export-html-btn'),
  
  // JSON Backup Actions
  exportJsonBtn: document.getElementById('export-json-btn'),
  importJsonTriggerBtn: document.getElementById('import-json-trigger-btn'),
  importJsonFile: document.getElementById('import-json-file'),
  
  // Translation Switches
  langPlBtn: document.getElementById('lang-pl-btn'),
  langEnBtn: document.getElementById('lang-en-btn'),
  
  // Theme Switches
  themeToggleBtn: document.getElementById('theme-toggle-btn'),
  
  // Modal Preview Elements
  previewModal: document.getElementById('preview-modal'),
  documentPreviewContainer: document.getElementById('document-preview-container'),
  closeModalBtn: document.getElementById('close-modal-btn'),
  modalCloseBtn: document.getElementById('modal-close-btn'),
  modalDownloadBtn: document.getElementById('modal-download-btn'),
  toastContainer: document.getElementById('toast-container'),

  // Cache Recovery Modal & Banner
  recoveryModal: document.getElementById('recovery-modal'),
  recoveryDownloadBtn: document.getElementById('recovery-download-btn'),
  recoveryResetBtn: document.getElementById('recovery-reset-btn'),
  recoveryDismissBtn: document.getElementById('recovery-dismiss-btn'),
  recoveryErrorMessage: document.getElementById('recovery-error-message'),
  recoveryBanner: document.getElementById('recovery-banner'),
  reopenRecoveryBtn: document.getElementById('reopen-recovery-btn')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', async () => {
  setTheme(appState.currentTheme);
  setupEventListeners();
  // Load locale strings first so translations are available for UI/toasts
  await loadTranslations(appState.currentLanguage);
  // IC04-1: Inspect and validate existing cache BEFORE any default persistence can run
  await loadLocalData();
  translatePage();
  updateLangUI();
});

// Modal Accessibility & Focus Management
let activeModal = null;
let lastFocusedElement = null;

function openModal(modalEl) {
  if (!modalEl) return;
  lastFocusedElement = document.activeElement;
  activeModal = modalEl;
  modalEl.classList.remove('hide');

  // Move focus to first interactive element inside modal
  requestAnimationFrame(() => {
    const focusable = modalEl.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (focusable.length > 0) {
      focusable[0].focus();
    }
  });
}

function closeModal(modalEl) {
  if (!modalEl) return;
  modalEl.classList.add('hide');
  if (activeModal === modalEl) {
    activeModal = null;
  }
  if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
    lastFocusedElement.focus();
    lastFocusedElement = null;
  }
}

function closeProductModal() {
  closeModal(elements.productModal);
  exitEditMode();
}

// Setup Event Listeners
function setupEventListeners() {
  document.querySelector('.skip-link').addEventListener('click', (event) => {
    event.preventDefault();
    document.getElementById('inventory-content').focus();
  });

  // Global modal keyboard handling: Escape to close, Tab to trap focus
  document.addEventListener('keydown', (e) => {
    if (!activeModal) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      if (activeModal === elements.productModal) {
        closeProductModal();
      } else if (activeModal === elements.previewModal) {
        closePreviewModal();
      } else if (activeModal === elements.settingsModal) {
        closeModal(elements.settingsModal);
      } else if (activeModal.id === 'confirm-modal') {
        const cancelBtn = document.getElementById('confirm-cancel-btn');
        if (cancelBtn) cancelBtn.click();
      } else {
        closeModal(activeModal);
      }
      return;
    }

    if (e.key === 'Tab') {
      const focusable = Array.from(activeModal.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter(el => el.offsetParent !== null);

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  });

  // Toolbar dropdowns and modals
  elements.exportDropdownBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    elements.exportDropdownMenu.classList.toggle('hide');
    const isExpanded = !elements.exportDropdownMenu.classList.contains('hide');
    elements.exportDropdownBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
  });
  
  document.addEventListener('click', () => {
    elements.exportDropdownMenu.classList.add('hide');
    elements.exportDropdownBtn.setAttribute('aria-expanded', 'false');
  });

  elements.settingsModalTriggerBtn.addEventListener('click', () => {
    openModal(elements.settingsModal);
  });

  elements.closeSettingsModalBtn.addEventListener('click', () => {
    closeModal(elements.settingsModal);
  });

  elements.newAttrType.addEventListener('change', (e) => {
    if (e.target.value === 'Enum') {
      elements.newAttrEnumGroup.classList.remove('hide');
    } else {
      elements.newAttrEnumGroup.classList.add('hide');
    }
  });

  elements.addAttributeBtn.addEventListener('click', addAttributeLocally);

  elements.saveAttributesBtn.addEventListener('click', saveAttributesLocally);
  elements.resetAttributesBtn.addEventListener('click', resetAttributesToDefault);

  elements.productForm.addEventListener('submit', (e) => {
    handleFormSubmit(e);
    closeProductModal();
  });

  elements.openProductModalBtn.addEventListener('click', () => {
    exitEditMode();
    openModal(elements.productModal);
  });

  if (elements.emptyAddProductBtn) {
    elements.emptyAddProductBtn.addEventListener('click', () => {
      exitEditMode();
      openModal(elements.productModal);
    });
  }

  if (elements.emptyImportJsonBtn) {
    elements.emptyImportJsonBtn.addEventListener('click', () => {
      elements.importJsonFile.click();
    });
  }

  elements.closeProductModalBtn.addEventListener('click', closeProductModal);
  elements.cancelProductBtn.addEventListener('click', closeProductModal);

  elements.clearAllBtn.addEventListener('click', clearAllProducts);

  elements.exportDocxBtn.addEventListener('click', () => openPreviewModal('docx'));
  elements.exportCsvBtn.addEventListener('click', () => openPreviewModal('csv'));
  elements.exportHtmlBtn.addEventListener('click', () => openPreviewModal('html'));

  elements.exportJsonBtn.addEventListener('click', exportProjectAsJson);
  elements.importJsonTriggerBtn.addEventListener('click', () => elements.importJsonFile.click());
  elements.importJsonFile.addEventListener('change', importProjectFromJson);

  elements.langPlBtn.addEventListener('click', () => changeLanguage('pl'));
  elements.langEnBtn.addEventListener('click', () => changeLanguage('en'));

  elements.themeToggleBtn.addEventListener('click', toggleTheme);

  elements.closeModalBtn.addEventListener('click', closePreviewModal);
  elements.modalCloseBtn.addEventListener('click', closePreviewModal);
  elements.modalDownloadBtn.addEventListener('click', executeDownload);

  // Recovery modal listeners
  if (elements.recoveryDownloadBtn) {
    elements.recoveryDownloadBtn.addEventListener('click', downloadRecoveryBackup);
  }
  if (elements.recoveryResetBtn) {
    elements.recoveryResetBtn.addEventListener('click', resetCorruptedCacheToDefault);
  }
  if (elements.recoveryDismissBtn) {
    elements.recoveryDismissBtn.addEventListener('click', dismissCacheRecovery);
  }
  if (elements.reopenRecoveryBtn) {
    elements.reopenRecoveryBtn.addEventListener('click', () => {
      showCacheRecoveryModal(appState.corruptedCache?.errorMessage);
    });
  }
}

function showConfirmModal(titleText, messageText, onConfirmCallback) {
  const confirmModal = document.getElementById('confirm-modal');
  const titleEl = document.getElementById('confirm-title');
  const messageEl = document.getElementById('confirm-message');
  const cancelBtn = document.getElementById('confirm-cancel-btn');
  const okBtn = document.getElementById('confirm-ok-btn');
  
  const translatedTitle = getTranslation(titleText) || titleText;
  
  titleEl.textContent = translatedTitle;
  messageEl.textContent = messageText;
  
  openModal(confirmModal);
  
  // Cleanup
  const cleanup = () => {
    closeModal(confirmModal);
    cancelBtn.removeEventListener('click', onCancel);
    okBtn.removeEventListener('click', onOk);
  };
  
  const onCancel = () => {
    cleanup();
  };
  
  const onOk = () => {
    cleanup();
    onConfirmCallback();
  };
  
  cancelBtn.addEventListener('click', onCancel);
  okBtn.addEventListener('click', onOk);
}
// ----------------------------------------------------
// LOCAL-FIRST DATA STORAGE (localStorage)
// ----------------------------------------------------
function showRecoveryBanner() {
  if (elements.recoveryBanner) {
    elements.recoveryBanner.classList.remove('hide');
  }
}

function hideRecoveryBanner() {
  if (elements.recoveryBanner) {
    elements.recoveryBanner.classList.add('hide');
  }
}

function showCacheRecoveryModal(errorMessage) {
  if (!elements.recoveryModal) return;
  if (elements.recoveryErrorMessage) {
    elements.recoveryErrorMessage.textContent = errorMessage || '';
  }
  openModal(elements.recoveryModal);
}

function closeCacheRecoveryModal() {
  if (!elements.recoveryModal) return;
  closeModal(elements.recoveryModal);
}

const PROJECT_STORAGE_KEY = 'inventory_project';
const LEGACY_ATTRIBUTES_KEY = 'inventory_attributes';
const LEGACY_PRODUCTS_KEY = 'inventory_products';

function downloadRecoveryBackup() {
  if (!appState.corruptedCache) return;
  let attrs = null;
  let prods = null;

  const hasAuthoritativeProject = appState.corruptedCache.rawProject !== null && appState.corruptedCache.rawProject !== undefined;

  if (hasAuthoritativeProject) {
    try {
      const parsed = JSON.parse(appState.corruptedCache.rawProject);
      if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.attributes)) {
          attrs = parsed.attributes;
        }
        if (Array.isArray(parsed.products)) {
          prods = parsed.products;
        }
      }
    } catch {}
  } else {
    // Only use legacy keys if authoritative project is absent
    if (appState.corruptedCache.rawAttributes !== null && appState.corruptedCache.rawAttributes !== undefined) {
      try {
        attrs = JSON.parse(appState.corruptedCache.rawAttributes);
      } catch {
        attrs = appState.corruptedCache.rawAttributes;
      }
    }

    if (appState.corruptedCache.rawProducts !== null && appState.corruptedCache.rawProducts !== undefined) {
      try {
        prods = JSON.parse(appState.corruptedCache.rawProducts);
      } catch {
        prods = appState.corruptedCache.rawProducts;
      }
    }
  }

  const recoveryPayload = {
    _recoveryNotice: "Awaryjny zrzut surowych danych z localStorage przed resetem",
    exportedAt: new Date().toISOString(),
    error: appState.corruptedCache.errorMessage,
    attributes: attrs,
    products: prods
  };

  if (hasAuthoritativeProject) {
    recoveryPayload.rawProject = appState.corruptedCache.rawProject;
    recoveryPayload.rawAuthoritativeProject = appState.corruptedCache.rawProject;
  } else {
    if (appState.corruptedCache.rawAttributes !== null && appState.corruptedCache.rawAttributes !== undefined) {
      recoveryPayload.rawAttributes = appState.corruptedCache.rawAttributes;
    }
    if (appState.corruptedCache.rawProducts !== null && appState.corruptedCache.rawProducts !== undefined) {
      recoveryPayload.rawProducts = appState.corruptedCache.rawProducts;
    }
  }

  const blob = new Blob([JSON.stringify(recoveryPayload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `inventory_recovery_backup_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(getTranslation('toast_recovery_download_success') || 'Pobrano kopię awaryjną.', 'success');
}

async function resetCorruptedCacheToDefault() {
  try {
    const res = await fetch(`${appState.apiBase}/api/attributes/default/${appState.currentLanguage}`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const defaultAttrs = await res.json();
    const sanitized = sanitizeProjectData({ attributes: defaultAttrs, products: [] });

    // IC05-1 & IC05F-1: Durable commit - must succeed before clearing recovery state or in-memory project!
    persistProject(sanitized.attributes, [], { force: true });

    // Commit application state only after durable storage success
    appState.attributes = sanitized.attributes;
    appState.products = [];
    appState.nextProductId = 1;
    appState.corruptedCache = null;
    hideRecoveryBanner();
    renderUI();
    closeCacheRecoveryModal();
    showToast(getTranslation('toast_defaults_restored') || 'Zresetowano dane do domyślnego szablonu.', 'info');
  } catch (err) {
    console.error('Failed to reset default template:', err);
    // IC04-1, IC05-1, IC05F-1: Preserve corruptedCache and do NOT dismiss recovery modal if fetch or storage failed!
    if (err && (err.name === 'QuotaExceededError' || err.code === 22)) {
      handleStorageError(err);
    } else {
      showToast(getTranslation('toast_reset_failed') || 'Błąd pobierania szablonu domyślnego. Dane nie zostały zresetowane.', 'error');
    }
  }
}

function dismissCacheRecovery() {
  closeCacheRecoveryModal();
  showRecoveryBanner();
  showToast(getTranslation('toast_temporary_session') || 'Kontynuujesz w trybie tymczasowym (pamięć lokalna pozostaje zabezpieczona).', 'warning');
}

async function loadLocalData() {
  try {
    const rawProject = localStorage.getItem(PROJECT_STORAGE_KEY);
    const legacyAttrs = localStorage.getItem(LEGACY_ATTRIBUTES_KEY);
    const legacyProds = localStorage.getItem(LEGACY_PRODUCTS_KEY);

    let loadedSuccessfully = false;
    let corruptedDetected = false;
    let corruptionMessage = '';

    // IC05F-1: Distinguish presence vs absence of authoritative versioned project
    if (rawProject !== null) {
      // Authoritative project exists. Must not silently choose stale legacy data on failure!
      try {
        let envelope;
        try {
          envelope = JSON.parse(rawProject);
        } catch {
          throw new Error('Uszkodzony format JSON w pamięci podręcznej.');
        }
        if (!envelope || typeof envelope !== 'object' || !Array.isArray(envelope.attributes) || !Array.isArray(envelope.products)) {
          throw new Error('Nieprawidłowa struktura projektu w pamięci podręcznej.');
        }
        const sanitized = sanitizeProjectData({
          attributes: envelope.attributes,
          products: envelope.products
        });
        appState.attributes = sanitized.attributes;
        appState.products = sanitized.products;
        if (appState.products.length > 0) {
          const maxId = Math.max(...appState.products.map(p => p.id || 0));
          appState.nextProductId = maxId + 1;
        } else {
          appState.nextProductId = 1;
        }
        loadedSuccessfully = true;
        // Clean up lingering legacy keys if any existed
        try {
          localStorage.removeItem(LEGACY_ATTRIBUTES_KEY);
          localStorage.removeItem(LEGACY_PRODUCTS_KEY);
        } catch {}
      } catch (cacheErr) {
        corruptedDetected = true;
        corruptionMessage = cacheErr.message || 'Błąd walidacji danych w pamięci podręcznej.';
        console.warn('Projekt jest uszkodzony lub niezgodny:', cacheErr);

        appState.corruptedCache = {
          rawProject: rawProject,
          rawAttributes: null,
          rawProducts: null,
          errorMessage: corruptionMessage
        };

        showToast(
          getTranslation('toast_cache_corrupted') || 'Wykryto problem z danymi w pamięci podręcznej. Twoje surowe dane zostały zabezpieczone przed nadpisaniem.',
          'error'
        );
        showCacheRecoveryModal(corruptionMessage);
        showRecoveryBanner();
      }
    } else if (legacyAttrs !== null || legacyProds !== null) {
      // Authoritative project is absent, but legacy keys exist. Attempt migration.
      try {
        const rawParsedAttributes = legacyAttrs ? JSON.parse(legacyAttrs) : null;
        const rawParsedProducts = legacyProds ? JSON.parse(legacyProds) : [];
        if (!rawParsedAttributes) {
          throw new Error('Brak zdefiniowanych atrybutów w projekcie.');
        }
        const sanitized = sanitizeProjectData({
          attributes: rawParsedAttributes,
          products: rawParsedProducts
        });
        appState.attributes = sanitized.attributes;
        appState.products = sanitized.products;
        if (appState.products.length > 0) {
          const maxId = Math.max(...appState.products.map(p => p.id || 0));
          appState.nextProductId = maxId + 1;
        } else {
          appState.nextProductId = 1;
        }
        loadedSuccessfully = true;

        // Migrate to versioned project envelope.
        // If migration write fails, retain complete original legacy data.
        try {
          persistProject(sanitized.attributes, sanitized.products);
        } catch (migErr) {
          console.warn('Migracja legacy danych nie powiodła się (dane legacy zachowane):', migErr);
        }
      } catch (legacyErr) {
        corruptedDetected = true;
        corruptionMessage = legacyErr.message || 'Błąd walidacji danych w pamięci podręcznej.';
        console.warn('Lokalny cache legacy jest uszkodzony:', legacyErr);

        appState.corruptedCache = {
          rawProject: null,
          rawAttributes: legacyAttrs,
          rawProducts: legacyProds,
          errorMessage: corruptionMessage
        };

        showToast(
          getTranslation('toast_cache_corrupted') || 'Wykryto problem z danymi w pamięci podręcznej. Twoje surowe dane zostały zabezpieczone przed nadpisaniem.',
          'error'
        );
        showCacheRecoveryModal(corruptionMessage);
        showRecoveryBanner();
      }
    }

    if (!loadedSuccessfully) {
      if (!corruptedDetected) {
        // Genuine first-time visit: fetch default template and persist
        try {
          const res = await fetch(`${appState.apiBase}/api/attributes/default/${appState.currentLanguage}`);
          if (res.ok) {
            const defaultAttrs = await res.json();
            const sanitized = sanitizeProjectData({ attributes: defaultAttrs, products: [] });
            appState.attributes = sanitized.attributes;
            appState.products = [];
            appState.nextProductId = 1;
            persistProject(appState.attributes, appState.products);
          }
        } catch (fetchErr) {
          console.error('Failed to load default attributes on first run:', fetchErr);
        }
      } else {
        // Corrupted cache was detected: provide in-memory fallback template without touching localStorage
        try {
          const res = await fetch(`${appState.apiBase}/api/attributes/default/${appState.currentLanguage}`);
          if (res.ok) {
            const defaultAttrs = await res.json();
            appState.attributes = defaultAttrs;
          } else {
            appState.attributes = [];
          }
        } catch {
          appState.attributes = [];
        }
        appState.products = [];
        appState.nextProductId = 1;
      }
    }

    renderUI();
  } catch (error) {
    console.error('Local data load error:', error);
  }
}

function handleStorageError(err) {
  console.error('Storage error:', err);
  if (err && (err.name === 'QuotaExceededError' || err.code === 22)) {
    showToast(getTranslation('toast_storage_full'), 'error');
  } else {
    showToast(`${getTranslation('toast_storage_error') || 'Błąd zapisu'}: ${err?.message || ''}`, 'error');
  }
}

function persistProject(attributes, products, { force = false } = {}) {
  if (appState.corruptedCache && !force) {
    // IC04-1: Centralized recovery guard - do NOT overwrite preserved raw cache during temporary session!
    return false;
  }

  const projectEnvelope = {
    version: 1,
    attributes: attributes,
    products: products
  };
  const serialized = JSON.stringify(projectEnvelope);

  // IC05F-1: Single authoritative versioned project commit point.
  // One atomic localStorage.setItem call.
  // If this throws, nothing in storage is modified or deleted.
  localStorage.setItem(PROJECT_STORAGE_KEY, serialized);

  // Once inventory_project commits successfully, remove legacy keys so no stale split data lingers.
  try {
    localStorage.removeItem(LEGACY_ATTRIBUTES_KEY);
    localStorage.removeItem(LEGACY_PRODUCTS_KEY);
  } catch {}

  return true;
}

function saveAttributesToLocalStorage(force = false) {
  try {
    persistProject(appState.attributes, appState.products, { force });
  } catch (err) {
    handleStorageError(err);
  }
}

function saveProductsToLocalStorage(force = false) {
  try {
    persistProject(appState.attributes, appState.products, { force });
  } catch (err) {
    handleStorageError(err);
  }
}

// ----------------------------------------------------
// TRANSLATION ENGINE (i18n)
// ----------------------------------------------------
async function loadTranslations(lang) {
  try {
    const response = await fetch(`${appState.apiBase}/locales/${lang}.json`);
    if (!response.ok) throw new Error(`Could not load translations for: ${lang}`);
    appState.translations = await response.json();
    appState.currentLanguage = lang;
    setCookie('inventory_lang', lang);
  } catch (error) {
    console.error('i18n loadTranslations error:', error);
  }
}

async function loadLanguage(lang) {
  try {
    await loadTranslations(lang);
    
    // IC04-1: Only save default attributes on genuine first-time visit when no cache exists and not in recovery
    if (!appState.isEdited && !appState.corruptedCache &&
        localStorage.getItem(PROJECT_STORAGE_KEY) === null &&
        localStorage.getItem(LEGACY_ATTRIBUTES_KEY) === null) {
      try {
        const attrRes = await fetch(`${appState.apiBase}/api/attributes/default/${lang}`);
        if (attrRes.ok) {
          appState.attributes = await attrRes.json();
          persistProject(appState.attributes, appState.products);
        }
      } catch (err) {
        console.error('Failed to load localized defaults:', err);
      }
    }

    translatePage();
    updateLangUI();
  } catch (error) {
    console.error('i18n error:', error);
  }
}

function translatePage() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    const translation = appState.translations[key];
    if (translation) {
      if (el.tagName === 'INPUT' && el.type === 'text') {
        el.placeholder = translation;
      } else if (el.hasAttribute('data-i18n-html')) {
        el.innerHTML = translation;
      } else {
        el.innerText = translation;
      }
    }
  });

  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    const key = el.getAttribute('data-i18n-aria');
    const translation = appState.translations[key];
    if (translation) {
      el.setAttribute('aria-label', translation);
    }
  });

  if (appState.attributes.length > 0) {
    renderUI();
  }
}

function getTranslation(key) {
  return appState.translations[key] || key;
}

function changeLanguage(lang) {
  if (appState.currentLanguage === lang) return;
  loadLanguage(lang);
}

function updateLangUI() {
  if (appState.currentLanguage === 'pl') {
    elements.langPlBtn.classList.add('active');
    elements.langEnBtn.classList.remove('active');
  } else {
    elements.langEnBtn.classList.add('active');
    elements.langPlBtn.classList.remove('active');
  }
}

function getLocalizedProductBadge(count) {
  if (appState.currentLanguage === 'pl') {
    if (count === 1) return `1 ${getTranslation('items_badge_one')}`;
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
      return `${count} ${getTranslation('items_badge_few')}`;
    }
    return `${count} ${getTranslation('items_badge_many')}`;
  } else {
    if (count === 1) return `1 item`;
    return `${count} items`;
  }
}

// ----------------------------------------------------
// THEME SWITCHER
// ----------------------------------------------------
function toggleTheme() {
  const newTheme = appState.currentTheme === 'light' ? 'dark' : 'light';
  setTheme(newTheme);
}

function setTheme(theme) {
  appState.currentTheme = theme;
  elements.htmlElement.setAttribute('data-theme', theme);
  setCookie('inventory_theme', theme);
}

// ----------------------------------------------------
// UI RENDERING
// ----------------------------------------------------
function renderUI() {
  renderDynamicForm();
  renderInventoryTable();
  renderAttributesSettings();
}

function renderDynamicForm() {
  elements.dynamicFieldsContainer.innerHTML = '';
  
  appState.attributes.forEach(attr => {
    const formGroup = document.createElement('div');
    formGroup.className = 'form-group';

    const label = document.createElement('label');
    label.setAttribute('for', `field-${attr.name}`);
    label.innerText = attr.name;
    formGroup.appendChild(label);

    const isRequired = !attr.canBeEmpty ? 'required' : '';
    let input;

    if (attr.type === 'Enum') {
      input = document.createElement('select');
      input.id = `field-${attr.name}`;
      if (attr.canBeEmpty) {
        const emptyOption = document.createElement('option');
        emptyOption.value = '';
        emptyOption.innerText = getTranslation('opt_choose');
        input.appendChild(emptyOption);
      }
      (attr.enumValues || []).forEach(val => {
        const option = document.createElement('option');
        option.value = val.trim();
        option.innerText = val.trim();
        input.appendChild(option);
      });
    } else if (attr.type === 'Bool') {
      const checkboxWrap = document.createElement('div');
      checkboxWrap.className = 'checkbox-wrapper';
      
      input = document.createElement('input');
      input.type = 'checkbox';
      input.id = `field-${attr.name}`;
      
      const checkLabel = document.createElement('label');
      checkLabel.setAttribute('for', `field-${attr.name}`);
      checkLabel.innerText = getTranslation('opt_yes');
      
      checkboxWrap.appendChild(input);
      checkboxWrap.appendChild(checkLabel);
      formGroup.appendChild(checkboxWrap);
      elements.dynamicFieldsContainer.appendChild(formGroup);
      return;
    } else {
      input = document.createElement('input');
      input.id = `field-${attr.name}`;
      
      if (attr.type === 'Int') {
        input.type = 'number';
        input.step = '1';
      } else if (attr.type === 'Double') {
        input.type = 'number';
        input.step = '0.01';
      } else if (attr.type === 'DateTime') {
        input.type = 'date';
      } else {
        input.type = 'text';
      }
      
      if (isRequired) input.setAttribute('required', 'true');
    }

    formGroup.appendChild(input);
    elements.dynamicFieldsContainer.appendChild(formGroup);
  });
}

function renderInventoryTable() {
  elements.inventoryThead.innerHTML = '';
  elements.inventoryTbody.innerHTML = '';

  const count = appState.products.length;
  elements.productCountBadge.innerText = getLocalizedProductBadge(count);

  if (count === 0) {
    elements.emptyState.classList.remove('hide');
    elements.inventoryMainTable.classList.add('hide');
    return;
  }

  elements.emptyState.classList.add('hide');
  elements.inventoryMainTable.classList.remove('hide');

  const headerTr = document.createElement('tr');
  
  const idTh = document.createElement('th');
  idTh.innerText = 'ID';
  headerTr.appendChild(idTh);

  appState.attributes.forEach(attr => {
    const th = document.createElement('th');
    th.innerText = attr.name;
    if (isNumericType(attr.type)) {
      th.className = 'text-align-right';
    }
    headerTr.appendChild(th);
  });

  const actionsTh = document.createElement('th');
  actionsTh.innerText = getTranslation('col_action');
  headerTr.appendChild(actionsTh);
  elements.inventoryThead.appendChild(headerTr);

  appState.products.forEach(prod => {
    const tr = document.createElement('tr');
    
    const idTd = document.createElement('td');
    idTd.innerText = prod.id;
    tr.appendChild(idTd);

    appState.attributes.forEach(attr => {
      const td = document.createElement('td');
      const val = prod.attributes ? prod.attributes[attr.name] : null;
      
      if (attr.type === 'Bool') {
        td.innerText = val === true ? getTranslation('opt_yes') : getTranslation('opt_no');
      } else if (attr.type === 'DateTime' && val) {
        td.innerText = new Date(val).toLocaleDateString();
      } else {
        td.innerText = val !== null && val !== undefined ? val : '';
      }

      if (isNumericType(attr.type)) {
        td.className = 'text-align-right';
      }
      if (attr.isBold) {
        td.classList.add('font-bold');
      }
      if (attr.isItalic) {
        td.classList.add('font-italic');
      }
      if (attr.isUnderline) {
        td.classList.add('font-underline');
      }

      tr.appendChild(td);
    });

    const actionsTd = document.createElement('td');
    actionsTd.className = 'row-actions';
    
    const editBtn = document.createElement('button');
    editBtn.className = 'btn-row-action btn-edit-row';
    editBtn.setAttribute('aria-label', `${getTranslation('panel_edit_title')} #${prod.id}`);
    editBtn.innerHTML = '<i class="fa-solid fa-pencil"></i>';
    editBtn.addEventListener('click', () => enterEditMode(prod));
    
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn-row-action btn-delete-row';
    deleteBtn.setAttribute('aria-label', `${getTranslation('confirm_delete_prod')}${prod.id}`);
    deleteBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
    deleteBtn.addEventListener('click', () => deleteProduct(prod.id));

    actionsTd.appendChild(editBtn);
    actionsTd.appendChild(deleteBtn);
    tr.appendChild(actionsTd);

    elements.inventoryTbody.appendChild(tr);
  });
}

function renderAttributesSettings() {
  elements.attributesListBody.innerHTML = '';

  appState.attributes.forEach((attr, idx) => {
    const tr = document.createElement('tr');
    if (appState.editingAttributeIndex === idx) {
      tr.classList.add('row-editing');
    }
    
    const nameTd = document.createElement('td');
    nameTd.textContent = attr.name;
    tr.appendChild(nameTd);

    const typeTd = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = attr.type;
    typeTd.appendChild(badge);
    tr.appendChild(typeTd);

    const emptyTd = document.createElement('td');
    emptyTd.textContent = attr.canBeEmpty ? getTranslation('opt_yes') : getTranslation('opt_no');
    tr.appendChild(emptyTd);

    const widthTd = document.createElement('td');
    widthTd.textContent = attr.columnWidth;
    tr.appendChild(widthTd);

    const boldTd = document.createElement('td');
    const styles = [];
    if (attr.isBold) {
      const strong = document.createElement('strong');
      strong.textContent = 'B';
      styles.push(strong);
    }
    if (attr.isItalic) {
      const em = document.createElement('em');
      em.textContent = 'I';
      styles.push(em);
    }
    if (attr.isUnderline) {
      const u = document.createElement('u');
      u.textContent = 'U';
      styles.push(u);
    }
    if (styles.length > 0) {
      styles.forEach((el, i) => {
        if (i > 0) boldTd.appendChild(document.createTextNode(' '));
        boldTd.appendChild(el);
      });
    } else {
      const muted = document.createElement('span');
      muted.className = 'text-muted';
      muted.textContent = '-';
      boldTd.appendChild(muted);
    }
    tr.appendChild(boldTd);

    const actionTd = document.createElement('td');
    actionTd.className = 'row-actions';

    const editBtn = document.createElement('button');
    editBtn.className = 'btn-row-action btn-edit-row';
    editBtn.setAttribute('aria-label', `${getTranslation('btn_save_changes')} (${attr.name})`);
    editBtn.innerHTML = '<i class="fa-solid fa-pencil"></i>';
    editBtn.addEventListener('click', () => editAttributeLocally(idx));

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn-row-action btn-delete-row';
    deleteBtn.setAttribute('aria-label', `${getTranslation('toast_col_removed')} (${attr.name})`);
    deleteBtn.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
    deleteBtn.addEventListener('click', () => removeAttributeLocally(idx));
    
    actionTd.appendChild(editBtn);
    actionTd.appendChild(deleteBtn);
    tr.appendChild(actionTd);

    elements.attributesListBody.appendChild(tr);
  });
}

function addAttributeLocally() {
  const name = elements.newAttrName.value.trim();
  const type = elements.newAttrType.value;
  const isBold = elements.newAttrBold.checked;
  const isItalic = elements.newAttrItalic ? elements.newAttrItalic.checked : false;
  const isUnderline = elements.newAttrUnderline ? elements.newAttrUnderline.checked : false;
  const canBeEmpty = elements.newAttrEmpty.checked;
  const width = parseInt(elements.newAttrWidth.value) || 800;
  
  let enumValues = [];
  if (type === 'Enum') {
    const rawEnum = elements.newAttrEnum.value.trim();
    if (!rawEnum) {
      showToast(getTranslation('toast_col_enum_req'), 'error');
      return;
    }
    enumValues = rawEnum.split(',').map(s => s.trim()).filter(Boolean);
  }

  if (!name) {
    showToast(getTranslation('toast_col_req'), 'error');
    return;
  }

  const newAttr = { name, type, canBeEmpty, enumValues, columnWidth: width, isBold, isItalic, isUnderline };

  if (appState.editingAttributeIndex !== null) {
    // Edit mode: replace the attribute at the editing index
    const dupIdx = appState.attributes.findIndex((a, i) => i !== appState.editingAttributeIndex && a.name.toLowerCase() === name.toLowerCase());
    if (dupIdx !== -1) {
      showToast(getTranslation('toast_col_exists'), 'error');
      return;
    }
    appState.attributes[appState.editingAttributeIndex] = newAttr;
    appState.editingAttributeIndex = null;
    showToast(getTranslation('toast_col_updated'), 'success');
  } else {
    // Add mode: check for duplicates, then push
    if (appState.attributes.some(a => a.name.toLowerCase() === name.toLowerCase())) {
      showToast(getTranslation('toast_col_exists'), 'error');
      return;
    }
    appState.attributes.push(newAttr);
    showToast(getTranslation('toast_col_added'), 'info');
  }

  clearAttributeForm();
  saveAttributesToLocalStorage();
  markAsEdited();
  renderUI();
}

function editAttributeLocally(index) {
  const attr = appState.attributes[index];
  if (!attr) return;

  appState.editingAttributeIndex = index;

  elements.newAttrName.value = attr.name;
  elements.newAttrType.value = attr.type;
  elements.newAttrEmpty.checked = attr.canBeEmpty;
  elements.newAttrBold.checked = !!attr.isBold;
  if (elements.newAttrItalic) elements.newAttrItalic.checked = !!attr.isItalic;
  if (elements.newAttrUnderline) elements.newAttrUnderline.checked = !!attr.isUnderline;
  elements.newAttrWidth.value = attr.columnWidth;

  if (attr.type === 'Enum') {
    elements.newAttrEnumGroup.classList.remove('hide');
    elements.newAttrEnum.value = (attr.enumValues || []).join(', ');
  } else {
    elements.newAttrEnumGroup.classList.add('hide');
    elements.newAttrEnum.value = '';
  }

  // Update button text to indicate edit mode
  elements.addAttributeBtn.innerHTML = `<i class="fa-solid fa-check"></i> ${getTranslation('btn_save_changes')}`;

  // Expand the settings panel if collapsed
  if (elements.attributesPanel) elements.attributesPanel.classList.remove('collapsed');

  renderAttributesSettings();
}

function cancelAttributeEdit() {
  appState.editingAttributeIndex = null;
  clearAttributeForm();
  renderAttributesSettings();
}

function clearAttributeForm() {
  elements.newAttrName.value = '';
  elements.newAttrEnum.value = '';
  elements.newAttrBold.checked = false;
  if (elements.newAttrItalic) elements.newAttrItalic.checked = false;
  if (elements.newAttrUnderline) elements.newAttrUnderline.checked = false;
  elements.newAttrEmpty.checked = true;
  elements.newAttrWidth.value = '800';
  elements.newAttrEnumGroup.classList.add('hide');
  elements.newAttrType.value = 'String';
  elements.addAttributeBtn.innerHTML = `<i class="fa-solid fa-plus-square"></i> ${getTranslation('btn_add_column')}`;
}

function removeAttributeLocally(index) {
  appState.attributes.splice(index, 1);
  saveAttributesToLocalStorage();
  markAsEdited();
  renderUI();
  showToast(getTranslation('toast_col_removed'), 'info');
}

function resetAttributesToDefault() {
  showConfirmModal('modal_confirm_title', getTranslation('confirm_reset_attr'), async () => {
    const res = await fetch(`${appState.apiBase}/api/attributes/default/${appState.currentLanguage}`);
    if (res.ok) {
      appState.attributes = await res.json();
      saveAttributesToLocalStorage();
      markAsEdited(false);
      renderUI();
      showToast(getTranslation('toast_attr_saved'), 'info');
    }
  });
}

function saveAttributesLocally() {
  saveAttributesToLocalStorage();
  markAsEdited();
  renderUI();
  showToast(getTranslation('toast_attr_saved'), 'success');
}

function handleFormSubmit(e) {
  e.preventDefault();

  const values = {};
  
  for (const attr of appState.attributes) {
    const input = document.getElementById(`field-${attr.name}`);
    if (!input) continue;

    let val = null;
    if (attr.type === 'Bool') {
      val = input.checked;
    } else {
      const rawVal = input.value;
      if (rawVal === '' && attr.canBeEmpty) {
        val = null;
      } else {
        if (attr.type === 'Int') {
          val = parseInt(rawVal);
          if (isNaN(val)) val = 0;
        } else if (attr.type === 'Double') {
          val = parseFloat(rawVal);
          if (isNaN(val)) val = 0.0;
        } else {
          val = rawVal;
        }
      }
    }
    values[attr.name] = val;
  }

  if (appState.editingProductId) {
    const product = appState.products.find(p => p.id === appState.editingProductId);
    if (product) {
      product.attributes = values;
    }
    showToast(getTranslation('toast_prod_updated'), 'success');
  } else {
    const newProduct = {
      id: appState.nextProductId++,
      attributes: values
    };
    appState.products.push(newProduct);
    showToast(getTranslation('toast_prod_added'), 'success');
  }

  saveProductsToLocalStorage();
  markAsEdited();
  exitEditMode();
  renderInventoryTable();
}

function enterEditMode(product) {
  appState.editingProductId = product.id;
  elements.formTitle.innerText = `${getTranslation('panel_edit_title')} #${product.id}`;
  elements.submitProductText.innerText = getTranslation('btn_save_changes');
  elements.productModalIcon.className = 'fa-solid fa-pen-to-square header-icon-blue';

  appState.attributes.forEach(attr => {
    const input = document.getElementById(`field-${attr.name}`);
    if (!input) return;

    const val = product.attributes ? product.attributes[attr.name] : null;
    if (attr.type === 'Bool') {
      input.checked = !!val;
    } else {
      input.value = val !== null && val !== undefined ? val : '';
    }
  });

  openModal(elements.productModal);
}

function exitEditMode() {
  appState.editingProductId = null;
  elements.formTitle.innerText = getTranslation('panel_add_title');
  elements.submitProductText.innerText = getTranslation('btn_add_product');
  elements.productModalIcon.className = 'fa-solid fa-circle-plus header-icon-blue';
  elements.productForm.reset();
}

function deleteProduct(id) {
  showConfirmModal('modal_confirm_title', `${getTranslation('confirm_delete_prod')}${id}?`, () => {
    appState.products = appState.products.filter(p => p.id !== id);
    saveProductsToLocalStorage();
    markAsEdited();
    showToast(`${getTranslation('toast_prod_deleted')}${id}`, 'info');
    renderInventoryTable();
  });
}

function clearAllProducts() {
  showConfirmModal('danger_zone_title', getTranslation('confirm_clear_all'), () => {
    appState.products = [];
    appState.nextProductId = 1;
    saveProductsToLocalStorage();
    markAsEdited();
    showToast(getTranslation('toast_all_cleared'), 'info');
    renderInventoryTable();
    closeModal(elements.settingsModal);
  });
}

// ----------------------------------------------------
// DOCUMENT PREVIEW & STATELESS EXPORT
// ----------------------------------------------------
function openPreviewModal(format) {
  if (appState.products.length === 0) {
    showToast(getTranslation('empty_state_title'), 'error');
    return;
  }
  
  appState.currentExportFormat = format;
  elements.documentPreviewContainer.innerHTML = '';
  
  if (format === 'html') {
    renderHtmlPreview();
  } else if (format === 'csv') {
    renderCsvPreview();
  } else if (format === 'docx') {
    renderDocxPreview();
  }

  openModal(elements.previewModal);
}

function closePreviewModal() {
  closeModal(elements.previewModal);
  appState.currentExportFormat = null;
}

let rateLimitTimer = null;
let exportInProgress = false;

function showRateLimitToast(detail, waitSeconds) {
  if (rateLimitTimer) clearInterval(rateLimitTimer);

  let remaining = waitSeconds;
  const toast = document.createElement('div');
  toast.className = 'toast toast-error';
  toast.id = 'rate-limit-toast';

  const updateMessage = () => {
    toast.textContent = '';
    const icon = document.createElement('i');
    icon.className = 'fa-solid fa-hourglass-half toast-icon';
    const messageSpan = document.createElement('span');
    messageSpan.className = 'toast-message';
    messageSpan.textContent = `${detail} (${getTranslation('toast_rate_limited')}${remaining}s)`;
    toast.appendChild(icon);
    toast.appendChild(messageSpan);
  };

  updateMessage();
  elements.toastContainer.appendChild(toast);

  if (elements.modalDownloadBtn) {
    elements.modalDownloadBtn.disabled = true;
  }

  rateLimitTimer = setInterval(() => {
    remaining--;
    if (remaining <= 0) {
      clearInterval(rateLimitTimer);
      rateLimitTimer = null;
      if (elements.modalDownloadBtn) {
        elements.modalDownloadBtn.disabled = false;
      }
      toast.style.animation = 'toastIn 0.2s cubic-bezier(0.16, 1, 0.3, 1) reverse forwards';
      setTimeout(() => toast.remove(), 200);
    } else {
      updateMessage();
    }
  }, 1000);
}

async function executeDownload() {
  if (!appState.currentExportFormat || exportInProgress || rateLimitTimer) return;

  const format = appState.currentExportFormat;
  exportInProgress = true;
  elements.modalDownloadBtn.disabled = true;
  showToast(getTranslation('toast_export_start'), 'info');

  try {
    const payload = {
      attributes: appState.attributes,
      products: appState.products
    };

    const response = await fetch(`${appState.apiBase}/api/export/${format}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (response.status === 429) {
      const retryAfter = response.headers.get('Retry-After');
      const waitSeconds = parseInt(retryAfter, 10) || 1;
      const problem = await response.json().catch(() => null);
      const detail = problem?.detail || getTranslation('toast_export_rate_limit');
      showRateLimitToast(detail, waitSeconds);
      return;
    }

    if (response.status === 413) {
      showToast(getTranslation('toast_payload_too_large'), 'error');
      return;
    }

    if (!response.ok) {
      const problem = await response.json().catch(() => null);
      throw new Error(problem?.error || problem?.detail || 'Export request failed');
    }

    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = `inventory_${new Date().toISOString().slice(0, 10)}.${format}`;
    a.click();
    
    URL.revokeObjectURL(downloadUrl);
    closePreviewModal();
  } catch (error) {
    showToast(`${getTranslation('toast_export_error')} ${getTranslation('toast_export_retry')}`, 'error');
    console.error(error);
  } finally {
    exportInProgress = false;
    if (!rateLimitTimer) {
      elements.modalDownloadBtn.disabled = false;
    }
  }
}

// 1. DOCX representation (A4 sheet layout)
function renderDocxPreview() {
  const page = document.createElement('div');
  page.className = 'word-page';
  
  const title = document.createElement('h3');
  title.innerText = 'Inventory Report';
  page.appendChild(title);
  
  const table = document.createElement('table');
  
  const colGroup = document.createElement('colgroup');
  const totalWidth = appState.attributes.reduce((sum, a) => sum + a.columnWidth, 0);
  appState.attributes.forEach(attr => {
    const col = document.createElement('col');
    const pct = totalWidth > 0 ? (attr.columnWidth / totalWidth) * 100 : 100 / appState.attributes.length;
    col.style.width = `${pct}%`;
    colGroup.appendChild(col);
  });
  table.appendChild(colGroup);

  const thead = document.createElement('thead');
  const headerTr = document.createElement('tr');
  appState.attributes.forEach(attr => {
    const th = document.createElement('th');
    th.innerText = attr.name;
    headerTr.appendChild(th);
  });
  thead.appendChild(headerTr);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  appState.products.forEach(prod => {
    const tr = document.createElement('tr');
    appState.attributes.forEach(attr => {
      const td = document.createElement('td');
      const val = prod.attributes ? prod.attributes[attr.name] : null;
      
      if (attr.type === 'Bool') {
        td.innerText = val === true ? getTranslation('opt_yes') : getTranslation('opt_no');
      } else if (attr.type === 'DateTime' && val) {
        td.innerText = new Date(val).toLocaleDateString();
      } else {
        td.innerText = val !== null && val !== undefined ? val : '';
      }

      if (isNumericType(attr.type)) {
        td.style.textAlign = 'right';
      }
      if (attr.isBold) {
        td.style.fontWeight = 'bold';
      }
      if (attr.isItalic) {
        td.style.fontStyle = 'italic';
      }
      if (attr.isUnderline) {
        td.style.textDecoration = 'underline';
      }
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  page.appendChild(table);

  elements.documentPreviewContainer.appendChild(page);
}

// 2. CSV representation
function renderCsvPreview() {
  const codeBlock = document.createElement('div');
  codeBlock.className = 'csv-code-view';

  const headers = appState.attributes.map(a => a.name).join(';');
  let csvText = headers + '\n';
  
  appState.products.forEach(prod => {
    const row = appState.attributes.map(attr => {
      let val = prod.attributes ? prod.attributes[attr.name] : null;
      let str = val !== null && val !== undefined ? val.toString() : '';
      if (str.includes(';') || str.includes('"') || str.includes('\n')) {
        str = `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    }).join(';');
    csvText += row + '\n';
  });

  codeBlock.innerText = csvText;
  elements.documentPreviewContainer.appendChild(codeBlock);
}

// 3. HTML representation
function renderHtmlPreview() {
  const previewWrap = document.createElement('div');
  previewWrap.className = 'html-preview-view';
  
  const title = document.createElement('h2');
  title.innerText = 'Inventory Report';
  previewWrap.appendChild(title);
  
  const table = document.createElement('table');
  
  const thead = document.createElement('thead');
  const tr = document.createElement('tr');
  appState.attributes.forEach(attr => {
    const th = document.createElement('th');
    th.innerText = attr.name;
    tr.appendChild(th);
  });
  thead.appendChild(tr);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  appState.products.forEach(prod => {
    const tr = document.createElement('tr');
    appState.attributes.forEach(attr => {
      const td = document.createElement('td');
      const val = prod.attributes ? prod.attributes[attr.name] : null;
      if (attr.type === 'Bool') {
        td.innerText = val === true ? getTranslation('opt_yes') : getTranslation('opt_no');
      } else {
        td.innerText = val !== null && val !== undefined ? val : '';
      }
      if (isNumericType(attr.type)) {
        td.style.textAlign = 'right';
      }
      if (attr.isBold) {
        td.style.fontWeight = 'bold';
      }
      if (attr.isItalic) {
        td.style.fontStyle = 'italic';
      }
      if (attr.isUnderline) {
        td.style.textDecoration = 'underline';
      }
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  previewWrap.appendChild(table);

  elements.documentPreviewContainer.appendChild(previewWrap);
}

// ----------------------------------------------------
// PROJECT JSON BACKUP (LOCAL EXPORT / LOCAL IMPORT)
// ----------------------------------------------------
function exportProjectAsJson() {
  if (appState.attributes.length === 0) {
    showToast(getTranslation('toast_col_req'), 'error');
    return;
  }
  
  const backupData = {
    attributes: appState.attributes,
    products: appState.products
  };
  
  const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = `inventory_backup_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  
  URL.revokeObjectURL(url);
}

function sanitizeProjectData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Projekt musi być poprawnym obiektem JSON.');
  }

  const forbiddenKeys = ['__proto__', 'constructor', 'prototype', '$type'];

  if (!Array.isArray(raw.attributes) || raw.attributes.length === 0) {
    throw new Error('Brak zdefiniowanych atrybutów w projekcie.');
  }
  if (raw.attributes.length > 50) {
    throw new Error('Projekt przekracza maksymalny limit 50 kolumn.');
  }

  const cleanAttributes = [];
  const seenNames = new Set();

  for (let i = 0; i < raw.attributes.length; i++) {
    const attr = raw.attributes[i];
    if (!attr || typeof attr !== 'object' || Array.isArray(attr)) {
      throw new Error(`Definicja kolumny #${i + 1} jest nieprawidłowa (wymagany obiekt).`);
    }
    const name = String(attr.name || '').trim();
    if (!name || name.length > 100) {
      throw new Error(`Nieprawidłowa nazwa kolumny: "${name}".`);
    }
    if (forbiddenKeys.includes(name.toLowerCase())) {
      throw new Error(`Niedozwolona nazwa kolumny: "${name}".`);
    }
    if (seenNames.has(name.toLowerCase())) {
      throw new Error(`Zdublowana kolumna: "${name}".`);
    }
    seenNames.add(name.toLowerCase());

    const allowedTypes = ['String', 'Int', 'Double', 'DateTime', 'Bool', 'Enum'];
    let type = 'String';
    if (attr.type === undefined || attr.type === null || attr.type === '') {
      type = 'String'; // compatible default for missing legacy field
    } else if (typeof attr.type !== 'string' || !allowedTypes.includes(attr.type)) {
      throw new Error(`Kolumna "${name}" ma nieprawidłowy typ danych: "${attr.type}".`);
    } else {
      type = attr.type;
    }

    let cleanEnumValues = [];
    if (type === 'Enum') {
      if (!Array.isArray(attr.enumValues) || attr.enumValues.length === 0) {
        throw new Error(`Kolumna "${name}" typu Enum musi definiować listę wartości.`);
      }
      for (let e = 0; e < attr.enumValues.length; e++) {
        const val = attr.enumValues[e];
        if (typeof val !== 'string' && typeof val !== 'number') {
          throw new Error(`Wartość #${e + 1} na liście Enum kolumny "${name}" musi być ciągiem znaków.`);
        }
      }
      cleanEnumValues = attr.enumValues
        .map(v => String(v ?? '').trim())
        .filter(Boolean)
        .slice(0, 100);
      if (cleanEnumValues.length === 0) {
        throw new Error(`Kolumna "${name}" typu Enum musi definiować co najmniej jedną niepustą wartość.`);
      }
    } else {
      cleanEnumValues = [];
    }

    // Boolean fields with compatible defaults for missing legacy fields and strict type checks
    let cleanCanBeEmpty = true;
    if (attr.canBeEmpty === undefined || attr.canBeEmpty === null) {
      cleanCanBeEmpty = true;
    } else if (typeof attr.canBeEmpty !== 'boolean') {
      throw new Error(`Właściwość canBeEmpty kolumny "${name}" musi być typu boolean.`);
    } else {
      cleanCanBeEmpty = attr.canBeEmpty;
    }

    let cleanIsBold = false;
    if (attr.isBold === undefined || attr.isBold === null) {
      cleanIsBold = false;
    } else if (typeof attr.isBold !== 'boolean') {
      throw new Error(`Właściwość isBold kolumny "${name}" musi być typu boolean.`);
    } else {
      cleanIsBold = attr.isBold;
    }

    let cleanIsItalic = false;
    if (attr.isItalic === undefined || attr.isItalic === null) {
      cleanIsItalic = false;
    } else if (typeof attr.isItalic !== 'boolean') {
      throw new Error(`Właściwość isItalic kolumny "${name}" musi być typu boolean.`);
    } else {
      cleanIsItalic = attr.isItalic;
    }

    let cleanIsUnderline = false;
    if (attr.isUnderline === undefined || attr.isUnderline === null) {
      cleanIsUnderline = false;
    } else if (typeof attr.isUnderline !== 'boolean') {
      throw new Error(`Właściwość isUnderline kolumny "${name}" musi być typu boolean.`);
    } else {
      cleanIsUnderline = attr.isUnderline;
    }

    let cleanColumnWidth = 800;
    if (attr.columnWidth === undefined || attr.columnWidth === null) {
      cleanColumnWidth = 800;
    } else if (typeof attr.columnWidth !== 'number' || !Number.isFinite(attr.columnWidth)) {
      throw new Error(`Szerokość kolumny "${name}" musi być liczbą.`);
    } else {
      cleanColumnWidth = Math.min(4000, Math.max(200, Math.round(attr.columnWidth)));
    }

    cleanAttributes.push({
      name,
      type,
      canBeEmpty: cleanCanBeEmpty,
      enumValues: cleanEnumValues,
      columnWidth: cleanColumnWidth,
      isBold: cleanIsBold,
      isItalic: cleanIsItalic,
      isUnderline: cleanIsUnderline
    });
  }

  if (cleanAttributes.length === 0) {
    throw new Error('Projekt musi zawierać co najmniej jedną poprawną kolumnę.');
  }

  if (!Array.isArray(raw.products)) {
    throw new Error('Lista produktów musi być tablicą.');
  }
  if (raw.products.length > 5000) {
    throw new Error('Projekt przekracza limit 5000 wierszy.');
  }
  if (cleanAttributes.length * raw.products.length > 50000) {
    throw new Error('Projekt przekracza łączny limit 50 000 komórek.');
  }

  const cleanProducts = [];
  for (let i = 0; i < raw.products.length; i++) {
    const p = raw.products[i];
    if (!p || typeof p !== 'object' || Array.isArray(p)) {
      throw new Error(`Wpis produktu #${i + 1} jest nieprawidłowy (wymagany obiekt).`);
    }
    // IC03-1: "traktować null/undefined w słownikach produktów jako błąd"
    if (p.attributes === undefined || p.attributes === null || typeof p.attributes !== 'object' || Array.isArray(p.attributes)) {
      throw new Error(`Słownik atrybutów produktu #${i + 1} nie może być pusty lub null.`);
    }

    let cleanId;
    if (p.id === undefined || p.id === null) {
      cleanId = i + 1;
    } else if (typeof p.id !== 'number' || !Number.isInteger(p.id)) {
      throw new Error(`Identyfikator produktu #${i + 1} musi być liczbą całkowitą.`);
    } else {
      cleanId = p.id;
    }

    const cleanAttrMap = Object.create(null);
    const rawAttrs = p.attributes;

    for (const key of Object.keys(rawAttrs)) {
      if (forbiddenKeys.includes(key.toLowerCase()) || key.length > 100) {
        continue;
      }
      const val = rawAttrs[key];
      if (val !== null && typeof val === 'object') {
        throw new Error(`Wartość kolumny "${key}" w wierszu ${i + 1} musi być wartością skalarną.`);
      }
      if (typeof val === 'string' && val.length > 1000) {
        throw new Error(`Wartość kolumny "${key}" w wierszu ${i + 1} przekracza 1000 znaków.`);
      }
      if (typeof val === 'number' && (!Number.isFinite(val) || Number.isNaN(val))) {
        throw new Error(`Wartość kolumny "${key}" w wierszu ${i + 1} zawiera niepoprawną liczbę zmiennoprzecinkową.`);
      }
      cleanAttrMap[key] = val;
    }

    cleanProducts.push({
      id: cleanId,
      attributes: cleanAttrMap
    });
  }

  return { attributes: cleanAttributes, products: cleanProducts };
}

function importProjectFromJson(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const rawData = JSON.parse(event.target.result);
      const sanitized = sanitizeProjectData(rawData);

      // IC05-1: Durable commit - must succeed before clearing recovery state or modifying memory project!
      persistProject(sanitized.attributes, sanitized.products, { force: true });

      // Commit application state only after durable storage success
      appState.attributes = sanitized.attributes;
      appState.products = sanitized.products;
      if (appState.products.length > 0) {
        const maxId = Math.max(...appState.products.map(p => p.id || 0));
        appState.nextProductId = maxId + 1;
      } else {
        appState.nextProductId = 1;
      }

      // Valid imported project explicitly replaces previous project
      appState.corruptedCache = null;
      hideRecoveryBanner();
      closeCacheRecoveryModal();

      markAsEdited();
      exitEditMode();
      renderUI();
      showToast(getTranslation('toast_import_success'), 'success');
    } catch (err) {
      console.error('Failed to import project:', err);
      // IC05-1: Preserve corruptedCache, modal, and banner if import or storage write failed!
      if (err && (err.name === 'QuotaExceededError' || err.code === 22)) {
        handleStorageError(err);
      } else {
        showToast(`${getTranslation('toast_import_error')} (${err.message})`, 'error');
      }
    } finally {
      elements.importJsonFile.value = '';
    }
  };
  reader.readAsText(file);
}

// ----------------------------------------------------
// UTILITIES & NOTIFICATIONS
// ----------------------------------------------------
function isNumericType(type) {
  return type === 'Int' || type === 'Double';
}

function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let iconClass = 'fa-check-circle';
  if (type === 'error') iconClass = 'fa-triangle-exclamation';
  if (type === 'info') iconClass = 'fa-info-circle';

  const icon = document.createElement('i');
  icon.className = `fa-solid ${iconClass} toast-icon`;
  const messageSpan = document.createElement('span');
  messageSpan.className = 'toast-message';
  messageSpan.textContent = message;

  toast.appendChild(icon);
  toast.appendChild(messageSpan);

  elements.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'toastIn 0.2s cubic-bezier(0.16, 1, 0.3, 1) reverse forwards';
    setTimeout(() => {
      toast.remove();
    }, 200);
  }, 4000);
}

// Expose functions globally for test runner & recovery
if (typeof window !== 'undefined') {
  window.sanitizeProjectData = sanitizeProjectData;
  window.loadLocalData = loadLocalData;
  window.appState = appState;
  window.downloadRecoveryBackup = downloadRecoveryBackup;
  window.resetCorruptedCacheToDefault = resetCorruptedCacheToDefault;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { sanitizeProjectData, isNumericType };
}
