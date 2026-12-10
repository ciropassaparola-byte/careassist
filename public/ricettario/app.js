let allRecipes = [];
let currentCategory = 'all';
let currentOrigin = 'all';
let fridgeIngredients = [];
let shoppingListRecipeIds = new Set();
let mealPlan = JSON.parse(localStorage.getItem('mealPlan')) || {
    lunedi: [], martedi: [], mercoledi: [], giovedi: [], venerdi: [], sabato: [], domenica: []
};
let recipeStats = JSON.parse(localStorage.getItem('recipeStats')) || {
    totalCooked: 0,
    recipes: {},
    categories: {}
};

// DOM Elements
const recipesGrid = document.getElementById('recipesGrid');
const searchInput = document.getElementById('searchInput');
const fridgeInput = document.getElementById('fridgeInput');
const fridgeTags = document.getElementById('fridgeTags');
const categoryFilter = document.getElementById('categoryFilter');
const originFilter = document.getElementById('originFilter');

const recipeModal = document.getElementById('recipeModal');
const btnNewRecipe = document.getElementById('btnNewRecipe');
const btnCloseModal = document.getElementById('btnCloseModal');
const recipeForm = document.getElementById('recipeForm');

const viewModal = document.getElementById('viewModal');
const btnCloseView = document.getElementById('btnCloseView');
const btnDeleteRecipe = document.getElementById('btnDeleteRecipe');
const btnEditRecipe = document.getElementById('btnEditRecipe'); // Nuovo bottone
const btnBackRecipe = document.getElementById('btnBackRecipe'); // Bottone Indietro
const btnPrintRecipe = document.getElementById('btnPrintRecipe'); // Bottone Stampa
const btnRandomRecipe = document.getElementById('btnRandomRecipe'); // Bottone Sorprendimi

let currentEditId = null;

// Image upload preview
const imagePreview = document.getElementById('imagePreview');
const fotoInput = document.getElementById('fotoInput');
const fotoPath = document.getElementById('fotoPath');

// Merge intelligente ricette (non sovrascrive mai modifiche più recenti o in sospeso)
function mergeRecipeLists(serverList, localList, preferLocalIfEqual) {
    const map = new Map();
    const scoreContent = (r) =>
        String(r && r.ingredienti || '').trim().length +
        String(r && r.procedimento || '').trim().length +
        String(r && r.note || '').trim().length +
        String(r && r.curiosita || '').trim().length;

    (Array.isArray(serverList) ? serverList : []).forEach(r => {
        if (r && r.id != null) map.set(String(r.id), r);
    });

    (Array.isArray(localList) ? localList : []).forEach(loc => {
        if (!loc || loc.id == null) return;
        const key = String(loc.id);
        if (!map.has(key)) {
            map.set(key, loc);
            return;
        }
        const srv = map.get(key);
        const locTs = Number(loc.updatedAt || 0);
        const srvTs = Number(srv.updatedAt || 0);
        if (locTs > srvTs) {
            map.set(key, loc);
        } else if (srvTs > locTs) {
            map.set(key, srv);
        } else if (preferLocalIfEqual) {
            map.set(key, loc);
        } else if (scoreContent(loc) > scoreContent(srv)) {
            map.set(key, loc);
        }
    });
    return Array.from(map.values());
}

// Fetch Recipes on load con fallback offline e auto-sync
let incomingSaluteApplied = false;
async function loadRecipes() {
    let hasPending = false;
    let localCached = null;
    try {
        hasPending = localStorage.getItem('ricette_sync_pending') === 'true';
        const rawCached = localStorage.getItem('allRecipes_cache');
        if (rawCached) {
            const parsed = JSON.parse(rawCached);
            if (Array.isArray(parsed)) localCached = parsed;
        }
    } catch (eCache) {}

    try {
        const res = await fetch('/api/recipes', { cache: 'no-store' });
        if (res.ok) {
            const serverRecipes = await res.json();
            const srvArr = Array.isArray(serverRecipes) ? serverRecipes : [];

            const hasNewerLocalTimestamp = Array.isArray(localCached) && localCached.some(loc => {
                if (!loc || loc.id == null) return false;
                const srv = srvArr.find(s => String(s && s.id) === String(loc.id));
                if (!srv) return Boolean(loc.updatedAt);
                return Number(loc.updatedAt || 0) > Number(srv.updatedAt || 0);
            });

            if ((hasPending || hasNewerLocalTimestamp) && Array.isArray(localCached) && localCached.length > 0) {
                allRecipes = mergeRecipeLists(srvArr, localCached, hasPending);
                await syncPendingRecipes(allRecipes);
            } else {
                allRecipes = srvArr;
                localStorage.setItem('allRecipes_cache', JSON.stringify(allRecipes));
            }
        } else {
            throw new Error('Server non raggiungibile');
        }
        renderRecipes();
        if (!incomingSaluteApplied) {
            incomingSaluteApplied = true;
            applyIncomingSaluteParams();
        }
    } catch (e) {
        console.warn("Offline: carico ricette dalla memoria locale", e);
        if (Array.isArray(localCached)) {
            allRecipes = localCached;
        }
        renderRecipes();
        if (!incomingSaluteApplied) {
            incomingSaluteApplied = true;
            applyIncomingSaluteParams();
        }
    }
}

function isRecipeHealthy(r) {
    if (!r) return false;
    if (r.isHealthy === true) return true;
    if (r.isHealthy === false) return false;
    const text = `${r.titolo || ''} ${r.ingredienti || ''} ${r.note || ''}`.toLowerCase();
    const keywords = ['lenticchie', 'insalata', 'pollo', 'tacchino', 'verdure', 'orzo', 'farro', 'salmone', 'merluzzo', 'carciofi', 'zucchine', 'light', 'diet', 'legger', 'salute', 'zuppa', 'vellutata', 'pesce'];
    return keywords.some(kw => text.includes(kw));
}

function applyIncomingSaluteParams() {
    try {
        const params = new URLSearchParams(window.location.search);
        const fromSalute = params.get('from') === 'salute';
        const filterParam = params.get('filter');
        const qParam = (params.get('q') || '').trim();

        const banner = document.getElementById('saluteBridgeBanner');
        if (banner && fromSalute) {
            banner.style.display = 'flex';
        }

        if (filterParam === 'healthy') {
            currentCategory = 'healthy';
            document.querySelectorAll('#categoryFilter li').forEach(el => {
                el.classList.toggle('active', el.getAttribute('data-cat') === 'healthy');
            });
            renderRecipes();
        }

        if (qParam) {
            searchInput.value = qParam;
            const qLow = qParam.toLowerCase();
            const hasMatch = allRecipes.some(r =>
                ((r.titolo || '').toLowerCase().includes(qLow)) ||
                ((r.ingredienti || '').toLowerCase().includes(qLow))
            );
            if (!hasMatch) {
                searchInput.value = '';
                currentCategory = 'healthy';
                document.querySelectorAll('#categoryFilter li').forEach(el => {
                    el.classList.toggle('active', el.getAttribute('data-cat') === 'healthy');
                });
                renderRecipes();
                showToast(`Nessuna ricetta esatta per "${qParam}": ecco le ricette Amiche della Dieta!`);
            } else {
                renderRecipes();
                showToast(`Ricette trovate per "${qParam}" 🍳`);
            }
        }
    } catch (err) {
        console.warn('Errore lettura parametri Salute:', err);
    }
}

async function syncPendingRecipes(overrideList) {
    try {
        let localList = Array.isArray(overrideList) ? overrideList : null;
        if (!localList) {
            const cached = localStorage.getItem('allRecipes_cache');
            if (!cached) return;
            localList = JSON.parse(cached);
        }
        if (!Array.isArray(localList) || localList.length === 0) return;

        const merged = Array.isArray(overrideList)
            ? overrideList
            : mergeRecipeLists(allRecipes, localList, true);

        const res = await fetch('/api/recipes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(merged)
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json().catch(() => ({ success: true }));
        if (data && data.success === false) throw new Error('Salvataggio rifiutato');

        localStorage.removeItem('ricette_sync_pending');
        allRecipes = merged;
        localStorage.setItem('allRecipes_cache', JSON.stringify(merged));
        renderRecipes();
        if (typeof showToast === 'function') {
            showToast('Modifiche in sospeso sincronizzate su Cloud! ✅');
        }
    } catch(err) {
        console.warn('Sync pending failed, will retry on next connect', err);
    }
}

window.addEventListener('online', syncPendingRecipes);

// Render Grid
function renderRecipes() {
    const searchTerm = searchInput.value.toLowerCase();
    
    let filtered = allRecipes.filter(r => {
        let matchCat = false;
        if (currentCategory === 'all') {
            matchCat = true;
        } else if (currentCategory === 'favorites') {
            matchCat = r.isFavorite === true;
        } else if (currentCategory === 'healthy') {
            matchCat = isRecipeHealthy(r);
        } else {
            matchCat = r.categoria === currentCategory;
        }
        
        let matchOrig = false;
        if (currentOrigin === 'all') {
            matchOrig = true;
        } else {
            matchOrig = r.origine === currentOrigin;
        }
        
        const safeTitolo = (r.titolo || "").toLowerCase();
        const safeIngred = (r.ingredienti || "").toLowerCase();
        const matchSearch = safeTitolo.includes(searchTerm) || safeIngred.includes(searchTerm);
        
        let matchFridge = true;
        if (fridgeIngredients.length > 0) {
            matchFridge = fridgeIngredients.every(tag => safeIngred.includes(tag));
        }
        
        return matchCat && matchOrig && matchSearch && matchFridge;
    });

    // -- STAGIONALITÀ --
    const month = new Date().getMonth(); // 0-11
    let seasonTitle = "";
    let seasonKeywords = [];
    if (month >= 2 && month <= 4) {
        seasonTitle = "🌸 Profumo di Primavera";
        seasonKeywords = ["asparagi", "fragole", "piselli", "carciofi", "fresco", "primavera", "primaverile"];
    } else if (month >= 5 && month <= 7) {
        seasonTitle = "☀️ Estate in Tavola";
        seasonKeywords = ["pomodori", "zucchine", "melanzane", "basilico", "freddo", "insalata", "estate", "estivo", "estiva"];
    } else if (month >= 8 && month <= 10) {
        seasonTitle = "🍂 Sapori d'Autunno";
        seasonKeywords = ["zucca", "fungh", "castagne", "patate", "caldo", "zuppa", "autunno", "autunnale"];
    } else {
        seasonTitle = "❄️ Coccole Invernali";
        seasonKeywords = ["cavolo", "brodo", "aranc", "polenta", "forno", "inverno", "invernale"];
    }

    const seasonalShowcase = document.getElementById('seasonalShowcase');
    const seasonalGrid = document.getElementById('seasonalGrid');
    
    // Mostra vetrina solo se non ci sono filtri attivi
    if(currentOrigin === 'all' && currentCategory === 'all' && fridgeIngredients.length === 0 && searchInput.value === '') {
        let seasonalRecipes = allRecipes.filter(r => {
            const text = ((r.titolo||"") + " " + (r.ingredienti||"")).toLowerCase();
            return seasonKeywords.some(kw => text.includes(kw));
        });
        if(seasonalRecipes.length > 0) {
            seasonalShowcase.style.display = 'block';
            document.getElementById('seasonalTitle').textContent = seasonTitle;
            seasonalGrid.innerHTML = '';
            // Prendi fino a 3 ricette a caso tra quelle stagionali
            let shuffled = seasonalRecipes.sort(() => 0.5 - Math.random());
            let showcaseItems = shuffled.slice(0,3);
            showcaseItems.forEach(r => {
                seasonalGrid.appendChild(createRecipeCard(r));
            });
            
            // Rimuoviamo le ricette in vetrina dalla griglia principale per non avere duplicati
            const showcaseIds = new Set(showcaseItems.map(r => r.id));
            filtered = filtered.filter(r => !showcaseIds.has(r.id));
            
        } else {
            seasonalShowcase.style.display = 'none';
        }
    } else {
        seasonalShowcase.style.display = 'none';
    }

    recipesGrid.innerHTML = '';
    
    // Aggiorna anche la lista delle origini e i chip Svuota Frigo nella sidebar
    renderOrigins();
    if (typeof updateFridgeStatusBar === 'function') updateFridgeStatusBar(filtered.length);
    if (typeof renderFridgeQuickChips === 'function') renderFridgeQuickChips();
    
    if (filtered.length === 0 && seasonalShowcase.style.display === 'none') {
        recipesGrid.innerHTML = '<p style="color:#888; grid-column: 1/-1; text-align: center; padding: 3rem;">Nessuna ricetta trovata.</p>';
        return;
    } else if (filtered.length === 0) {
        // Se non ci sono ricette rimanenti oltre a quelle in vetrina, nascondi il titolo "Tutte le Ricette" (se volessimo)
        // Ma per ora lasciamo solo vuota la griglia
    }

    filtered.forEach(r => {
        recipesGrid.appendChild(createRecipeCard(r));
    });
}

function ricettaImgFallback(img) {
    if (!img) return;
    if (!img.dataset.triedRicettario) {
        img.dataset.triedRicettario = '1';
        const src = img.getAttribute('src') || '';
        const name = src.split('/').pop();
        if (name && !src.includes('/ricettario/')) {
            img.src = '/ricettario/' + name;
            return;
        }
    }
    img.onerror = null;
    img.src = "data:image/svg+xml;charset=UTF-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='300'%3E%3Crect width='400' height='300' fill='%23f8fafc'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-family='Arial,sans-serif' font-size='22' font-weight='bold'%3ERicetta%3C/text%3E%3C/svg%3E";
}

function createRecipeCard(r) {
    const ingPreviewArray = r.ingredienti.split('\n').filter(i => i.trim() !== '');
    const ingPreview = ingPreviewArray.slice(0, 3).join(', ') + (ingPreviewArray.length > 3 ? '...' : '');

    const isFav = r.isFavorite ? '❤️' : '🤍';
    const favClass = r.isFavorite ? 'active' : '';

    const tPrep = parseInt(r.tempo) || 0;
    const tCott = parseInt(r.tempo_cottura) || 0;
    const totalTime = tPrep + tCott;
    const displayTime = totalTime > 0 ? `${totalTime} min` : '-';

    const isShop = shoppingListRecipeIds.has(r.id);
    const shopClass = isShop ? 'active' : '';

    const isRaccontoCard = String(r.titolo || '').includes('Racconto') || String(r.titolo || '').trim().startsWith('📜');
    const card = document.createElement('div');
    card.className = isRaccontoCard ? 'recipe-card recipe-card-racconto' : 'recipe-card';
    card.dataset.recipeId = r.id;
    const activeVoiceLabel = (typeof getActiveChefVoice === 'function') ? getActiveChefVoice().label : 'Elsa';
    const badgeLabel = isRaccontoCard ? '📖 RACCONTO DELLA TRADIZIONE' : r.categoria;
    const curBtnLabel = isRaccontoCard ? `📖 Leggi & Ascolta il Racconto (${activeVoiceLabel} HD)` : '📜 Curiosità';
    card.innerHTML = `
        <button class="card-shop-btn ${shopClass}" onclick="toggleShoppingList('${r.id}', event)" title="Aggiungi alla spesa">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events: none;"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>
        </button>
        <button class="card-plan-btn" onclick="openAssignDayModal('${r.id}', event)" title="Pianifica Menu">📅</button>
        <button class="card-fav-btn ${favClass}" onclick="toggleFavorite('${r.id}', event)">${isFav}</button>
        <span class="card-badge">${badgeLabel}</span>
        <div class="card-img-wrapper">
            <img src="${r.foto || '/ricettario/hero_banner.jpg'}" alt="${r.titolo}" class="card-image" onerror="ricettaImgFallback(this)">
            <button type="button" class="card-zoom-btn" title="Vedi foto a tutto schermo" onclick="openPhotoLightboxFromCard('${r.id}', event)">🔍</button>
            <button type="button" class="card-voice-btn" title="Ascolta ricetta con ${activeVoiceLabel}" onclick="speakRecipeFromCard('${r.id}', event)">🔊</button>
            <div class="card-hover-overlay">
                <span class="btn-scopri">${isRaccontoCard ? 'Apri Racconto' : 'Scopri Ricetta'}</span>
            </div>
        </div>
        <div class="card-content">
            <h3 class="card-title">${r.titolo}</h3>
            <p class="card-ingredients-preview">${ingPreview}</p>
            <div class="card-meta">
                <span>⏱️ ${displayTime}</span>
                <span>🍽️ ${r.porzioni || '-'} px</span>
                ${isRecipeHealthy(r) ? '<span class="card-healthy-pill">💚 Dieta OK</span>' : ''}
            </div>
            ${(r.curiosita && r.curiosita.trim()) ? `<button type="button" class="card-curiosita-btn" onclick="openCuriositaModal('${r.id}', event)" title="Leggi storia e curiosità di questo piatto">${curBtnLabel}</button>` : ''}
        </div>
    `;
    card.addEventListener('click', () => openViewModal(r));
    return card;
}

// Filters
searchInput.addEventListener('input', renderRecipes);

categoryFilter.addEventListener('click', (e) => {
    const li = e.target.closest('li');
    if(li) {
        document.querySelectorAll('#categoryFilter li').forEach(el => el.classList.remove('active'));
        li.classList.add('active');
        currentCategory = li.getAttribute('data-cat');
        renderRecipes();
    }
});

originFilter.addEventListener('click', (e) => {
    const li = e.target.closest('li');
    if(li) {
        document.querySelectorAll('#originFilter li').forEach(el => el.classList.remove('active'));
        li.classList.add('active');
        currentOrigin = li.getAttribute('data-orig');
        renderRecipes();
    }
});

function renderOrigins() {
    const uniqueOrigins = [...new Set(allRecipes.map(r => r.origine).filter(Boolean))].sort();
    
    let html = `<li class="${currentOrigin === 'all' ? 'active' : ''}" data-orig="all">🏷️ Tutte le Fonti</li>`;
    
    uniqueOrigins.forEach(orig => {
        const isActive = currentOrigin === orig ? 'active' : '';
        html += `<li class="${isActive}" data-orig="${orig}">👤 ${orig}</li>`;
    });
    
    originFilter.innerHTML = html;
}

// ==========================================
// SVUOTA FRIGO LOGIC (Multi-ingrediente + Chip Rapidi)
// ==========================================
function addFridgeTagsFromText(rawText) {
    const parts = String(rawText || '').split(/[,;]+/).map(s => s.trim().toLowerCase()).filter(Boolean);
    if (parts.length === 0) return;

    let changed = false;
    parts.forEach(tag => {
        if (!fridgeIngredients.includes(tag)) {
            fridgeIngredients.push(tag);
            changed = true;
        }
    });

    if (changed) {
        currentCategory = 'all';
        document.querySelectorAll('#categoryFilter li').forEach(el => el.classList.remove('active'));
        const allCatLi = document.querySelector('#categoryFilter li[data-cat="all"]');
        if (allCatLi) allCatLi.classList.add('active');

        currentOrigin = 'all';
        document.querySelectorAll('#originFilter li').forEach(el => el.classList.remove('active'));
        const allOrigLi = document.querySelector('#originFilter li[data-orig="all"]');
        if (allOrigLi) allOrigLi.classList.add('active');

        renderFridgeTags();
        renderRecipes();
    }
}

if (fridgeInput) {
    fridgeInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && fridgeInput.value.trim() !== '') {
            e.preventDefault();
            addFridgeTagsFromText(fridgeInput.value);
            fridgeInput.value = '';
        }
    });
}

const btnAddFridgeIngredient = document.getElementById('btnAddFridgeIngredient');
if (btnAddFridgeIngredient) {
    btnAddFridgeIngredient.addEventListener('click', () => {
        if (fridgeInput && fridgeInput.value.trim() !== '') {
            addFridgeTagsFromText(fridgeInput.value);
            fridgeInput.value = '';
            fridgeInput.focus();
        }
    });
}

function renderFridgeTags() {
    if (!fridgeTags) return;
    fridgeTags.innerHTML = '';
    fridgeIngredients.forEach(tag => {
        const div = document.createElement('div');
        div.className = 'fridge-tag';
        div.textContent = tag + ' ';
        const rm = document.createElement('span');
        rm.textContent = '✕';
        rm.onclick = () => removeFridgeTag(tag);
        div.appendChild(rm);
        fridgeTags.appendChild(div);
    });
}

function updateFridgeStatusBar(matchCount) {
    const statusBar = document.getElementById('fridgeStatusBar');
    if (!statusBar) return;
    if (fridgeIngredients.length === 0) {
        statusBar.style.display = 'none';
        statusBar.innerHTML = '';
        return;
    }
    statusBar.style.display = 'flex';
    const label = matchCount === 1 ? '1 ricetta trovata' : `${matchCount} ricette trovate`;
    statusBar.innerHTML = `<span>✅ ${label}</span><button type="button" class="btn-fridge-clear" onclick="clearFridgeTags()">✖ Azzera</button>`;
}

function renderFridgeQuickChips() {
    const container = document.getElementById('fridgeQuickChips');
    if (!container) return;
    const candidates = ['patate', 'pomodori', 'riso', 'cozze', 'uova', 'farina', 'latte', 'aglio', 'cipolla', 'zucchine', 'pasta', 'olio'];
    const allIngText = allRecipes.map(r => (r.ingredienti || '').toLowerCase()).join(' ');
    const present = candidates.filter(kw => allIngText.includes(kw));
    const chipsToShow = (present.length > 0 ? present : candidates).slice(0, 6);

    container.innerHTML = '';
    chipsToShow.forEach(kw => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fridge-quick-chip' + (fridgeIngredients.includes(kw) ? ' active' : '');
        btn.textContent = (fridgeIngredients.includes(kw) ? '✓ ' : '+ ') + kw;
        btn.onclick = () => toggleQuickFridgeChip(kw);
        container.appendChild(btn);
    });
}

window.toggleQuickFridgeChip = function(tag) {
    if (fridgeIngredients.includes(tag)) {
        removeFridgeTag(tag);
    } else {
        addFridgeTagsFromText(tag);
    }
};

window.clearFridgeTags = function() {
    fridgeIngredients = [];
    renderFridgeTags();
    renderRecipes();
};

window.removeFridgeTag = function(tag) {
    fridgeIngredients = fridgeIngredients.filter(t => t !== tag);
    renderFridgeTags();
    renderRecipes();
};

// ==========================================
// LISTA SPESA LOGIC
// ==========================================
// ==========================================
// LISTA SPESA LOGIC UNIFICATA
// ==========================================
window.toggleShoppingList = function(id, e) {
    if (e) e.stopPropagation();
    if (shoppingListRecipeIds.has(id)) {
        shoppingListRecipeIds.delete(id);
    } else {
        shoppingListRecipeIds.add(id);
    }
    updateFAB();
    renderRecipes();
};

const shoppingModal = document.getElementById('shoppingModal');
const btnCloseShopping = document.getElementById('btnCloseShopping');
const btnCopyShoppingList = document.getElementById('btnCopyShoppingList');
const btnClearShoppingList = document.getElementById('btnClearShoppingList');
const btnPrintShoppingList = document.getElementById('btnPrintShoppingList');
const btnWhatsAppShoppingList = document.getElementById('btnWhatsAppShoppingList');
const shoppingListContainer = document.getElementById('shoppingListContainer');
const shoppingSubtitle = document.getElementById('shoppingSubtitle');
const sidebarShoppingBadge = document.getElementById('sidebarShoppingBadge');
const btnOpenShoppingSidebar = document.getElementById('btnOpenShoppingSidebar');
const shoppingCartFab = document.getElementById('shoppingCartFab');
const shoppingCartBadge = document.getElementById('shoppingCartBadge');

function updateFAB() {
    const totalCount = shoppingListRecipeIds.size;
    if (sidebarShoppingBadge) {
        sidebarShoppingBadge.textContent = totalCount;
        sidebarShoppingBadge.style.display = totalCount > 0 ? 'inline-block' : 'none';
    }
    if (shoppingCartBadge) {
        shoppingCartBadge.textContent = totalCount;
        shoppingCartBadge.style.display = totalCount > 0 ? 'flex' : 'none';
    }
}

if (btnOpenShoppingSidebar) {
    btnOpenShoppingSidebar.addEventListener('click', () => {
        generateShoppingList();
        if(shoppingModal) shoppingModal.classList.add('active');
    });
}

if (shoppingCartFab) {
    shoppingCartFab.addEventListener('click', () => {
        generateShoppingList();
        if(shoppingModal) shoppingModal.classList.add('active');
    });
}

if (btnCloseShopping) {
    btnCloseShopping.addEventListener('click', () => {
        if(shoppingModal) shoppingModal.classList.remove('active');
    });
}

if (btnPrintShoppingList) {
    btnPrintShoppingList.addEventListener('click', () => {
        window.print();
    });
}

if (btnClearShoppingList) {
    btnClearShoppingList.addEventListener('click', () => {
        if (confirm('Vuoi davvero svuotare la lista della spesa?')) {
            shoppingListRecipeIds.clear();
            updateFAB();
            renderRecipes();
            generateShoppingList();
            showToast('Lista della spesa svuotata! 🗑️');
        }
    });
}

const SHOPPING_AISLES = [
    {
        id: 'ortofrutta',
        title: '🥬 Ortofrutta & Verdure',
        keywords: ['pomodor', 'zucchin', 'carciof', 'patat', 'cipoll', 'aglio', 'carot', 'sedano', 'insalat', 'rucol', 'basilic', 'prezzemol', 'spinac', 'melanzan', 'peperon', 'limone', 'aranc', 'mela', 'pera', 'fragol', 'fungh', 'zucc', 'cavol', 'broccol', 'fagiolin', 'pisell', 'asparag', 'frutta', 'verdur']
    },
    {
        id: 'carne_pesce',
        title: '🥩 Carne, Pesce & Salumi',
        keywords: ['pollo', 'tacchin', 'manzo', 'vitell', 'maial', 'carne', 'salsicc', 'prosciutto', 'pancett', 'speck', 'bresaol', 'tonno', 'salmon', 'merluzz', 'pesce', 'cozz', 'vongol', 'gamber', 'calamari', 'alici', 'polpo']
    },
    {
        id: 'latticini',
        title: '🧀 Latticini & Uova',
        keywords: ['latte', 'burro', 'panna', 'mozzarell', 'parmigian', 'pecorin', 'grana', 'ricott', 'formagg', 'yogurt', 'uova', 'uovo', 'scamorz', 'provol', 'mascarpon']
    },
    {
        id: 'dispensa',
        title: '🍝 Pasta, Riso & Dispensa',
        keywords: ['pasta', 'riso', 'farin', 'farro', 'orzo', 'pane', 'pangrattat', 'pan grattat', 'lenticch', 'ceci', 'fagiol', 'piselli secchi', 'zucchero', 'lievito', 'cacao', 'caffè', 'biscott', 'passat', 'pelati', 'brodo']
    },
    {
        id: 'condimenti',
        title: '🧂 Olio, Spezie & Condimenti',
        keywords: ['olio', 'sale', 'pepe', 'aceto', 'origan', 'rosmarin', 'salvia', 'alloro', 'peperoncin', 'noce moscat', 'curcum', 'curry', 'zafferan', 'senape', 'maionese', 'salsa', 'soia', 'miele']
    },
    {
        id: 'altro',
        title: '🛒 Altro',
        keywords: []
    }
];

function categorizzaIngredienteSpesa(name) {
    const low = String(name || '').toLowerCase();
    for (let i = 0; i < SHOPPING_AISLES.length - 1; i++) {
        const aisle = SHOPPING_AISLES[i];
        if (aisle.keywords.some(kw => low.includes(kw))) {
            return aisle;
        }
    }
    return SHOPPING_AISLES[SHOPPING_AISLES.length - 1];
}

function generateShoppingList() {
    if (!shoppingListContainer) return;
    let selectedRecipes = allRecipes.filter(r => shoppingListRecipeIds.has(r.id));

    if (selectedRecipes.length === 0) {
        if (shoppingSubtitle) shoppingSubtitle.textContent = 'Nessuna ricetta selezionata.';
        shoppingListContainer.innerHTML = '<div style="text-align:center; padding: 2.5rem; color:#888;"><span style="font-size:2.5rem; display:block; margin-bottom:10px;">🛒</span>Nessuna ricetta aggiunta alla spesa.<br><small style="color:#aaa;">Seleziona le ricette cliccando sull\'icona carrello nelle schede o nel dettaglio ricetta.</small></div>';
        return;
    }

    if (shoppingSubtitle) {
        const recipeTitles = selectedRecipes.map(r => `<b>${r.titolo}</b>`).join(', ');
        shoppingSubtitle.innerHTML = `Ricette incluse (${selectedRecipes.length}): ${recipeTitles} • Organizzata per corsie del supermercato`;
    }

    let allLines = [];
    selectedRecipes.forEach(r => {
        if (r.ingredienti) {
            const lines = r.ingredienti.split('\n').filter(l => l.trim() !== '');
            allLines = allLines.concat(lines);
        }
    });

    const aggregated = {};
    const regex = /^([\d.,]+)?\s*(g|kg|ml|l|cucchiai|cucchiaini|pz|spicchi|fette)?\s*(.*)$/i;

    allLines.forEach(line => {
        const match = line.trim().match(regex);
        if (match && match[1]) {
            let qty = parseFloat(match[1].replace(',', '.'));
            let unit = match[2] ? match[2].toLowerCase() : '';
            let name = match[3] ? match[3].trim().toLowerCase() : line.trim();

            if (!name) name = line.trim();
            const key = `${unit}_${name}`;
            if (!aggregated[key]) {
                aggregated[key] = { name: name, unit: unit, qty: 0 };
            }
            aggregated[key].qty += qty;
        } else {
            const cleanName = line.trim();
            const key = `raw_${cleanName.toLowerCase()}`;
            if (!aggregated[key]) {
                aggregated[key] = { name: cleanName, unit: '', qty: 0 };
            }
        }
    });

    const grouped = {};
    SHOPPING_AISLES.forEach(a => { grouped[a.id] = []; });

    for (let key in aggregated) {
        const item = aggregated[key];
        const aisle = categorizzaIngredienteSpesa(item.name);
        let displayStr = '';
        if (item.qty > 0) {
            const qtyStr = (item.qty % 1 === 0) ? item.qty : item.qty.toFixed(1).replace('.', ',');
            displayStr = `<strong>${qtyStr} ${item.unit}</strong> ${item.name}`;
        } else {
            displayStr = item.name;
        }
        grouped[aisle.id].push(displayStr);
    }

    let html = '<div style="display:flex; flex-direction:column; gap:10px;">';
    SHOPPING_AISLES.forEach(aisle => {
        const rows = grouped[aisle.id];
        if (!rows || rows.length === 0) return;
        html += `<div class="shopping-aisle-group" data-aisle-title="${aisle.title}">`;
        html += `<div class="shopping-aisle-header">${aisle.title}</div>`;
        html += `<div style="display:flex; flex-direction:column; gap:6px;">`;
        rows.forEach(displayStr => {
            html += `
                <label class="shopping-item" style="display:flex; align-items:center; gap:12px; padding:10px 14px; background:#f8fafc; border-radius:8px; cursor:pointer; border-left:4px solid var(--primary); transition: background 0.2s;">
                    <input type="checkbox" onchange="this.parentElement.style.opacity = this.checked ? '0.5' : '1'; this.nextElementSibling.style.textDecoration = this.checked ? 'line-through' : 'none';" style="width:18px; height:18px; accent-color:var(--primary); cursor:pointer;">
                    <span class="text-content" style="font-size:1.02rem; color:#1e293b; text-transform:capitalize;">${displayStr}</span>
                </label>
            `;
        });
        html += `</div></div>`;
    });
    html += '</div>';

    shoppingListContainer.innerHTML = html;
}

function getShoppingListText() {
    let textToCopy = "🛒 *LA MIA LISTA DELLA SPESA (PER CORSIE)* 🛒\n\n";
    let selectedRecipes = allRecipes.filter(r => shoppingListRecipeIds.has(r.id));
    if (selectedRecipes.length > 0) {
        textToCopy += `🍽️ *Ricette:* ${selectedRecipes.map(r => r.titolo).join(', ')}\n\n`;
    }
    const groups = document.querySelectorAll('#shoppingListContainer .shopping-aisle-group');
    if (groups.length > 0) {
        groups.forEach(g => {
            const title = g.getAttribute('data-aisle-title') || '';
            if (title) textToCopy += `*${title}*\n`;
            g.querySelectorAll('.shopping-item .text-content').forEach(el => {
                textToCopy += `◻️ ${el.textContent.trim()}\n`;
            });
            textToCopy += "\n";
        });
    } else {
        document.querySelectorAll('.shopping-item .text-content').forEach(el => {
            textToCopy += `◻️ ${el.textContent.trim()}\n`;
        });
    }
    textToCopy += "_Generato da Il Ricettario di Famiglia_ ❤️";
    return textToCopy;
}

if (btnCopyShoppingList) {
    btnCopyShoppingList.addEventListener('click', () => {
        navigator.clipboard.writeText(getShoppingListText()).then(() => {
            showToast("Lista copiata negli appunti! 📋");
        });
    });
}

if (btnWhatsAppShoppingList) {
    btnWhatsAppShoppingList.addEventListener('click', () => {
        if (shoppingListRecipeIds.size === 0) {
            showToast('La lista della spesa è vuota! 🛒');
            return;
        }
        const text = getShoppingListText();
        const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
    });
}

function showToast(message) {
    const toast = document.getElementById('toastNotification');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// ==========================================
// Modals Management
// ==========================================
btnNewRecipe.addEventListener('click', () => {
    currentEditId = null;
    document.getElementById('modalTitle').textContent = "Aggiungi Ricetta";
    recipeForm.reset();
    const origineCustomReset = document.getElementById('origineCustom');
    if (origineCustomReset) {
        origineCustomReset.value = '';
        origineCustomReset.style.display = 'none';
    }
    fotoPath.value = '';
    const healthyCb = document.getElementById('recipeHealthy');
    if (healthyCb) healthyCb.checked = false;
    imagePreview.innerHTML = '<span class="preview-text">Clicca per caricare una foto</span>';
    previousEditPortions = parseInt(document.getElementById('recipePortions').value) || 1;
    recipeModal.classList.add('active');
    const modalContent = recipeModal.querySelector('.modal-content');
    if (modalContent) modalContent.scrollTop = 0;
});

function closeRecipeModal() {
    recipeModal.classList.remove('active');
}

btnCloseModal.addEventListener('click', closeRecipeModal);
const btnCancelModal = document.getElementById('btnCancelModal');
if (btnCancelModal) {
    btnCancelModal.addEventListener('click', closeRecipeModal);
}

const origineSelectEl = document.getElementById('origine');
const origineCustomEl = document.getElementById('origineCustom');
if (origineSelectEl && origineCustomEl) {
    origineSelectEl.addEventListener('change', () => {
        if (origineSelectEl.value === '__custom__') {
            origineCustomEl.style.display = 'block';
            origineCustomEl.focus();
        } else {
            origineCustomEl.style.display = 'none';
            origineCustomEl.value = '';
        }
    });
}

// ==========================================
// Zoom Foto Piatto a Tutto Schermo (Lightbox)
// ==========================================
window.openPhotoLightbox = function(src, title, event) {
    if (event) event.stopPropagation();
    const modal = document.getElementById('photoLightboxModal');
    const img = document.getElementById('photoLightboxImg');
    const caption = document.getElementById('photoLightboxCaption');
    if (!modal || !img) return;
    delete img.dataset.triedRicettario;
    img.onerror = function() { ricettaImgFallback(this); };
    img.src = src || '/ricettario/hero_banner.jpg';
    if (caption) caption.textContent = title || '';
    modal.classList.add('active');
};

window.openPhotoLightboxFromCard = function(recipeId, event) {
    if (event) event.stopPropagation();
    const recipe = allRecipes.find(r => String(r.id) === String(recipeId));
    if (!recipe) return;
    openPhotoLightbox(recipe.foto || '/ricettario/hero_banner.jpg', recipe.titolo);
};

window.closePhotoLightbox = function(event) {
    if (event) event.stopPropagation();
    const modal = document.getElementById('photoLightboxModal');
    if (modal) modal.classList.remove('active');
};

const viewImageTrigger = document.getElementById('viewImageTrigger');
if (viewImageTrigger) {
    viewImageTrigger.addEventListener('click', () => {
        const viewImg = document.getElementById('viewImage');
        const viewTitle = document.getElementById('viewTitle');
        openPhotoLightbox(viewImg ? viewImg.src : '', viewTitle ? viewTitle.textContent : '');
    });
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const modal = document.getElementById('photoLightboxModal');
        if (modal && modal.classList.contains('active')) {
            closePhotoLightbox();
        }
        const curModal = document.getElementById('curiositaModal');
        if (curModal && curModal.classList.contains('active')) {
            closeCuriositaModal();
        }
    }
});

// ==========================================
// Modale Curiosità Rapida dalla Card
// ==========================================
let currentCuriositaRecipeId = null;

window.openCuriositaModal = function(recipeId, event) {
    if (event) event.stopPropagation();
    const recipe = allRecipes.find(r => String(r.id) === String(recipeId));
    if (!recipe || !recipe.curiosita || !recipe.curiosita.trim()) return;

    currentCuriositaRecipeId = recipe.id;
    const modal = document.getElementById('curiositaModal');
    const titleEl = document.getElementById('curiositaModalTitle');
    const bodyEl = document.getElementById('curiositaModalBody');
    const speakBtn = document.getElementById('btnSpeakCuriosita');
    const vName = (typeof getActiveChefVoice === 'function') ? getActiveChefVoice().label : 'Elsa';

    if (titleEl) titleEl.textContent = recipe.titolo || 'Curiosità';
    if (bodyEl) bodyEl.textContent = recipe.curiosita;
    if (speakBtn) {
        speakBtn.classList.remove('is-playing');
        speakBtn.textContent = `🔊 Ascolta con ${vName}`;
    }
    if (modal) {
        modal.classList.add('active');
        const box = modal.querySelector('.modal-content');
        if (box) box.scrollTop = 0;
    }
};

window.closeCuriositaModal = function() {
    if (typeof ChefVoicePlayer !== 'undefined' && ChefVoicePlayer.mode === 'curiosita') {
        ChefVoicePlayer.stop();
    }
    const modal = document.getElementById('curiositaModal');
    if (modal) modal.classList.remove('active');
};

const btnSpeakCuriosita = document.getElementById('btnSpeakCuriosita');
if (btnSpeakCuriosita) {
    btnSpeakCuriosita.addEventListener('click', () => {
        const recipe = allRecipes.find(r => String(r.id) === String(currentCuriositaRecipeId));
        if (!recipe || !recipe.curiosita) return;
        if (typeof ChefVoicePlayer === 'undefined') return;
        if (ChefVoicePlayer.isPlaying && ChefVoicePlayer.mode === 'curiosita') {
            ChefVoicePlayer.stop();
            return;
        }
        const fullText = normalizzaTestoCulinario(`${recipe.titolo}. ${recipe.curiosita}`);
        const chunks = spezzaTestoNaturale(fullText, 220);
        const segs = chunks.map(t => ({ label: '📜 Storia & Curiosità', text: t }));
        btnSpeakCuriosita.classList.add('is-playing');
        btnSpeakCuriosita.textContent = `⏳ Carico ${getActiveChefVoice().label} HD...`;
        ChefVoicePlayer.playSegments(segs, 'curiosita', recipe.id);
    });
}

const btnOpenRecipeFromCuriosita = document.getElementById('btnOpenRecipeFromCuriosita');
if (btnOpenRecipeFromCuriosita) {
    btnOpenRecipeFromCuriosita.addEventListener('click', () => {
        const recipe = allRecipes.find(r => String(r.id) === String(currentCuriositaRecipeId));
        closeCuriositaModal();
        if (recipe) openViewModal(recipe);
    });
}

btnCloseView.addEventListener('click', () => {
    if (typeof ChefVoicePlayer !== 'undefined') ChefVoicePlayer.stop();
    viewModal.classList.remove('active');
});

if(btnBackRecipe) {
    btnBackRecipe.addEventListener('click', () => {
        if (typeof ChefVoicePlayer !== 'undefined') ChefVoicePlayer.stop();
        viewModal.classList.remove('active');
    });
}

if(btnPrintRecipe) {
    btnPrintRecipe.addEventListener('click', () => {
        window.print();
    });
}

if(btnRandomRecipe) {
    btnRandomRecipe.addEventListener('click', () => {
        if (allRecipes.length === 0) {
            alert("Aggiungi qualche ricetta prima di tentare la fortuna!");
            return;
        }
        const randomIndex = Math.floor(Math.random() * allRecipes.length);
        const randomRecipe = allRecipes[randomIndex];
        openViewModal(randomRecipe);
    });
}

// Foto Eterne (Compressione leggera su Canvas salvata dentro il database MongoDB/USB)
function compressImageToDataUrl(file, maxWidth = 900, quality = 0.78) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Lettura file fallita'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('Immagine non valida'));
            img.onload = () => {
                let w = img.width || maxWidth;
                let h = img.height || maxWidth;
                if (w > maxWidth) {
                    h = Math.round(h * (maxWidth / w));
                    w = maxWidth;
                }
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

imagePreview.addEventListener('click', () => fotoInput.click());

fotoInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    imagePreview.innerHTML = '<span class="preview-text">Ottimizzazione foto eterna in corso...</span>';
    try {
        const dataUrl = await compressImageToDataUrl(file, 900, 0.78);
        const kb = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
        fotoPath.value = dataUrl;
        imagePreview.innerHTML = `<img src="${dataUrl}" alt="Preview"><span style="position:absolute;bottom:6px;left:6px;background:rgba(7,23,44,0.85);color:#fde68a;font-size:11px;font-weight:700;padding:3px 8px;border-radius:8px;">📸 Eterna • ${kb} KB</span>`;
        showToast(`Foto ottimizzata (${kb} KB): salvata per sempre con la ricetta!`);
    } catch (err) {
        alert('Errore preparazione foto: ' + err.message);
        imagePreview.innerHTML = '<span class="preview-text">Riprova</span>';
    }
});

// Save Recipe
recipeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const existingRecipe = currentEditId ? allRecipes.find(r => String(r.id) === String(currentEditId)) : null;
    const submitBtn = recipeForm.querySelector('button[type="submit"], .btn-save');
    const origBtnHtml = submitBtn ? submitBtn.innerHTML : '';
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '⏳ Salvataggio su Cloud...';
    }

    const nowTs = Date.now();
    const origineSelect = document.getElementById('origine');
    const origineCustomInput = document.getElementById('origineCustom');
    const resolvedOrigine = (origineSelect && origineSelect.value === '__custom__')
        ? ((origineCustomInput && origineCustomInput.value.trim()) || 'Personale')
        : (origineSelect ? origineSelect.value : 'Personale');

    const newRecipe = {
        id: currentEditId ? String(currentEditId) : String(nowTs),
        titolo: document.getElementById('titolo').value,
        categoria: document.getElementById('categoria').value,
        origine: resolvedOrigine,
        tempo: document.getElementById('recipeTime').value,
        tempo_cottura: document.getElementById('recipeCookTime').value,
        porzioni: document.getElementById('recipePortions').value,
        difficolta: document.getElementById('recipeDifficulty').value,
        costo: document.getElementById('recipeCost').value,
        metodo_cottura: document.getElementById('recipeMethod').value,
        stagionalita: document.getElementById('recipeSeason').value,
        cucina: document.getElementById('recipeCuisine').value,
        ingredienti: document.getElementById('ingredienti').value,
        procedimento: document.getElementById('procedimento').value,
        note: document.getElementById('note').value,
        curiosita: (document.getElementById('curiosita') && document.getElementById('curiosita').value) || '',
        foto: fotoPath.value,
        isHealthy: Boolean(document.getElementById('recipeHealthy') && document.getElementById('recipeHealthy').checked),
        isFavorite: existingRecipe ? Boolean(existingRecipe.isFavorite) : false,
        updatedAt: nowTs
    };

    if (currentEditId) {
        const index = allRecipes.findIndex(r => String(r.id) === String(currentEditId));
        if (index !== -1) allRecipes[index] = newRecipe;
        else allRecipes.unshift(newRecipe);
    } else {
        allRecipes.unshift(newRecipe); // Aggiungi in cima
    }

    // Protezione immediata su dispositivo prima ancora della rete
    try {
        localStorage.setItem('allRecipes_cache', JSON.stringify(allRecipes));
        localStorage.setItem('ricette_sync_pending', 'true');
    } catch (eStorage) {}

    async function postRecipesWithRetry() {
        let lastErr = null;
        for (let attempt = 1; attempt <= 2; attempt++) {
            try {
                const res = await fetch('/api/recipes', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(allRecipes)
                });
                if (!res.ok) throw new Error('HTTP ' + res.status);
                const payload = await res.json().catch(() => ({}));
                if (payload && payload.success === false) {
                    throw new Error(payload.error || 'Salvataggio non confermato');
                }
                return true;
            } catch (err) {
                lastErr = err;
                if (attempt < 2) {
                    await new Promise(resolve => setTimeout(resolve, 1500));
                }
            }
        }
        throw lastErr || new Error('Errore rete');
    }

    try {
        await postRecipesWithRetry();
        localStorage.removeItem('ricette_sync_pending');
        localStorage.setItem('allRecipes_cache', JSON.stringify(allRecipes));
        // Se stiamo salvando sul PC locale (localhost), invia subito anche al Cloud Render per il cellulare
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            fetch('https://milella-suite-un8j.onrender.com/api/recipes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(allRecipes)
            }).catch(() => {});
        }
        recipeModal.classList.remove('active');
        renderRecipes();
        showToast('Ricetta salvata e confermata su Cloud! ✅');
    } catch (err) {
        localStorage.setItem('allRecipes_cache', JSON.stringify(allRecipes));
        localStorage.setItem('ricette_sync_pending', 'true');
        recipeModal.classList.remove('active');
        renderRecipes();
        alert('Connessione lenta o assente: modifica protetta sul dispositivo! Verrà inviata automaticamente al Cloud appena la rete risponde (non andare persa).');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = origBtnHtml;
        }
    }
});

// View Recipe
let currentRecipeId = null;
let currentBasePortions = 1;
let currentDisplayedPortions = 1;
let checkedIngredientIndexes = new Set();

function openViewModal(recipe) {
    if (typeof ChefVoicePlayer !== 'undefined') ChefVoicePlayer.stop();
    currentRecipeId = recipe.id;
    currentBasePortions = parseInt(recipe.porzioni) || 1;
    currentDisplayedPortions = currentBasePortions;
    checkedIngredientIndexes.clear();

    const viewImg = document.getElementById('viewImage');
    if (viewImg) {
        delete viewImg.dataset.triedRicettario;
        viewImg.onerror = function() { ricettaImgFallback(this); };
        viewImg.src = recipe.foto || '/ricettario/hero_banner.jpg';
    }
    
    // Mostriamo sia l'origine che la categoria nella badge (+ bollino Dieta OK se idonea)
    const originText = recipe.origine || 'Non specificata';
    const healthySuffix = isRecipeHealthy(recipe) ? ' | 💚 Amica della Dieta' : '';
    
    document.getElementById('viewCategory').textContent = `🏷️ ${originText} | ${recipe.categoria}${healthySuffix}`;
    document.getElementById('viewTitle').textContent = recipe.titolo;
    
    const cookMins = parseInt(recipe.tempo_cottura) || 0;
    const cookTimerBtn = cookMins > 0
        ? `<br><button type="button" class="magic-timer-btn" data-html2canvas-ignore="true" style="margin-top: 4px;" onclick="startMagicTimer(${cookMins}, 'minuti')">⏱️ Avvia</button>`
        : '';

    // Costruisci Info Bar
    const infoBarHTML = `
        <div class="info-item">
            <span class="info-icon">👨‍🍳</span>
            <div class="info-text"><strong>Difficoltà</strong><br>${recipe.difficolta || 'Media'}</div>
        </div>
        <div class="info-item">
            <span class="info-icon">⏱️</span>
            <div class="info-text"><strong>Tempo prep.</strong><br>${recipe.tempo || '-'}m</div>
        </div>
        <div class="info-item">
            <span class="info-icon">🥘</span>
            <div class="info-text"><strong>Tempo cottura</strong><br>${recipe.tempo_cottura || '-'}m${cookTimerBtn}</div>
        </div>
        <div class="info-item">
            <span class="info-icon">👥</span>
            <div class="info-text">
                <strong>Porzioni</strong><br>
                <div class="portion-controls">
                    <button class="btn-portion" data-html2canvas-ignore="true" onclick="changePortions(-1, event)">-</button>
                    <span id="viewPortionsValue" style="display:inline-block; width: 20px; text-align: center; font-weight: bold;">${currentDisplayedPortions}</span>
                    <button class="btn-portion" data-html2canvas-ignore="true" onclick="changePortions(1, event)">+</button>
                </div>
            </div>
        </div>
        <div class="info-item">
            <span class="info-icon">💶</span>
            <div class="info-text"><strong>Costo</strong><br>${recipe.costo || 'Medio'}</div>
        </div>
        <div class="info-item">
            <span class="info-icon">🍳</span>
            <div class="info-text"><strong>Metodo di cottura</strong><br>${recipe.metodo_cottura || '-'}</div>
        </div>
        <div class="info-item">
            <span class="info-icon">📅</span>
            <div class="info-text"><strong>Stagionalità</strong><br>${recipe.stagionalita || '-'}</div>
        </div>
        <div class="info-item">
            <span class="info-icon">🏳️</span>
            <div class="info-text"><strong>Cucina</strong><br>${recipe.cucina || '-'}</div>
        </div>
    `;
    document.getElementById('viewInfoDetails').innerHTML = infoBarHTML;
    
    // Render Ingredienti con spunta interattiva
    renderIngredientsForView();

    // Procedimento (lista con frecce rosse + timer cliccabili anche su intervalli es. 30-45 minuti)
    const procDiv = document.getElementById('viewInstructionsText');
    procDiv.innerHTML = '';
    const procArray = (recipe.procedimento || '').split('\n').filter(p => p.trim() !== '');
    if (procArray.length > 0) {
        const ul = document.createElement('ul');
        ul.className = 'proc-list';
        procArray.forEach(p => {
            const li = document.createElement('li');
            
            let formattedText = p.replace(/(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?\s*(minuti|minuto|min|ore|ora|secondi|secondo)\b/gi, (match, num1, num2, unit) => {
                const targetNum = (num2 || num1).replace(',', '.');
                return `<button type="button" class="magic-timer-btn" data-html2canvas-ignore="true" onclick="startMagicTimer(${targetNum}, '${unit.toLowerCase()}')" title="Avvia Timer">⏱️ ${match}</button>`;
            });

            li.innerHTML = `<span class="proc-arrow">➔</span> ${formattedText}`;
            ul.appendChild(li);
        });
        procDiv.appendChild(ul);
    }
    
    const notesContainer = document.getElementById('viewNotesContainer');
    if (recipe.note && recipe.note.trim() !== '') {
        notesContainer.style.display = 'block';
        document.getElementById('viewNotesText').textContent = recipe.note;
    } else {
        notesContainer.style.display = 'none';
    }

    const curiositaContainer = document.getElementById('viewCuriositaContainer');
    if (curiositaContainer) {
        if (recipe.curiosita && recipe.curiosita.trim() !== '') {
            curiositaContainer.style.display = 'block';
            document.getElementById('viewCuriositaText').textContent = recipe.curiosita;
        } else {
            curiositaContainer.style.display = 'none';
        }
    }

    viewModal.classList.add('active');
}

function getScaledIngredientsList(recipe, basePortions, displayedPortions) {
    const safeBase = parseInt(basePortions, 10) || 1;
    const safeDisplayed = parseInt(displayedPortions, 10) || safeBase;
    const multiplier = safeDisplayed / safeBase;
    const ingredientsArray = (recipe.ingredienti || '').split('\n').filter(i => i.trim() !== '');

    return ingredientsArray.map(ing => {
        if (multiplier === 1) return ing;
        const match = ing.trim().match(/^([^0-9]*)(\d+(?:[.,]\d+)?)(.*)$/);
        if (!match) return ing;
        const num = parseFloat(match[2].replace(',', '.'));
        const newNum = num * multiplier;
        const newNumStr = newNum % 1 === 0 ? newNum.toString() : newNum.toFixed(1).replace('.', ',');
        return match[1] + newNumStr + match[3];
    });
}

// Ricalcolo Porzioni e Render Ingredienti con Spunta
window.changePortions = function(delta, event) {
    if(event) event.stopPropagation();
    if (currentDisplayedPortions + delta < 1) return; // Minimo 1 porzione
    
    currentDisplayedPortions += delta;
    document.getElementById('viewPortionsValue').textContent = currentDisplayedPortions;
    
    renderIngredientsForView();
};

function renderIngredientsForView() {
    const recipe = allRecipes.find(r => String(r.id) === String(currentRecipeId));
    if (!recipe) return;

    const ingList = document.getElementById('viewIngredientsList');
    const resetBtn = document.getElementById('btnResetIngChecks');
    ingList.innerHTML = '';

    const scaledList = getScaledIngredientsList(recipe, currentBasePortions, currentDisplayedPortions);
    scaledList.forEach((textToDisplay, idx) => {
        const isChecked = checkedIngredientIndexes.has(idx);
        const li = document.createElement('li');
        li.className = 'ingredient-check-item' + (isChecked ? ' checked' : '');
        li.title = 'Clicca per spuntare';

        const box = document.createElement('span');
        box.className = 'ing-check-box';
        box.textContent = isChecked ? '✅' : '⬜';

        const label = document.createElement('span');
        label.className = 'ing-check-text';
        label.textContent = textToDisplay;

        li.appendChild(box);
        li.appendChild(label);
        li.addEventListener('click', () => {
            if (checkedIngredientIndexes.has(idx)) checkedIngredientIndexes.delete(idx);
            else checkedIngredientIndexes.add(idx);
            renderIngredientsForView();
        });
        ingList.appendChild(li);
    });

    if (resetBtn) {
        resetBtn.style.display = checkedIngredientIndexes.size > 0 ? 'inline-flex' : 'none';
    }
}

const btnResetIngChecks = document.getElementById('btnResetIngChecks');
if (btnResetIngChecks) {
    btnResetIngChecks.addEventListener('click', () => {
        checkedIngredientIndexes.clear();
        renderIngredientsForView();
    });
}

// Edit Recipe
btnEditRecipe.addEventListener('click', () => {
    const recipeToEdit = allRecipes.find(r => String(r.id) === String(currentRecipeId));
    if (!recipeToEdit) return;
    if (typeof ChefVoicePlayer !== 'undefined') ChefVoicePlayer.stop();

    viewModal.classList.remove('active');
    
    currentEditId = recipeToEdit.id;
    document.getElementById('modalTitle').textContent = "Modifica Ricetta";
    
    function setSelectValueSafe(selectId, value, fallback) {
        const sel = document.getElementById(selectId);
        if (!sel) return;
        const targetVal = value || fallback || '';
        const hasOpt = Array.from(sel.options).some(opt => opt.value === targetVal);
        if (targetVal && !hasOpt) {
            const extra = document.createElement('option');
            extra.value = targetVal;
            extra.textContent = targetVal;
            const customOpt = sel.querySelector('option[value="__custom__"]');
            if (customOpt) sel.insertBefore(extra, customOpt);
            else sel.appendChild(extra);
        }
        sel.value = targetVal;
    }

    // Pre-fill form
    document.getElementById('titolo').value = recipeToEdit.titolo || '';
    setSelectValueSafe('categoria', recipeToEdit.categoria, 'Primi');
    setSelectValueSafe('origine', recipeToEdit.origine, 'Personale');
    const editOrigineCustom = document.getElementById('origineCustom');
    if (editOrigineCustom) {
        editOrigineCustom.value = '';
        editOrigineCustom.style.display = 'none';
    }
    document.getElementById('recipeTime').value = recipeToEdit.tempo || '';
    document.getElementById('recipeCookTime').value = recipeToEdit.tempo_cottura || '';
    document.getElementById('recipePortions').value = recipeToEdit.porzioni || '';
    setSelectValueSafe('recipeDifficulty', recipeToEdit.difficolta, 'Media');
    setSelectValueSafe('recipeCost', recipeToEdit.costo, 'Medio');
    setSelectValueSafe('recipeMethod', recipeToEdit.metodo_cottura, 'Fornello');
    setSelectValueSafe('recipeSeason', recipeToEdit.stagionalita, 'Tutte le stagioni');
    setSelectValueSafe('recipeCuisine', recipeToEdit.cucina, 'Italiana');
    document.getElementById('ingredienti').value = recipeToEdit.ingredienti || '';
    document.getElementById('procedimento').value = recipeToEdit.procedimento || '';
    document.getElementById('note').value = recipeToEdit.note || '';
    const curiositaEl = document.getElementById('curiosita');
    if (curiositaEl) curiositaEl.value = recipeToEdit.curiosita || '';
    const healthyCb = document.getElementById('recipeHealthy');
    if (healthyCb) healthyCb.checked = isRecipeHealthy(recipeToEdit);
    fotoPath.value = recipeToEdit.foto || '';
    
    previousEditPortions = parseInt(recipeToEdit.porzioni) || 1;
    
    if (recipeToEdit.foto) {
        imagePreview.innerHTML = `<img src="${recipeToEdit.foto}" alt="Preview">`;
    } else {
        imagePreview.innerHTML = '<span class="preview-text">Clicca per caricare una foto</span>';
    }

    recipeModal.classList.add('active');
    const modalContent = recipeModal.querySelector('.modal-content');
    if (modalContent) modalContent.scrollTop = 0;
});

// Delete Recipe
btnDeleteRecipe.addEventListener('click', async () => {
    if (!confirm("Sei sicuro di voler eliminare per sempre questa ricetta?")) return;
    if (typeof ChefVoicePlayer !== 'undefined') ChefVoicePlayer.stop();
    
    // Se c'è una foto, eliminala dal server
    const recipeToDelete = allRecipes.find(r => String(r.id) === String(currentRecipeId));
    if (recipeToDelete && recipeToDelete.foto) {
        const filename = recipeToDelete.foto.split('/').pop();
        try { fetch(`/api/upload/${filename}`, { method: 'DELETE' }); } catch(e){}
    }

    allRecipes = allRecipes.filter(r => String(r.id) !== String(currentRecipeId));
    
    try {
        await fetch('/api/recipes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(allRecipes)
        });
        viewModal.classList.remove('active');
        renderRecipes();
    } catch (e) {
        alert("Errore eliminazione");
    }
});

// Toggle Favorite
window.toggleFavorite = async function(id, event) {
    event.stopPropagation(); // Evita di aprire la modale della ricetta
    const recipe = allRecipes.find(r => String(r.id) === String(id));
    if(recipe) {
        recipe.isFavorite = !recipe.isFavorite;
        recipe.updatedAt = Date.now();
        localStorage.setItem('allRecipes_cache', JSON.stringify(allRecipes));
        localStorage.setItem('ricette_sync_pending', 'true');
        
        try {
            const res = await fetch('/api/recipes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(allRecipes)
            });
            if (res.ok) {
                localStorage.removeItem('ricette_sync_pending');
            }
            renderRecipes(); // Ricarica la griglia per aggiornare il cuore
        } catch (e) {
            console.error("Errore salvataggio preferito", e);
            renderRecipes();
        }
    }
}

// Auto-update ingredients in edit modal when portions change
let previousEditPortions = 1;

document.getElementById('recipePortions').addEventListener('change', function(e) {
    let newPortions = parseInt(this.value);
    if (isNaN(newPortions) || newPortions < 1) return;
    if (previousEditPortions === newPortions) return;
    
    const textarea = document.getElementById('ingredienti');
    let text = textarea.value;
    
    if (text.trim() === '') {
        previousEditPortions = newPortions;
        return;
    }
    
    const multiplier = newPortions / previousEditPortions;
    
    const lines = text.split('\n');
    const newLines = lines.map(line => {
        // Find the first number in the line (e.g. "500", "1.5", "1,5")
        const match = line.match(/^([^0-9]*)(\d+(?:[.,]\d+)?)(.*)$/);
        if (match) {
            let numStr = match[2].replace(',', '.');
            let num = parseFloat(numStr);
            let newNum = num * multiplier;
            // Format to 1 decimal place if not integer
            let newNumStr = newNum % 1 === 0 ? newNum.toString() : newNum.toFixed(1).replace('.', ',');
            return match[1] + newNumStr + match[3];
        }
        return line;
    });
    
    textarea.value = newLines.join('\n');
    previousEditPortions = newPortions;
});

// Helper affidabile per pulsanti - e + (tempo prep, cottura, porzioni)
window.ricettarioStepNumber = function(inputId, delta) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const min = input.min !== '' ? parseInt(input.min, 10) : 0;
    const current = parseInt(input.value, 10);
    const base = Number.isNaN(current) ? min : current;
    const next = Math.max(min, base + delta);
    input.value = next;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
};

// Init
loadRecipes();

// ==========================================
// FOCUS MODE LOGIC
// ==========================================
const btnFocusMode = document.getElementById('btnFocusMode');
const focusModal = document.getElementById('focusModal');
const btnCloseFocus = document.getElementById('btnCloseFocus');

btnFocusMode.addEventListener('click', () => {
    const recipe = allRecipes.find(r => r.id === currentRecipeId);
    if(!recipe) return;
    
    document.getElementById('focusTitle').textContent = recipe.titolo;
    
    const ingredientsArray = recipe.ingredienti.split('\n').filter(i => i.trim() !== '');
    const multiplier = currentDisplayedPortions / currentBasePortions;
    
    let ingHtml = '';
    ingredientsArray.forEach(ing => {
        let textToDisplay = ing;
        if (multiplier !== 1) {
            const match = ing.trim().match(/^([^0-9]*)(\d+(?:[.,]\d+)?)(.*)$/);
            if (match) {
                let numStr = match[2].replace(',', '.'); 
                let num = parseFloat(numStr);
                let newNum = num * multiplier;
                let newNumStr = newNum % 1 === 0 ? newNum.toString() : newNum.toFixed(1).replace('.', ',');
                textToDisplay = match[1] + newNumStr + match[3];
            }
        }
        ingHtml += `<li>${textToDisplay}</li>`;
    });
    document.getElementById('focusIngredientsList').innerHTML = ingHtml;
    
    // Procedimento Step-by-Step
    let stepsArray = recipe.procedimento.split('\n').filter(p => p.trim() !== '');
    if (stepsArray.length === 1) {
        // Se c'è un solo enorme blocco di testo, proviamo a dividerlo per punti.
        stepsArray = recipe.procedimento.split(/(?<=\.)\s+/).filter(p => p.trim() !== '');
    }
    focusStepsArray = stepsArray;
    currentFocusStep = 0;
    
    renderFocusStep();
    
    // Aggiorna le statistiche quando si cucina
    if (typeof trackCookedRecipe === 'function') {
        trackCookedRecipe(recipe);
    }
    
    focusModal.classList.add('active');
});

let focusStepsArray = [];
let currentFocusStep = 0;

function renderFocusStep() {
    if (focusStepsArray.length === 0) {
        document.getElementById('focusCurrentStepText').innerHTML = "Nessun procedimento inserito.";
        document.getElementById('focusStepCounter').textContent = "-";
        return;
    }
    
    const p = focusStepsArray[currentFocusStep];
    // Cerca pattern come "15 minuti" o "30 min" e crea un timer cliccabile
    const pWithTimers = p.replace(/(\d+(?:[.,]\d+)?)\s*(minuti|minuto|min)\b/gi, (match, num) => {
        return `<span class="smart-timer" onclick="startSmartTimer(${num.replace(',', '.')}, event)">⏱️ ${match}</span>`;
    });
    
    // Riproduce l'animazione forzando un reflow
    const stepTextEl = document.getElementById('focusCurrentStepText');
    stepTextEl.style.animation = 'none';
    stepTextEl.offsetHeight; // trigger reflow
    stepTextEl.style.animation = null; 
    
    // Riduce la dimensione del testo se il passaggio è molto lungo
    if (p.length > 250) {
        stepTextEl.style.fontSize = '1.8rem';
    } else if (p.length > 120) {
        stepTextEl.style.fontSize = '2.5rem';
    } else {
        stepTextEl.style.fontSize = '3.5rem';
    }
    
    stepTextEl.innerHTML = pWithTimers;
    
    document.getElementById('focusStepCounter').textContent = `Passo ${currentFocusStep + 1} di ${focusStepsArray.length}`;
    
    document.getElementById('btnFocusPrev').disabled = (currentFocusStep === 0);
    document.getElementById('btnFocusNext').disabled = (currentFocusStep === focusStepsArray.length - 1);
}

document.getElementById('btnFocusNext').addEventListener('click', () => {
    if (currentFocusStep < focusStepsArray.length - 1) {
        currentFocusStep++;
        renderFocusStep();
        if (focusAutoRead) {
            ChefVoicePlayer.playFocusStep(focusStepsArray[currentFocusStep], currentFocusStep, focusStepsArray.length);
        }
    }
});

document.getElementById('btnFocusPrev').addEventListener('click', () => {
    if (currentFocusStep > 0) {
        currentFocusStep--;
        renderFocusStep();
        if (focusAutoRead) {
            ChefVoicePlayer.playFocusStep(focusStepsArray[currentFocusStep], currentFocusStep, focusStepsArray.length);
        }
    }
});

// ==========================================
// MOTORE VOCALE NATURALE HD "CHEF" (ELSA / ISABELLA / DIEGO)
// ==========================================
const CHEF_VOICES = {
    elsa: { id: "elsa", label: "Elsa", title: "Elsa (CareAssist HD)" },
    isabella: { id: "isabella", label: "Isabella", title: "Isabella (Calda HD)" },
    diego: { id: "diego", label: "Diego", title: "Diego (Chef HD)" }
};

let selectedChefVoice = localStorage.getItem("ricettario_voice") || "elsa";
if (!CHEF_VOICES[selectedChefVoice]) selectedChefVoice = "elsa";
let focusAutoRead = localStorage.getItem("ricettario_focus_autoread") === "true";

function getActiveChefVoice() {
    return CHEF_VOICES[selectedChefVoice] || CHEF_VOICES.elsa;
}

function normalizzaTestoCulinario(rawStr) {
    let txt = String(rawStr || "");
    txt = txt.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, " ");
    txt = txt.replace(/[➔•*]/g, " ");
    txt = txt.replace(/(\d+(?:[.,]\d+)?)\s*(gr\.?|g)\b/gi, "$1 grammi");
    txt = txt.replace(/(\d+(?:[.,]\d+)?)\s*kg\b/gi, "$1 chili");
    txt = txt.replace(/(\d+(?:[.,]\d+)?)\s*ml\b/gi, "$1 millilitri");
    txt = txt.replace(/(\d+(?:[.,]\d+)?)\s*cl\b/gi, "$1 centilitri");
    txt = txt.replace(/(\d+(?:[.,]\d+)?)\s*min\.?\b/gi, "$1 minuti");
    txt = txt.replace(/\bq\.?\s*b\.?\b/gi, "quanto basta");
    txt = txt.replace(/\bcucch\.?\b/gi, "cucchiai");
    txt = txt.replace(/\bEVO\b/g, "extravergine d'oliva");
    txt = txt.replace(/\ba\.?\s*C\.?/g, "avanti Cristo");
    txt = txt.replace(/\bd\.?\s*C\.?/g, "dopo Cristo");
    txt = txt.replace(/(\d+(?:[.,]\d+)?)\s*°\s*C?\b/gi, "$1 gradi");
    txt = txt.replace(/\s+/g, " ").trim();
    return txt;
}

function spezzaTestoNaturale(text, maxLen = 390) {
    const clean = normalizzaTestoCulinario(text);
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];
    const parts = clean.split(/(?<=[.!?])\s+/);
    const chunks = [];
    let current = "";
    for (const part of parts) {
        if ((current + " " + part).trim().length <= maxLen) {
            current = (current + " " + part).trim();
        } else {
            if (current) chunks.push(current);
            if (part.length <= maxLen) {
                current = part;
            } else {
                const sub = part.split(/(?<=[,;:])\s+/);
                let subCur = "";
                for (const s of sub) {
                    if ((subCur + " " + s).trim().length <= maxLen) {
                        subCur = (subCur + " " + s).trim();
                    } else {
                        if (subCur) chunks.push(subCur);
                        subCur = s;
                    }
                }
                current = subCur;
            }
        }
    }
    if (current) chunks.push(current);
    return chunks;
}

function scaleIngredientLine(line, multiplier) {
    if (!multiplier || multiplier === 1) return line.trim();
    const match = line.trim().match(/^([^0-9]*)(\d+(?:[.,]\d+)?)(.*)$/);
    if (!match) return line.trim();
    const num = parseFloat(match[2].replace(",", "."));
    const scaled = num * multiplier;
    const scaledStr = scaled % 1 === 0 ? String(scaled) : scaled.toFixed(1).replace(".", ",");
    return (match[1] + scaledStr + match[3]).trim();
}

function buildAppetizingChefSegments(recipe, displayedPortions, basePortions) {
    const segments = [];
    const cat = String(recipe.categoria || "").toLowerCase();
    let introHook = "Oggi portiamo in tavola un piatto davvero speciale, di quelli che profumano tutta la casa:";
    if (cat.includes("primi")) introHook = "Oggi ai fornelli prepariamo un primo piatto caldo, avvolgente e irresistibile:";
    else if (cat.includes("secondi")) introHook = "Oggi ci dedichiamo a un secondo ricco di sapore, morbido e succulento:";
    else if (cat.includes("dolci")) introHook = "Oggi accendiamo il forno per una dolce coccola profumata che conquista al primo morso:";
    else if (cat.includes("antipast")) introHook = "Cominciamo stuzzicando l'appetito con una sfiziosa bontà da condividere:";
    else if (cat.includes("contorn")) introHook = "Accompagniamo il pasto con un contorno gustoso, profumato e colorato:";
    else if (cat.includes("lievitat")) introHook = "Mettiamo le mani in pasta per sfornare qualcosa di caldo e fragrante:";

    const tPrep = parseInt(recipe.tempo, 10) || 0;
    const tCott = parseInt(recipe.tempo_cottura, 10) || 0;
    let timeText = "";
    if (tPrep > 0 && tCott > 0) timeText = `Calcola circa ${tPrep} minuti per preparare il tagliere e ${tCott} minuti di cottura.`;
    else if (tPrep > 0) timeText = `Si prepara in appena ${tPrep} minuti.`;
    else if (tCott > 0) timeText = `Cuoce dolcemente in ${tCott} minuti.`;

    const portCount = displayedPortions || parseInt(recipe.porzioni, 10) || 0;
    const portText = portCount > 0 ? `Ecco le dosi giuste per ${portCount} ${portCount === 1 ? "persona" : "persone"}.` : "";
    const originText = recipe.origine ? `Una ricetta ${recipe.origine}.` : "";

    segments.push({
        label: "🍽️ Presentazione del piatto",
        text: normalizzaTestoCulinario(`${introHook} ${recipe.titolo}. ${originText} ${timeText} ${portText}`)
    });

    const baseP = parseInt(basePortions, 10) || parseInt(recipe.porzioni, 10) || 1;
    const mult = (displayedPortions && baseP) ? (displayedPortions / baseP) : 1;
    const ingLines = String(recipe.ingredienti || "").split("\n").map(l => scaleIngredientLine(l, mult)).filter(Boolean);
    if (ingLines.length > 0) {
        const ingSpeech = "Prepariamo sul tagliere tutti gli ingredienti freschi: " + ingLines.join(", ") + ".";
        spezzaTestoNaturale(ingSpeech, 380).forEach((chunk) => {
            segments.push({ label: "🥕 Ingredienti sul tagliere", text: chunk });
        });
    }

    let steps = String(recipe.procedimento || "").split("\n").map(s => s.trim()).filter(Boolean);
    if (steps.length === 1) {
        steps = String(recipe.procedimento || "").split(/(?<=\.)\s+/).map(s => s.trim()).filter(Boolean);
    }
    if (steps.length > 0) {
        const connectors = ["Per prima cosa,", "Subito dopo,", "Poi,", "A questo punto,", "Proseguiamo:", "Infine,"];
        const voicedSteps = steps.map((s, idx) => {
            const cleanedStep = s.replace(/^\d+[\.)]\s*/, "");
            const conn = idx === 0 ? connectors[0] : (idx === steps.length - 1 ? connectors[5] : connectors[1 + ((idx - 1) % 4)]);
            return `${conn} ${cleanedStep}`;
        });
        const procSpeech = "E adesso accendiamo i fornelli e lasciamoci avvolgere dal profumo! " + voicedSteps.join(" ");
        spezzaTestoNaturale(procSpeech, 390).forEach((chunk) => {
            segments.push({ label: "🔥 Ai fornelli passo dopo passo", text: chunk });
        });
    }

    if (recipe.curiosita && recipe.curiosita.trim()) {
        spezzaTestoNaturale(`Una piccola curiosità sulla storia di questo piatto: ${recipe.curiosita.trim()}`, 390).forEach((chunk) => {
            segments.push({ label: "📜 Storia & Curiosità", text: chunk });
        });
    }

    const notePart = (recipe.note && recipe.note.trim())
        ? `Un piccolo segreto di casa per renderlo davvero speciale: ${recipe.note.trim()}. `
        : "";
    segments.push({
        label: "✨ Segreti & Buon appetito!",
        text: normalizzaTestoCulinario(`${notePart}Il profumo in cucina parla già da solo: porta subito in tavola e... buon appetito!`)
    });

    return segments;
}

const ChefVoicePlayer = {
    sessionId: 0,
    isPlaying: false,
    isPaused: false,
    mode: null, // 'view' | 'focus' | 'card'
    activeRecipeId: null,
    audio: null,
    objectUrls: [],
    prefetched: new Map(),

    async fetchSegmentUrl(text, voiceId) {
        const key = `${voiceId}::${text}`;
        if (this.prefetched.has(key)) {
            return await this.prefetched.get(key);
        }
        const p = (async () => {
            const url = `/api/tts-umano?voice=${encodeURIComponent(voiceId)}&text=${encodeURIComponent(text)}`;
            const res = await fetch(url);
            if (!res.ok) throw new Error("HTTP " + res.status);
            const blob = await res.blob();
            if (!blob || blob.size < 200) throw new Error("Audio vuoto");
            const objUrl = URL.createObjectURL(blob);
            this.objectUrls.push(objUrl);
            return objUrl;
        })();
        this.prefetched.set(key, p);
        return await p;
    },

    stop(silent) {
        this.sessionId++;
        this.isPlaying = false;
        this.isPaused = false;
        const oldMode = this.mode;
        this.mode = null;
        this.activeRecipeId = null;

        if (this.audio) {
            try { this.audio.pause(); this.audio.src = ""; } catch (e) {}
            this.audio = null;
        }
        if ("speechSynthesis" in window) {
            try { window.speechSynthesis.cancel(); } catch (e) {}
        }
        this.prefetched.clear();
        this.objectUrls.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} });
        this.objectUrls = [];

        if (!silent) {
            this.updateUiIdle(oldMode);
        }
    },

    togglePause() {
        if (!this.isPlaying) return;
        if (this.audio) {
            if (this.audio.paused) {
                this.audio.play().catch(() => {});
                this.isPaused = false;
            } else {
                this.audio.pause();
                this.isPaused = true;
            }
        } else if ("speechSynthesis" in window) {
            if (this.isPaused) {
                window.speechSynthesis.resume();
                this.isPaused = false;
            } else {
                window.speechSynthesis.pause();
                this.isPaused = true;
            }
        }
        this.updatePauseBtn();
    },

    updatePauseBtn() {
        const btnPause = document.getElementById("btnChefPause");
        if (!btnPause) return;
        if (this.isPlaying && this.mode === "view") {
            btnPause.style.display = "inline-flex";
            btnPause.textContent = this.isPaused ? "▶️ Riprendi" : "⏸️ Pausa";
        } else {
            btnPause.style.display = "none";
        }
    },

    updateStatus(mode, text) {
        if (mode === "view") {
            const el = document.getElementById("chefAudioStatus");
            if (el) el.textContent = text;
        } else if (mode === "focus") {
            const el = document.getElementById("focusAudioStatus");
            if (el) el.textContent = text;
        }
    },

    updateUiIdle() {
        const vName = getActiveChefVoice().label;
        const btnFull = document.getElementById("btnChefReadFull");
        if (btnFull) {
            btnFull.classList.remove("is-playing");
            btnFull.textContent = `🔊 Ascolta ${vName} — Presenta il Piatto`;
        }
        const btnPause = document.getElementById("btnChefPause");
        if (btnPause) btnPause.style.display = "none";

        const statusView = document.getElementById("chefAudioStatus");
        if (statusView) {
            statusView.textContent = `✨ ${vName} è pronta a raccontarti profumi, ingredienti e preparazione passo dopo passo.`;
        }

        const btnRead = document.getElementById("btnReadAloud");
        if (btnRead) {
            btnRead.classList.remove("is-playing");
            btnRead.textContent = `🔊 ${vName} legge questo passo`;
        }
        const statusFocus = document.getElementById("focusAudioStatus");
        if (statusFocus) statusFocus.textContent = "";

        document.querySelectorAll(".recipe-card.speaking").forEach(c => c.classList.remove("speaking"));
        document.querySelectorAll(".card-voice-btn.speaking").forEach(b => {
            b.classList.remove("speaking");
            b.textContent = "🔊";
        });
        const btnSpeakCur = document.getElementById("btnSpeakCuriosita");
        if (btnSpeakCur) {
            btnSpeakCur.classList.remove("is-playing");
            btnSpeakCur.textContent = `🔊 Ascolta con ${vName}`;
        }
    },

    playOfflineFallback(segments, mySession, mode) {
        return new Promise((resolve) => {
            if (!("speechSynthesis" in window)) {
                showToast("Sintesi vocale non supportata su questo dispositivo.");
                resolve();
                return;
            }
            this.updateStatus(mode, "📡 Modalità offline: lettura con voce del dispositivo");
            const voices = window.speechSynthesis.getVoices() || [];
            const itVoice = voices.find(v => (v.lang || "").toLowerCase().startsWith("it")) || null;
            let idx = 0;
            const next = () => {
                if (this.sessionId !== mySession) { resolve(); return; }
                if (idx >= segments.length) { resolve(); return; }
                const seg = segments[idx++];
                const utt = new SpeechSynthesisUtterance(seg.text);
                utt.lang = "it-IT";
                utt.rate = 0.94;
                if (itVoice) utt.voice = itVoice;
                utt.onend = () => next();
                utt.onerror = () => resolve();
                window.speechSynthesis.speak(utt);
            };
            next();
        });
    },

    async playSegments(segments, mode, recipeId) {
        this.stop(true);
        const mySession = this.sessionId;
        const voiceId = getActiveChefVoice().id;
        const vName = getActiveChefVoice().label;

        this.isPlaying = true;
        this.isPaused = false;
        this.mode = mode;
        this.activeRecipeId = recipeId || null;

        if (mode === "view") {
            const btnFull = document.getElementById("btnChefReadFull");
            if (btnFull) {
                btnFull.classList.add("is-playing");
                btnFull.textContent = `⏹️ Ferma ${vName}`;
            }
            this.updatePauseBtn();
        } else if (mode === "focus") {
            const btnRead = document.getElementById("btnReadAloud");
            if (btnRead) {
                btnRead.classList.add("is-playing");
                btnRead.textContent = `⏹️ Ferma ${vName}`;
            }
        } else if (mode === "card" && recipeId) {
            const cardEl = document.querySelector(`.recipe-card[data-recipe-id="${recipeId}"]`);
            if (cardEl) {
                cardEl.classList.add("speaking");
                const vBtn = cardEl.querySelector(".card-voice-btn");
                if (vBtn) { vBtn.classList.add("speaking"); vBtn.textContent = "⏹️"; }
            }
        }

        // Sblocca elemento Audio sincrono dentro il gesto utente (risolve blocco autoplay Android/iOS dopo fetch)
        if (!this.sharedAudio) {
            this.sharedAudio = new Audio();
        }
        try {
            this.sharedAudio.src = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
            const unlockP = this.sharedAudio.play();
            if (unlockP && typeof unlockP.catch === "function") unlockP.catch(() => {});
        } catch (e) {}

        try {
            for (let i = 0; i < segments.length; i++) {
                if (this.sessionId !== mySession) return;
                const seg = segments[i];
                this.updateStatus(mode, `🎙️ ${vName} HD • ${seg.label} (${i + 1}/${segments.length})`);

                if (i + 1 < segments.length) {
                    this.fetchSegmentUrl(segments[i + 1].text, voiceId).catch(() => {});
                }

                const audioUrl = await this.fetchSegmentUrl(seg.text, voiceId);
                if (this.sessionId !== mySession) return;

                if (mode === "curiosita") {
                    const btnCur = document.getElementById("btnSpeakCuriosita");
                    if (btnCur) btnCur.textContent = `⏹️ Ferma ${vName} HD`;
                }

                await new Promise((resolve, reject) => {
                    const aud = this.sharedAudio || new Audio();
                    aud.onended = null;
                    aud.onerror = null;
                    aud.src = audioUrl;
                    aud.playbackRate = 1.0;
                    this.audio = aud;
                    aud.onended = () => resolve();
                    aud.onerror = () => reject(new Error("Errore audio"));
                    aud.play().catch(reject);
                });

                if (this.sessionId !== mySession) return;
                if (i < segments.length - 1) {
                    await new Promise(r => setTimeout(r, 280));
                }
            }
        } catch (err) {
            if (this.sessionId !== mySession) return;
            await this.playOfflineFallback(segments, mySession, mode);
        }

        if (this.sessionId === mySession) {
            this.stop(false);
        }
    },

    playRecipe(recipe, mode, displayedPortions, basePortions) {
        if (!recipe) return;
        const segments = buildAppetizingChefSegments(recipe, displayedPortions, basePortions);
        return this.playSegments(segments, mode, recipe.id);
    },

    playFocusStep(stepText, stepIdx, totalSteps) {
        if (!stepText) return;
        const cleaned = String(stepText).replace(/^\d+[\.)]\s*/, "");
        const intro = stepIdx === 0
            ? "Partiamo con il primo passo:"
            : (stepIdx === totalSteps - 1 ? `Ultimo passo, numero ${stepIdx + 1} di ${totalSteps}:` : `Passo ${stepIdx + 1} di ${totalSteps}:`);
        const outro = stepIdx === totalSteps - 1 ? " E con questo il piatto è pronto: buon appetito!" : "";
        const chunks = spezzaTestoNaturale(`${intro} ${cleaned}${outro}`, 390);
        const segments = chunks.map(c => ({ label: `Passo ${stepIdx + 1} di ${totalSteps}`, text: c }));
        return this.playSegments(segments, "focus", currentRecipeId);
    }
};

function syncVoiceSelectors() {
    const voiceObj = getActiveChefVoice();
    const headerSel = document.getElementById("headerVoiceSelect");
    const chefSel = document.getElementById("chefVoiceSelect");
    if (headerSel) headerSel.value = voiceObj.id;
    if (chefSel) chefSel.value = voiceObj.id;

    const heroSub = document.getElementById("heroSubtitleText");
    if (heroSub) {
        heroSub.textContent = `Profumi, ricordi e l'arte di cucinare col cuore — con la voce HD di ${voiceObj.label}.`;
    }
    if (!ChefVoicePlayer.isPlaying) {
        ChefVoicePlayer.updateUiIdle();
    }
    document.querySelectorAll(".card-voice-btn").forEach(btn => {
        if (!btn.classList.contains("speaking")) {
            btn.title = `Ascolta ricetta con ${voiceObj.label}`;
        }
    });
}

function handleVoiceSelectionChange(newVoice) {
    if (!CHEF_VOICES[newVoice]) return;
    selectedChefVoice = newVoice;
    localStorage.setItem("ricettario_voice", newVoice);
    const wasPlaying = ChefVoicePlayer.isPlaying;
    if (wasPlaying) ChefVoicePlayer.stop();
    syncVoiceSelectors();
    showToast(`Voce Chef impostata: ${getActiveChefVoice().title}`);
}

const headerVoiceSelect = document.getElementById("headerVoiceSelect");
if (headerVoiceSelect) {
    headerVoiceSelect.addEventListener("change", (e) => handleVoiceSelectionChange(e.target.value));
}
const chefVoiceSelect = document.getElementById("chefVoiceSelect");
if (chefVoiceSelect) {
    chefVoiceSelect.addEventListener("change", (e) => handleVoiceSelectionChange(e.target.value));
}

const btnChefReadFull = document.getElementById("btnChefReadFull");
if (btnChefReadFull) {
    btnChefReadFull.addEventListener("click", () => {
        if (ChefVoicePlayer.isPlaying && ChefVoicePlayer.mode === "view") {
            ChefVoicePlayer.stop();
            return;
        }
        const recipe = allRecipes.find(r => r.id === currentRecipeId);
        if (recipe) {
            ChefVoicePlayer.playRecipe(recipe, "view", currentDisplayedPortions, currentBasePortions);
        }
    });
}

const btnChefPause = document.getElementById("btnChefPause");
if (btnChefPause) {
    btnChefPause.addEventListener("click", () => ChefVoicePlayer.togglePause());
}

window.speakRecipeFromCard = function(id, event) {
    if (event) event.stopPropagation();
    if (ChefVoicePlayer.isPlaying && ChefVoicePlayer.mode === "card" && ChefVoicePlayer.activeRecipeId === id) {
        ChefVoicePlayer.stop();
        return;
    }
    const recipe = allRecipes.find(r => r.id === id);
    if (!recipe) return;
    showToast(`🎙️ ${getActiveChefVoice().label} presenta: ${recipe.titolo}`);
    ChefVoicePlayer.playRecipe(recipe, "card", parseInt(recipe.porzioni, 10) || 1, parseInt(recipe.porzioni, 10) || 1);
};

const btnReadAloud = document.getElementById("btnReadAloud");
if (btnReadAloud) {
    btnReadAloud.addEventListener("click", () => {
        if (ChefVoicePlayer.isPlaying && ChefVoicePlayer.mode === "focus") {
            ChefVoicePlayer.stop();
            return;
        }
        if (focusStepsArray.length > 0) {
            ChefVoicePlayer.playFocusStep(focusStepsArray[currentFocusStep], currentFocusStep, focusStepsArray.length);
        } else {
            showToast("Nessun passaggio da leggere.");
        }
    });
}

const btnFocusAutoRead = document.getElementById("btnFocusAutoRead");
function updateFocusAutoBtn() {
    if (!btnFocusAutoRead) return;
    btnFocusAutoRead.classList.toggle("active", focusAutoRead);
    btnFocusAutoRead.textContent = focusAutoRead ? "🔁 Auto-lettura: ON" : "🔁 Auto-lettura: OFF";
}
if (btnFocusAutoRead) {
    updateFocusAutoBtn();
    btnFocusAutoRead.addEventListener("click", () => {
        focusAutoRead = !focusAutoRead;
        localStorage.setItem("ricettario_focus_autoread", String(focusAutoRead));
        updateFocusAutoBtn();
        showToast(focusAutoRead ? "Auto-lettura passi attivata" : "Auto-lettura passi disattivata");
    });
}
syncVoiceSelectors();

// Timer Logic
window.startSmartTimer = function(minutes, event) {
    if(event) event.stopPropagation();
    
    const container = document.getElementById('activeTimersContainer');
    const timerId = 'timer_' + Date.now();
    let secondsLeft = minutes * 60;
    
    const timerDiv = document.createElement('div');
    timerDiv.className = 'active-timer';
    timerDiv.id = timerId;
    timerDiv.innerHTML = `
        <span class="timer-time" id="time_${timerId}">${formatTime(secondsLeft)}</span>
        <button class="timer-close" onclick="stopSmartTimer('${timerId}')">&times;</button>
    `;
    container.appendChild(timerDiv);
    
    const interval = setInterval(() => {
        secondsLeft--;
        const timeSpan = document.getElementById(`time_${timerId}`);
        if(timeSpan) {
            timeSpan.textContent = formatTime(secondsLeft);
        }
        
        if (secondsLeft <= 0) {
            clearInterval(interval);
            timerDiv.style.background = '#4CAF50';
            timerDiv.style.color = 'white';
            timerDiv.innerHTML = `<span>Tempo Scaduto! 🛎️</span> <button class="timer-close" onclick="stopSmartTimer('${timerId}')">&times;</button>`;
            showToast(`Il timer da ${minutes} minuti è scaduto! 🛎️`);
        }
    }, 1000);
    
    timerDiv.dataset.intervalId = interval;
}

window.stopSmartTimer = function(timerId) {
    const timerDiv = document.getElementById(timerId);
    if(timerDiv) {
        clearInterval(timerDiv.dataset.intervalId);
        timerDiv.remove();
    }
}

function formatTime(totalSeconds) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
}

btnCloseFocus.addEventListener('click', () => {
    focusModal.classList.remove('active');
    if (typeof ChefVoicePlayer !== 'undefined') {
        ChefVoicePlayer.stop();
    } else if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
    }
});

// ==========================================
// PLANNER LOGIC
// ==========================================
let currentPlanRecipeId = null;
const assignDayModal = document.getElementById('assignDayModal');
const assignDaySelect = document.getElementById('assignDaySelect');
const btnOpenPlanner = document.getElementById('btnOpenPlanner');
const plannerModal = document.getElementById('plannerModal');
const btnClosePlanner = document.getElementById('btnClosePlanner');
const btnPlannerToShopping = document.getElementById('btnPlannerToShopping');

window.openAssignDayModal = function(id, event) {
    event.stopPropagation();
    currentPlanRecipeId = id;
    assignDayModal.classList.add('active');
}

document.getElementById('btnConfirmAssignDay').addEventListener('click', () => {
    const day = assignDaySelect.value;
    if(currentPlanRecipeId) {
        mealPlan[day].push(currentPlanRecipeId);
        localStorage.setItem('mealPlan', JSON.stringify(mealPlan));
        showToast("Aggiunta al menu settimanale! 📅");
    }
    assignDayModal.classList.remove('active');
});

document.getElementById('btnCancelAssignDay').addEventListener('click', () => {
    assignDayModal.classList.remove('active');
});

btnOpenPlanner.addEventListener('click', () => {
    renderPlanner();
    plannerModal.classList.add('active');
});

btnClosePlanner.addEventListener('click', () => {
    plannerModal.classList.remove('active');
});

window.removePlanRecipe = function(day, index) {
    mealPlan[day].splice(index, 1);
    localStorage.setItem('mealPlan', JSON.stringify(mealPlan));
    renderPlanner();
}

window.openPlannerRecipe = function(id) {
    const r = allRecipes.find(rec => String(rec.id) === String(id));
    if (r) {
        document.getElementById('plannerModal').classList.remove('active');
        openViewModal(r);
    }
}

window.addPlanRecipeQuick = function(day, selectEl) {
    if (!selectEl || !selectEl.value) return;
    const id = selectEl.value;
    if (!Array.isArray(mealPlan[day])) mealPlan[day] = [];
    mealPlan[day].push(id);
    localStorage.setItem('mealPlan', JSON.stringify(mealPlan));
    renderPlanner();
    showToast("Piatto aggiunto al Menu Settimanale! 📅");
};

function renderPlanner() {
    const grid = document.getElementById('plannerGrid');
    const badgeEl = document.getElementById('plannerStatsBadge');
    grid.innerHTML = '';
    const days = ['lunedi', 'martedi', 'mercoledi', 'giovedi', 'venerdi', 'sabato', 'domenica'];
    const dayLabels = {
        lunedi: 'Lunedì',
        martedi: 'Martedì',
        mercoledi: 'Mercoledì',
        giovedi: 'Giovedì',
        venerdi: 'Venerdì',
        sabato: 'Sabato',
        domenica: 'Domenica'
    };

    const sortedRecipes = [...allRecipes].sort((a, b) => (a.titolo || '').localeCompare(b.titolo || '', 'it'));
    const optionsHtml = sortedRecipes.map(r => {
        const badge = r.dietaOk ? '💚 ' : '';
        const safeTit = String(r.titolo || '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
        return `<option value="${String(r.id).replace(/"/g, '&quot;')}">${badge}${safeTit}</option>`;
    }).join('');

    let totalPlanned = 0;
    let totalHealthy = 0;

    days.forEach(day => {
        const col = document.createElement('div');
        col.className = 'planner-day';
        let inner = `<h4>${dayLabels[day] || day}</h4>`;
        const dayList = Array.isArray(mealPlan[day]) ? mealPlan[day] : [];

        if (dayList.length === 0) {
            inner += `<p style="text-align:center; color:#999; font-size: 0.9rem; margin: 0.8rem 0;">Vuoto</p>`;
        } else {
            dayList.forEach((id, index) => {
                const recipe = allRecipes.find(r => String(r.id) === String(id));
                if (recipe) {
                    totalPlanned++;
                    if (recipe.dietaOk) totalHealthy++;
                    const dietIcon = recipe.dietaOk ? '💚 ' : '';
                    const safeTitle = String(recipe.titolo || '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
                    inner += `
                        <div class="planner-recipe" onclick="openPlannerRecipe('${String(recipe.id).replace(/'/g, "\\'")}')" style="cursor: pointer; transition: 0.2s;" onmouseover="this.style.background='#fdfbf7'" onmouseout="this.style.background='white'">
                            <span class="planner-recipe-title">${dietIcon}${safeTitle}</span>
                            <button class="planner-recipe-del" onclick="event.stopPropagation(); removePlanRecipe('${day}', ${index})" title="Rimuovi">×</button>
                        </div>
                    `;
                }
            });
        }

        inner += `
            <select class="planner-quick-add" onchange="addPlanRecipeQuick('${day}', this)" title="Aggiungi ricetta a ${dayLabels[day] || day}">
                <option value="">+ Aggiungi piatto...</option>
                ${optionsHtml}
            </select>
        `;
        col.innerHTML = inner;
        grid.appendChild(col);
    });

    if (badgeEl) {
        badgeEl.textContent = `${totalPlanned} piatt${totalPlanned === 1 ? 'o' : 'i'} pianificat${totalPlanned === 1 ? 'o' : 'i'} • ${totalHealthy} 💚 Dieta OK`;
    }
}

document.getElementById('btnPlannerWhatsApp')?.addEventListener('click', () => {
    const days = ['lunedi', 'martedi', 'mercoledi', 'giovedi', 'venerdi', 'sabato', 'domenica'];
    const labels = { lunedi: 'Lunedì', martedi: 'Martedì', mercoledi: 'Mercoledì', giovedi: 'Giovedì', venerdi: 'Venerdì', sabato: 'Sabato', domenica: 'Domenica' };
    const lines = ['🍽️ *MENU DELLA SETTIMANA - FAMIGLIA MILELLA*', ''];
    let count = 0;
    days.forEach(d => {
        const items = (mealPlan[d] || []).map(id => allRecipes.find(r => String(r.id) === String(id))).filter(Boolean);
        if (items.length) {
            count += items.length;
            lines.push(`📅 *${labels[d]}:* ` + items.map(r => (r.dietaOk ? '💚 ' : '') + r.titolo).join(', '));
        }
    });
    if (count === 0) {
        alert('Aggiungi prima qualche ricetta al Menu Settimanale!');
        return;
    }
    window.open('https://wa.me/?text=' + encodeURIComponent(lines.join('\n')), '_blank');
});

document.getElementById('btnPlannerClear')?.addEventListener('click', () => {
    if (!confirm('Vuoi svuotare tutto il Menu Settimanale?')) return;
    Object.keys(mealPlan).forEach(d => { mealPlan[d] = []; });
    localStorage.setItem('mealPlan', JSON.stringify(mealPlan));
    renderPlanner();
    showToast('Menu settimanale svuotato.', 'info');
});

btnPlannerToShopping.addEventListener('click', () => {
    let count = 0;
    for(let day in mealPlan) {
        mealPlan[day].forEach(id => {
            shoppingListRecipeIds.add(id);
            count++;
            // Track in stats
            const r = allRecipes.find(x => x.id === id);
            if(r) trackCookedRecipe(r);
        });
    }
    if (count > 0) {
        updateFAB();
        renderRecipes();
        plannerModal.classList.remove('active');
        generateShoppingList();
        document.getElementById('shoppingModal').classList.add('active');
        showToast("Ricette importate nella Spesa! 🛒");
    } else {
        alert("Il menu settimanale è vuoto!");
    }
});

// ==========================================
// STATS LOGIC
// ==========================================
function trackCookedRecipe(recipe) {
    recipeStats.totalCooked++;
    
    if(!recipeStats.recipes[recipe.id]) {
        recipeStats.recipes[recipe.id] = 0;
    }
    recipeStats.recipes[recipe.id]++;
    
    const cat = recipe.categoria;
    if(!recipeStats.categories[cat]) {
        recipeStats.categories[cat] = 0;
    }
    recipeStats.categories[cat]++;
    
    localStorage.setItem('recipeStats', JSON.stringify(recipeStats));
}

const btnOpenStats = document.getElementById('btnOpenStats');
const statsModal = document.getElementById('statsModal');
const btnCloseStats = document.getElementById('btnCloseStats');

if(btnOpenStats) {
    btnOpenStats.addEventListener('click', () => {
        document.getElementById('statTotalCooked').textContent = recipeStats.totalCooked;
        
        let topCat = "-";
        let maxCat = 0;
        for(let c in recipeStats.categories) {
            if(recipeStats.categories[c] > maxCat) {
                maxCat = recipeStats.categories[c];
                topCat = c;
            }
        }
        document.getElementById('statFavCategory').textContent = topCat;
        
        let recipesArray = [];
        for(let id in recipeStats.recipes) {
            recipesArray.push({id: id, count: recipeStats.recipes[id]});
        }
        recipesArray.sort((a,b) => b.count - a.count);
        
        const topList = document.getElementById('statTopRecipes');
        topList.innerHTML = '';
        
        if(recipesArray.length === 0) {
            topList.innerHTML = '<li>Ancora nessuna ricetta cucinata!</li>';
        } else {
            recipesArray.slice(0,3).forEach((item, index) => {
                const r = allRecipes.find(x => x.id === item.id);
                const title = r ? r.titolo : "Ricetta Eliminata";
                const medals = ['🥇', '🥈', '🥉'];
                topList.innerHTML += `<li>${medals[index] || ''} <b>${title}</b> (${item.count} volte)</li>`;
            });
        }
        
        statsModal.classList.add('active');
    });
}

if(btnCloseStats) {
    btnCloseStats.addEventListener('click', () => {
        statsModal.classList.remove('active');
    });
}

// ==========================================
// TEMA SCURO (DARK MODE)
// ==========================================
const btnToggleTheme = document.getElementById('btnToggleTheme');
if(btnToggleTheme) {
    btnToggleTheme.addEventListener('click', () => {
        document.documentElement.classList.toggle('dark-mode');
        if(document.documentElement.classList.contains('dark-mode')){
            localStorage.setItem('theme', 'dark');
        } else {
            localStorage.setItem('theme', 'light');
        }
    });
}


// ==========================================
// COMANDI DA TASTIERA (SHORTCUTS)
// ==========================================
document.addEventListener('keydown', (e) => {
    // Disabilita le scorciatoie se l'utente sta scrivendo nella barra di ricerca o form
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    // ALT + D => Tema Scuro (Dark Mode)
    if (e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        const btn = document.getElementById('btnToggleTheme');
        if (btn) btn.click();
        showToast("Scorciatoia: Tema Scuro attivato/disattivato");
    }
    
    // ALT + F => Cucina Ora (Focus Mode)
    if (e.altKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        const btn = document.getElementById('btnFocusMode');
        const viewModal = document.getElementById('viewModal');
        if (btn && viewModal && viewModal.classList.contains('active')) {
            btn.click();
        }
    }
    
    // ALT + V => Chef Parlante (Voce)
    if (e.altKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        const btn = document.getElementById('btnReadAloud');
        const btnFull = document.getElementById('btnChefReadFull');
        const focusModalEl = document.getElementById('focusModal');
        const viewModalEl = document.getElementById('viewModal');
        if (btn && focusModalEl && focusModalEl.classList.contains('active')) {
            btn.click();
            showToast("Scorciatoia: Lettore Vocale HD");
        } else if (btnFull && viewModalEl && viewModalEl.classList.contains('active')) {
            btnFull.click();
            showToast("Scorciatoia: Chef Parlante HD");
        } else {
            showToast("Apri una ricetta per ascoltare la voce di " + getActiveChefVoice().label + " (ALT + V)");
        }
    }
    
    // ALT + C => Cartolina (Capture)
    if (e.altKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        const btn = document.getElementById('btnShareInstagram');
        const viewModal = document.getElementById('viewModal');
        // Assicuriamoci che siamo nella schermata della ricetta
        if (btn && viewModal && viewModal.classList.contains('active')) {
            btn.click();
        } else {
            showToast("Apri una ricetta per poter creare una Cartolina (ALT + C)");
        }
    }
});

// ===== MAGIC TIMERS =====
let activeTimer = null;
let timerChimeInterval = null;
const floatingTimer = document.getElementById('floatingTimer');
const timerDisplay = document.getElementById('timerDisplay');
const timerClose = document.getElementById('timerClose');
const btnStopTimer = document.getElementById('btnStopTimer');
let timerAudio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');

function stopTimerAlerts() {
    if (timerChimeInterval) {
        clearInterval(timerChimeInterval);
        timerChimeInterval = null;
    }
    try {
        timerAudio.pause();
        timerAudio.currentTime = 0;
    } catch (e) {}
}

function playKitchenChime() {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        [0, 0.25, 0.5].forEach(delay => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime + delay);
            gain.gain.setValueAtTime(0.18, ctx.currentTime + delay);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.18);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + delay);
            osc.stop(ctx.currentTime + delay + 0.2);
        });
    } catch (e) {}
}

window.startMagicTimer = function(value, unit) {
    if (activeTimer) clearInterval(activeTimer);
    stopTimerAlerts();
    
    let totalSeconds = 0;
    if (unit.startsWith('min')) totalSeconds = value * 60;
    else if (unit.startsWith('or')) totalSeconds = value * 3600;
    else if (unit.startsWith('sec')) totalSeconds = value;
    totalSeconds = Math.max(1, Math.round(totalSeconds));
    
    if (floatingTimer) floatingTimer.classList.add('active');
    if (btnStopTimer) btnStopTimer.style.display = 'none';
    showToast(`⏱️ Timer avviato (${value} ${unit})!`);
    
    function updateDisplay() {
        if (totalSeconds <= 0) {
            clearInterval(activeTimer);
            activeTimer = null;
            if(timerDisplay) timerDisplay.innerText = "PRONTO!";
            if(timerDisplay) timerDisplay.style.color = "#e74c3c";
            if(btnStopTimer) btnStopTimer.style.display = 'block';
            timerAudio.loop = true;
            timerAudio.play().catch(() => {});
            playKitchenChime();
            timerChimeInterval = setInterval(playKitchenChime, 2200);
            return;
        }
        if(timerDisplay) timerDisplay.style.color = "var(--primary)";
        let h = Math.floor(totalSeconds / 3600);
        let m = Math.floor((totalSeconds % 3600) / 60);
        let s = Math.floor(totalSeconds % 60);
        
        if (h > 0) {
            if(timerDisplay) timerDisplay.innerText = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        } else {
            if(timerDisplay) timerDisplay.innerText = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        }
        totalSeconds--;
    }
    
    updateDisplay();
    activeTimer = setInterval(updateDisplay, 1000);
};

if(timerClose) timerClose.addEventListener('click', () => {
    if (activeTimer) clearInterval(activeTimer);
    activeTimer = null;
    stopTimerAlerts();
    floatingTimer.classList.remove('active');
});

if(btnStopTimer) btnStopTimer.addEventListener('click', () => {
    stopTimerAlerts();
    btnStopTimer.style.display = 'none';
    timerDisplay.innerText = "00:00";
    setTimeout(() => floatingTimer.classList.remove('active'), 1000);
});

// Collega Metti nel Carrello da Scheda Ricetta
const btnAddToShopping = document.getElementById('btnAddToShopping');
if (btnAddToShopping) {
    btnAddToShopping.addEventListener('click', () => {
        const recipe = allRecipes.find(r => r.id === currentRecipeId);
        if (!recipe) return;
        shoppingListRecipeIds.add(recipe.id);
        updateFAB();
        renderRecipes();
        showToast(`"${recipe.titolo}" aggiunta alla spesa! 🛒`);
    });
}

// Renderizza al caricamento
renderRecipes();

// ==========================================
// INSTAGRAM POSTCARD EXPORT
// ==========================================
const btnShareInstagram = document.getElementById('btnShareInstagram');
if (btnShareInstagram) {
    btnShareInstagram.addEventListener('click', () => {
        const recipe = allRecipes.find(r => r.id === currentRecipeId);
        if (!recipe) return;
        
        // Populate template
        document.getElementById('postcardTitle').textContent = recipe.titolo;
        document.getElementById('postcardCategory').textContent = recipe.categoria || 'Speciale';
        
        // Handle Image (supporta sia foto eterne in Data URI sia foto locali/uploads)
        const imgEl = document.getElementById('postcardImage');
        const photoSrc = recipe.foto || recipe.immagine || '';
        if (photoSrc) {
            imgEl.onerror = function() { ricettaImgFallback(this); };
            imgEl.src = photoSrc;
            imgEl.style.display = 'block';
        } else {
            imgEl.style.display = 'none';
        }
        
        // Genera canvas
        const template = document.getElementById('postcardTemplate');
        
        // Temporaneamente lo rendiamo visibile ma off-screen
        template.style.left = '0';
        template.style.top = '0';
        template.style.zIndex = '-9999';
        
        showToast("Creazione cartolina in corso... 📸");
        
        // Assicurati che html2canvas sia caricato
        if (typeof html2canvas !== 'undefined') {
            html2canvas(template, { 
                scale: 2, 
                useCORS: true, 
                backgroundColor: '#fdfbf7' 
            }).then(canvas => {
                const link = document.createElement('a');
                link.download = `Ricetta_${recipe.titolo.replace(/\s+/g, '_')}.png`;
                link.href = canvas.toDataURL('image/png');
                link.click();
                
                // Nascondi di nuovo
                template.style.left = '-9999px';
                showToast("Cartolina creata con successo! 🎉");
            });
        } else {
            alert("Libreria html2canvas non trovata. Ricarica la pagina.");
        }
    });
}

// ==========================================
// CONDIVIDI RICETTA SU WHATSAPP
// ==========================================
const btnShareWhatsApp = document.getElementById('btnShareWhatsApp');
if (btnShareWhatsApp) {
    btnShareWhatsApp.addEventListener('click', () => {
        const recipe = allRecipes.find(r => String(r.id) === String(currentRecipeId));
        if (!recipe) return;

        const scaledIng = getScaledIngredientsList(recipe, currentBasePortions, currentDisplayedPortions);
        const procLines = (recipe.procedimento || '').split('\n').filter(p => p.trim() !== '');

        let msg = `🍽️ *${recipe.titolo}*\n`;
        msg += `📂 ${recipe.categoria || ''}${recipe.origine ? ' • ' + recipe.origine : ''}\n`;
        msg += `👥 Dosi per *${currentDisplayedPortions} porzioni*`;
        if (recipe.tempo || recipe.tempo_cottura) {
            msg += ` | ⏱️ Prep ${recipe.tempo || '-'}m / Cottura ${recipe.tempo_cottura || '-'}m`;
        }
        msg += `\n\n🛒 *INGREDIENTI:*\n`;
        scaledIng.forEach(item => { msg += `• ${item}\n`; });

        if (procLines.length > 0) {
            msg += `\n👨‍🍳 *PROCEDIMENTO:*\n`;
            procLines.forEach((step, idx) => { msg += `${idx + 1}. ${step}\n`; });
        }

        if (recipe.note && recipe.note.trim() !== '') {
            msg += `\n💡 *I MIEI SEGRETI:*\n${recipe.note.trim()}\n`;
        }

        if (recipe.curiosita && recipe.curiosita.trim() !== '') {
            msg += `\n📜 *STORIA & CURIOSITÀ:*\n${recipe.curiosita.trim()}\n`;
        }

        msg += `\n_Da: Il Ricettario di Famiglia — C. Milella_`;

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(msg).catch(() => {});
        }
        showToast("Ricetta pronta per WhatsApp! 💬");
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    });
}

// ==========================================
// STAMPA / PDF LIBRO DI CUCINA COMPLETO
// ==========================================
function escapeHtmlRicettario(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

window.printFullCookbook = function() {
    const area = document.getElementById('cookbookPrintArea');
    if (!area) return;
    if (!allRecipes || allRecipes.length === 0) {
        alert('Non ci sono ancora ricette da stampare.');
        return;
    }

    const sorted = [...allRecipes].sort((a, b) => {
        const cCmp = String(a.categoria || '').localeCompare(String(b.categoria || ''), 'it');
        if (cCmp !== 0) return cCmp;
        return String(a.titolo || '').localeCompare(String(b.titolo || ''), 'it');
    });

    const todayStr = new Date().toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' });
    let html = `
        <div class="cookbook-cover">
            <div class="cookbook-cover-badge">C. MILELLA • RACCOLTA DI FAMIGLIA</div>
            <h1>📖 Il Ricettario di Famiglia</h1>
            <p class="cookbook-cover-sub">Profumi, ricordi e segreti della nostra cucina</p>
            <p class="cookbook-cover-meta">${sorted.length} ricette complete • Stampato il ${escapeHtmlRicettario(todayStr)}</p>
            <div class="cookbook-toc">
                <h2>Indice delle Ricette</h2>
                <ol>
                    ${sorted.map(r => `<li><strong>${escapeHtmlRicettario(r.titolo)}</strong> <span>(${escapeHtmlRicettario(r.categoria)}${r.origine ? ' — ' + escapeHtmlRicettario(r.origine) : ''})</span></li>`).join('')}
                </ol>
            </div>
        </div>
    `;

    sorted.forEach((r, idx) => {
        const ings = (r.ingredienti || '').split('\n').filter(x => x.trim() !== '');
        const steps = (r.procedimento || '').split('\n').filter(x => x.trim() !== '');
        const photoSrc = r.foto || r.immagine || '';
        html += `
            <article class="cookbook-recipe-page">
                <div class="cookbook-page-header">
                    <span class="cookbook-num">Ricetta #${idx + 1} • ${escapeHtmlRicettario(r.categoria || 'Speciale')}${r.origine ? ' • ' + escapeHtmlRicettario(r.origine) : ''}</span>
                    <h2>${escapeHtmlRicettario(r.titolo)}</h2>
                </div>
                ${photoSrc ? `<img class="cookbook-photo" src="${escapeHtmlRicettario(photoSrc)}" alt="${escapeHtmlRicettario(r.titolo)}" onerror="this.style.display='none'">` : ''}
                <div class="cookbook-meta">
                    <span>👨‍🍳 Difficoltà: <strong>${escapeHtmlRicettario(r.difficolta || 'Media')}</strong></span>
                    <span>⏱️ Prep: <strong>${escapeHtmlRicettario(r.tempo || '-')} min</strong></span>
                    <span>🥘 Cottura: <strong>${escapeHtmlRicettario(r.tempo_cottura || '-')} min</strong></span>
                    <span>👥 Porzioni: <strong>${escapeHtmlRicettario(r.porzioni || '-')}</strong></span>
                    <span>🍳 Metodo: <strong>${escapeHtmlRicettario(r.metodo_cottura || '-')}</strong></span>
                </div>
                <div class="cookbook-cols">
                    <div class="cookbook-col-ing">
                        <h3>🛒 Ingredienti</h3>
                        <ul>${ings.map(i => `<li>${escapeHtmlRicettario(i)}</li>`).join('')}</ul>
                    </div>
                    <div class="cookbook-col-proc">
                        <h3>👨‍🍳 Procedimento</h3>
                        <ol>${steps.map(s => `<li>${escapeHtmlRicettario(s)}</li>`).join('')}</ol>
                    </div>
                </div>
                ${(r.note && r.note.trim()) ? `<div class="cookbook-notes"><strong>💡 I Miei Segreti:</strong><br>${escapeHtmlRicettario(r.note).replace(/\n/g, '<br>')}</div>` : ''}
                ${(r.curiosita && r.curiosita.trim()) ? `<div class="cookbook-curiosita"><strong>📜 Storia & Curiosità:</strong><br>${escapeHtmlRicettario(r.curiosita).replace(/\n/g, '<br>')}</div>` : ''}
            </article>
        `;
    });

    area.innerHTML = html;
    document.body.classList.add('printing-cookbook');

    const cleanup = () => {
        document.body.classList.remove('printing-cookbook');
        window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    showToast("Preparazione Libro di Cucina per Stampa / PDF... 📖");
    setTimeout(() => {
        window.print();
        setTimeout(() => document.body.classList.remove('printing-cookbook'), 1500);
    }, 150);
};

const btnPrintCookbook = document.getElementById('btnPrintCookbook');
if (btnPrintCookbook) btnPrintCookbook.addEventListener('click', printFullCookbook);
const btnPrintCookbookHeader = document.getElementById('btnPrintCookbookHeader');
if (btnPrintCookbookHeader) btnPrintCookbookHeader.addEventListener('click', printFullCookbook);

// ==========================================
// NUMERAZIONE AUTOMATICA FASI (PROCEDIMENTO) E PUNTI (NOTE)
// ==========================================
(function setupSmartRecipeNumbering() {
    const FASE_LINE_RE = /^(\s*)(fase)(\s+)(\d+)(\s*[-–:.]?\s*)(.*)$/i;
    const NOTE_LINE_RE = /^(\s*)(\d+)([.)])(\s*)(.*)$/;

    function getRegexForMode(mode) {
        return mode === 'fase' ? FASE_LINE_RE : NOTE_LINE_RE;
    }

    function formatNumberedLine(mode, match, newNum) {
        if (mode === 'fase') {
            return `${match[1]}${match[2]}${match[3]}${newNum}${match[5]}${match[6]}`;
        }
        return `${match[1]}${newNum}${match[3]}${match[4]}${match[5]}`;
    }

    function extractParsedNum(mode, match) {
        return parseInt(mode === 'fase' ? match[4] : match[2], 10);
    }

    function getPrefixLength(mode, match) {
        if (mode === 'fase') {
            return match[1].length + match[2].length + match[3].length + match[4].length + match[5].length;
        }
        return match[1].length + match[2].length + match[3].length + match[4].length;
    }

    function buildNextPrefix(mode, match, nextNum) {
        if (mode === 'fase') {
            const sep = (match[5] && match[5].trim()) ? match[5] : ' - ';
            return `${match[1]}${match[2]}${match[3]}${nextNum}${sep}`;
        }
        const sp = match[4] && match[4].length > 0 ? match[4] : ' ';
        return `${match[1]}${nextNum}${match[3]}${sp}`;
    }

    function cascadeFollowingLines(textarea, mode, fromLineIdx, baseNumber) {
        if (!textarea) return false;
        const re = getRegexForMode(mode);
        const lines = textarea.value.split('\n');
        let nextNum = baseNumber;
        let changed = false;

        for (let i = fromLineIdx + 1; i < lines.length; i++) {
            const m = lines[i].match(re);
            if (!m) continue;
            nextNum++;
            const updated = formatNumberedLine(mode, m, nextNum);
            if (updated !== lines[i]) {
                lines[i] = updated;
                changed = true;
            }
        }

        if (changed) {
            const selStart = textarea.selectionStart;
            const selEnd = textarea.selectionEnd;
            textarea.value = lines.join('\n');
            textarea.selectionStart = Math.min(selStart, textarea.value.length);
            textarea.selectionEnd = Math.min(selEnd, textarea.value.length);
        }
        return changed;
    }

    function findNearestNumberBefore(lines, mode, beforeIdx) {
        const re = getRegexForMode(mode);
        for (let i = Math.min(beforeIdx, lines.length - 1); i >= 0; i--) {
            const m = lines[i].match(re);
            if (m) return extractParsedNum(mode, m);
        }
        return 0;
    }

    function renumberAllLines(textarea, mode, showFeedback) {
        if (!textarea) return false;
        const re = getRegexForMode(mode);
        const lines = textarea.value.split('\n');
        let counter = 0;
        let changed = false;

        for (let i = 0; i < lines.length; i++) {
            const m = lines[i].match(re);
            if (!m) continue;
            counter++;
            const updated = formatNumberedLine(mode, m, counter);
            if (updated !== lines[i]) {
                lines[i] = updated;
                changed = true;
            }
        }

        if (changed) {
            const selStart = textarea.selectionStart;
            textarea.value = lines.join('\n');
            textarea.selectionStart = Math.min(selStart, textarea.value.length);
            textarea.selectionEnd = textarea.selectionStart;
        }

        if (showFeedback && typeof showToast === 'function') {
            if (counter === 0) {
                showToast(mode === 'fase' ? 'Nessuna "FASE" numerata trovata.' : 'Nessun punto "1)" trovato.');
            } else {
                showToast(mode === 'fase' ? `Fasi rinumerate da 1 a ${counter}! 🔢` : `Punti rinumerati da 1 a ${counter}! 🔢`);
            }
        }
        return changed;
    }

    function attachSmartHandlers(textareaId, mode) {
        const el = document.getElementById(textareaId);
        if (!el) return;
        let lastLineCount = el.value.split('\n').length;

        el.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey) return;

            const value = el.value;
            const pos = el.selectionStart;
            if (pos !== el.selectionEnd) return;

            const lineStart = value.lastIndexOf('\n', pos - 1) + 1;
            const nextNl = value.indexOf('\n', pos);
            const lineEnd = nextNl === -1 ? value.length : nextNl;
            const currentLine = value.slice(lineStart, lineEnd);
            const afterInLine = value.slice(pos, lineEnd);

            const re = getRegexForMode(mode);
            const m = currentLine.match(re);
            if (!m) return;

            const lineIdx = value.slice(0, lineStart).split('\n').length - 1;
            const currentNum = extractParsedNum(mode, m);
            const bodyText = mode === 'fase' ? m[6] : m[5];

            e.preventDefault();

            // Doppio Invio su prefisso vuoto -> esci dall'elenco numerato
            if (bodyText.trim() === '' && afterInLine.trim() === '') {
                const updatedVal = value.slice(0, lineStart) + value.slice(lineEnd);
                el.value = updatedVal;
                el.selectionStart = lineStart;
                el.selectionEnd = lineStart;
                const lines = updatedVal.split('\n');
                const prevNum = findNearestNumberBefore(lines, mode, lineIdx - 1);
                cascadeFollowingLines(el, mode, lineIdx - 1, prevNum);
                lastLineCount = el.value.split('\n').length;
                return;
            }

            // A capo automatico con prefisso successivo + scala in automatico sotto
            const nextPrefix = buildNextPrefix(mode, m, currentNum + 1);
            const inserted = '\n' + nextPrefix;
            el.value = value.slice(0, pos) + inserted + value.slice(pos);
            const newCursor = pos + inserted.length;
            el.selectionStart = newCursor;
            el.selectionEnd = newCursor;

            cascadeFollowingLines(el, mode, lineIdx + 1, currentNum + 1);
            lastLineCount = el.value.split('\n').length;
        });

        el.addEventListener('input', () => {
            const value = el.value;
            const pos = el.selectionStart;
            const lines = value.split('\n');
            const lineStart = value.lastIndexOf('\n', pos - 1) + 1;
            const lineIdx = value.slice(0, lineStart).split('\n').length - 1;
            const currentLine = lines[lineIdx] || '';
            const offsetInLine = pos - lineStart;

            const re = getRegexForMode(mode);
            const m = currentLine.match(re);

            if (m && offsetInLine <= getPrefixLength(mode, m) + 1) {
                const num = extractParsedNum(mode, m);
                cascadeFollowingLines(el, mode, lineIdx, num);
            } else if (lines.length < lastLineCount) {
                const prevNum = findNearestNumberBefore(lines, mode, lineIdx - 1);
                cascadeFollowingLines(el, mode, lineIdx - 1, prevNum);
            }

            lastLineCount = el.value.split('\n').length;
        });
    }

    attachSmartHandlers('procedimento', 'fase');
    attachSmartHandlers('note', 'note');

    window.rinumeraProcedimentoFasi = function(showFeedback) {
        return renumberAllLines(document.getElementById('procedimento'), 'fase', showFeedback !== false);
    };

    window.rinumeraNoteNumerate = function(showFeedback) {
        return renumberAllLines(document.getElementById('note'), 'note', showFeedback !== false);
    };

    window.inserisciNuovaFaseRicetta = function() {
        const el = document.getElementById('procedimento');
        if (!el) return;
        const lines = el.value.split('\n');
        let maxNum = 0;
        let sampleWord = 'FASE';
        let sampleSep = ' - ';
        lines.forEach(line => {
            const m = line.match(FASE_LINE_RE);
            if (m) {
                maxNum = Math.max(maxNum, parseInt(m[4], 10));
                sampleWord = m[2];
                if (m[5] && m[5].trim()) sampleSep = m[5];
            }
        });
        const nextPrefix = `${sampleWord} ${maxNum + 1}${sampleSep}`;
        const trimmed = el.value.replace(/\s+$/, '');
        el.value = trimmed ? `${trimmed}\n${nextPrefix}` : nextPrefix;
        el.focus();
        el.selectionStart = el.value.length;
        el.selectionEnd = el.value.length;
    };

    window.inserisciNuovoPuntoNote = function() {
        const el = document.getElementById('note');
        if (!el) return;
        const lines = el.value.split('\n');
        let maxNum = 0;
        let samplePunct = ')';
        lines.forEach(line => {
            const m = line.match(NOTE_LINE_RE);
            if (m) {
                maxNum = Math.max(maxNum, parseInt(m[2], 10));
                samplePunct = m[3];
            }
        });
        const nextPrefix = `${maxNum + 1}${samplePunct} `;
        const trimmed = el.value.replace(/\s+$/, '');
        el.value = trimmed ? `${trimmed}\n${nextPrefix}` : nextPrefix;
        el.focus();
        el.selectionStart = el.value.length;
        el.selectionEnd = el.value.length;
    };
})();
