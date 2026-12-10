// ==============================================================================
// SUITE SHIELD - SISTEMA UNIFORME DI PROTEZIONE USCITA & RICARICA (C. MILELLA)
// Intercetta Alt+F4, F5, Ctrl+R, Shift+Ctrl+R, Ctrl+W, Ctrl+Q, Escape
// ==============================================================================
(function () {
    if (window.__suiteShieldInitialized) return;
    window.__suiteShieldInitialized = true;
    window.__suiteShuttingDown = false;

    // Inietta stili per le modali
    const style = document.createElement('style');
    style.textContent = `
        @keyframes fadeInGateShield {
            from { opacity: 0; transform: scale(0.96); }
            to { opacity: 1; transform: scale(1); }
        }
    `;
    document.head.appendChild(style);

    // Funzione ritorno alla Home/Launcher con sessione sbloccata
    window.tornaAllaHomeSuite = function () {
        try {
            window.name = 'milella_internal_nav';
            sessionStorage.setItem('milella_session_unlocked', 'true');
            sessionStorage.setItem('salute_session_unlocked', 'true');
            sessionStorage.removeItem('milella_app_locked');
            localStorage.removeItem('milella_app_locked');
        } catch (e) {}

        if (window.location.protocol === 'file:') {
            // Se siamo in sottocartelle, trova la radice
            const p = window.location.pathname.replace(/\\/g, '/');
            const idx = p.indexOf('/questa/');
            if (idx !== -1) {
                window.location.href = p.substring(0, idx + 8) + 'launcher.html';
            } else {
                window.location.href = '/launcher.html';
            }
        } else {
            window.location.href = '/launcher.html';
        }
    };

    // 1. Modale Elegante di Chiusura / Uscita (Luxury C. Milella)
    window.apriModaleConfermaUscitaSuite = function () {
        let m = document.getElementById('modaleUscitaLuxurySuite');
        if (!m) {
            m = document.createElement('div');
            m.id = 'modaleUscitaLuxurySuite';
            m.style.cssText = 'position:fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(3,6,15,0.88); backdrop-filter:blur(16px); -webkit-backdrop-filter:blur(16px); z-index:9999999999; display:flex; align-items:center; justify-content:center; padding:1.2rem; box-sizing:border-box; animation:fadeInGateShield 0.25s ease-out;';
            m.innerHTML = `
            <div style="background:radial-gradient(circle at 50% 20%, #1e293b 0%, #0b1120 75%, #020617 100%); border:2px solid #d4af37; border-radius:28px; max-width:480px; width:100%; padding:2.2rem 2.2rem; text-align:center; box-shadow:0 30px 80px rgba(0,0,0,0.95), 0 0 50px rgba(212,175,55,0.3); position:relative; overflow:hidden;" onclick="event.stopPropagation();">
                <div style="position:absolute; top:0; left:0; right:0; height:4px; background:linear-gradient(90deg, transparent, #d4af37, #fef08a, #d4af37, transparent);"></div>
                <div style="width:76px; height:76px; margin:0 auto 1.1rem auto; border-radius:50%; background:linear-gradient(145deg, #1e293b, #0f172a); border:2px solid #d4af37; display:flex; align-items:center; justify-content:center; box-shadow:0 8px 25px rgba(212,175,55,0.35);">
                    <img src="/assets/img/suite_mc_official_full.png" onerror="this.src='/suite_mc_official_logo.png'; this.onerror=null;" alt="Suite C. Milella" style="width:100%; height:100%; object-fit:contain; border-radius:50%;">
                </div>
                <div style="font-size:11px; text-transform:uppercase; letter-spacing:3px; color:#d4af37; font-weight:800; margin-bottom:5px;">SISTEMA INFORMATIVO C. MILELLA</div>
                <h2 style="font-size:1.6rem; font-weight:900; color:#ffffff; margin:0 0 10px 0; letter-spacing:0.5px;">Vuoi davvero uscire?</h2>
                <p style="color:#cbd5e1; font-size:14px; line-height:1.55; margin:0 0 1.8rem 0;">
                    Tutti i dati e i registri sono <strong style="color:#4ade80;">salvati e protetti</strong> al sicuro.<br>
                    Scegli come desideri procedere:
                </p>
                <div style="display:flex; flex-direction:column; gap:12px;">
                    <button type="button" onclick="document.getElementById('modaleUscitaLuxurySuite').style.display='none';" style="width:100%; background:linear-gradient(135deg, #10b981 0%, #059669 100%); color:#ffffff; font-weight:900; font-size:15px; padding:14px 20px; border:none; border-radius:16px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:10px; box-shadow:0 6px 20px rgba(16,185,129,0.4); transition:all 0.15s;">
                        <span style="font-size:19px;">✨</span> <span>Rimani nell'Applicazione (Continua)</span>
                    </button>
                    <button type="button" onclick="document.getElementById('modaleUscitaLuxurySuite').style.display='none'; tornaAllaHomeSuite();" style="width:100%; background:linear-gradient(135deg, #0284c7 0%, #1e40af 100%); color:#ffffff; font-weight:900; font-size:14px; padding:13px 18px; border:none; border-radius:16px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:10px; box-shadow:0 4px 15px rgba(2,132,199,0.35); transition:all 0.15s;">
                        <span style="font-size:18px;">🏠</span> <span>Torna al Cruscotto Home (Launcher)</span>
                    </button>
                    <button type="button" onclick="window.__suiteShuttingDown=true; try{ window.close(); }catch(e){} setTimeout(()=>{ window.location.href='about:blank'; }, 300);" style="width:100%; background:rgba(239,68,68,0.14); border:1.5px solid rgba(239,68,68,0.4); color:#fca5a5; font-weight:800; font-size:13px; padding:11px 16px; border-radius:14px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; transition:all 0.15s;" onmouseover="this.style.background='rgba(239,68,68,0.25)'" onmouseout="this.style.background='rgba(239,68,68,0.14)'">
                        <span>🛑</span> <span>Chiudi Finestra Definitivamente</span>
                    </button>
                </div>
                <div style="margin-top:1.4rem; font-size:11px; color:#64748b;">
                    Protezione Dati & Crittografia C. Milella Management
                </div>
            </div>
            `;
            document.body.appendChild(m);
        } else {
            m.style.display = 'flex';
        }
    };

    // 2. Modale Elegante di Ricarica
    window.mostraModaleRicaricaAffascinante = function () {
        let m = document.getElementById('modaleRicaricaSuite');
        if (!m) {
            m = document.createElement('div');
            m.id = 'modaleRicaricaSuite';
            m.style.cssText = 'position:fixed; top:0; left:0; width:100vw; height:100vh; background:rgba(2,6,23,0.85); backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px); z-index:9999999999; display:flex; align-items:center; justify-content:center; animation:fadeInGateShield 0.25s ease-out;';
            m.innerHTML = `
            <div style="background:linear-gradient(145deg, #0f172a 0%, #030712 100%); border:1.5px solid rgba(212,175,55,0.4); border-radius:26px; padding:2rem 2.2rem; max-width:440px; width:90%; text-align:center; box-shadow:0 25px 70px rgba(0,0,0,0.9), 0 0 35px rgba(212,175,55,0.2); position:relative; overflow:hidden;" onclick="event.stopPropagation();">
                <div style="position:absolute; top:0; left:0; right:0; height:3px; background:linear-gradient(90deg, transparent, #d4af37, #f3e5ab, #d4af37, transparent);"></div>
                <div style="width:68px; height:68px; margin:0 auto 1.2rem auto; border-radius:20px; background:linear-gradient(145deg, #1e293b, #0f172a); border:1.5px solid rgba(212,175,55,0.35); display:flex; align-items:center; justify-content:center; font-size:32px; box-shadow:0 8px 24px rgba(212,175,55,0.2);">
                    🔄
                </div>
                <div style="font-size:11px; text-transform:uppercase; letter-spacing:2.5px; color:#d4af37; font-weight:800; margin-bottom:6px;">SISTEMA INFORMATIVO C. MILELLA</div>
                <h3 style="font-size:1.45rem; font-weight:900; color:#fff; margin:0 0 8px 0; letter-spacing:0.5px;">Ricaricare la Pagina?</h3>
                <p style="font-size:13px; color:#94a3b8; line-height:1.5; margin:0 0 1.6rem 0;">I dati verranno salvati in sicurezza e l'interfaccia si sincronizzerà con l'ultima versione disponibile.</p>
                <div style="display:flex; gap:12px; justify-content:center;">
                    <button type="button" onclick="document.getElementById('modaleRicaricaSuite').style.display='none'" style="flex:1; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.18); color:#cbd5e1; padding:12px; border-radius:14px; font-weight:700; font-size:13px; cursor:pointer; transition:all 0.2s;">Annulla</button>
                    <button type="button" onclick="window.location.reload();" style="flex:1; background:linear-gradient(135deg, #d4af37 0%, #aa7c11 100%); border:none; color:#0b0f19; padding:12px; border-radius:14px; font-weight:900; font-size:13.5px; cursor:pointer; box-shadow:0 4px 18px rgba(212,175,55,0.35);">✨ Ricarica Ora</button>
                </div>
            </div>
            `;
            document.body.appendChild(m);
        } else {
            m.style.display = 'flex';
        }
    };

    // Ascolto combinazioni tasti
    window.addEventListener('keydown', function (e) {
        // Se siamo sul Launcher principale e ha la sua logica, delega o armonizza
        const isLauncher = window.location.pathname.endsWith('launcher.html');

        // Ricarica: F5, Ctrl+R, Shift+Ctrl+R
        if (e.key === 'F5' || (e.ctrlKey && (e.key === 'r' || e.key === 'R'))) {
            e.preventDefault();
            e.stopPropagation();
            if (isLauncher && typeof window.mostraModaleRicaricaAffascinante === 'function') {
                window.mostraModaleRicaricaAffascinante();
            } else {
                window.mostraModaleRicaricaAffascinante();
            }
            return false;
        }

        // Chiusura/Uscita: Alt+F4, Ctrl+W, Ctrl+Q, Escape
        if ((e.altKey && e.key === 'F4') || (e.ctrlKey && (e.key === 'w' || e.key === 'W' || e.key === 'q' || e.key === 'Q')) || (!isLauncher && e.key === 'Escape')) {
            e.preventDefault();
            e.stopPropagation();
            const mExit = document.getElementById('modaleUscitaLuxurySuite');
            if (mExit && mExit.style.display === 'flex' && e.key === 'Escape') {
                mExit.style.display = 'none';
            } else {
                window.apriModaleConfermaUscitaSuite();
            }
            return false;
        }

        // Blocco F11
        if (e.key === 'F11') {
            e.preventDefault();
            return false;
        }
    }, true);

    // ==============================================================================
    // 3. SEMAFORO SYNC GLOBALE SU TUTTE LE APP (🟢 Cloud OK / 🟡 In attesa / 🔴 Offline)
    // ==============================================================================
    function initSuiteSyncSemaforo() {
        if (window.__suiteSyncBadgeInit) return;
        window.__suiteSyncBadgeInit = true;

        const syncStyle = document.createElement('style');
        syncStyle.id = 'suite-sync-semaforo-style';
        syncStyle.textContent = `
            #suite-bottom-dock {
                position: fixed;
                bottom: 16px;
                left: 16px;
                z-index: 99980;
                display: inline-flex;
                align-items: center;
                gap: 6px;
            }
            #suite-sync-pill {
                display: inline-flex;
                align-items: center;
                gap: 7px;
                padding: 6px 12px;
                border-radius: 20px;
                background: rgba(7, 23, 44, 0.92);
                backdrop-filter: blur(10px);
                -webkit-backdrop-filter: blur(10px);
                border: 1px solid rgba(56, 189, 248, 0.35);
                color: #f8fafc;
                font-family: 'Plus Jakarta Sans', 'Outfit', system-ui, sans-serif;
                font-size: 11px;
                font-weight: 800;
                cursor: pointer;
                box-shadow: 0 6px 18px rgba(2, 6, 23, 0.42);
                transition: transform 0.15s, border-color 0.25s;
                user-select: none;
            }
            #suite-a-plus-pill {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 6px 10px;
                border-radius: 20px;
                background: rgba(7, 23, 44, 0.92);
                backdrop-filter: blur(10px);
                -webkit-backdrop-filter: blur(10px);
                border: 1px solid rgba(148, 163, 184, 0.35);
                color: #e2e8f0;
                font-family: 'Plus Jakarta Sans', 'Outfit', system-ui, sans-serif;
                font-size: 11px;
                font-weight: 800;
                cursor: pointer;
                box-shadow: 0 6px 18px rgba(2, 6, 23, 0.42);
                transition: transform 0.15s, border-color 0.2s, background 0.2s, color 0.2s;
                user-select: none;
            }
            #suite-a-plus-pill:hover { transform: translateY(-1px); }
            #suite-a-plus-pill.active {
                background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
                border-color: #fde68a;
                color: #0b0f19;
            }
            html.suite-large-text {
                font-size: 118% !important;
            }
            html.suite-large-text body {
                line-height: 1.55;
            }
            html.suite-large-text .item-title,
            html.suite-large-text .card-title,
            html.suite-large-text .recipe-title,
            html.suite-large-text .modal-title {
                font-size: 1.15em !important;
            }
            html.suite-large-text input,
            html.suite-large-text select,
            html.suite-large-text textarea,
            html.suite-large-text button {
                font-size: max(14px, 1em);
            }
            #suite-sync-pill:hover {
                transform: translateY(-1px);
            }
            #suite-sync-pill .sync-dot {
                width: 9px;
                height: 9px;
                border-radius: 50%;
                flex-shrink: 0;
            }
            #suite-sync-pill.state-ok { border-color: rgba(16, 185, 129, 0.55); }
            #suite-sync-pill.state-ok .sync-dot { background: #10b981; box-shadow: 0 0 8px #10b981; }
            #suite-sync-pill.state-pending { border-color: rgba(245, 158, 11, 0.7); }
            #suite-sync-pill.state-pending .sync-dot { background: #f59e0b; box-shadow: 0 0 8px #f59e0b; }
            #suite-sync-pill.state-offline { border-color: rgba(239, 68, 68, 0.7); }
            #suite-sync-pill.state-offline .sync-dot { background: #ef4444; box-shadow: 0 0 8px #ef4444; }
            #suite-sync-pill.state-local { border-color: rgba(56, 189, 248, 0.6); }
            #suite-sync-pill.state-local .sync-dot { background: #38bdf8; box-shadow: 0 0 8px #38bdf8; }

            #suite-sync-popover {
                position: fixed;
                bottom: 54px;
                left: 16px;
                z-index: 99990;
                width: 315px;
                max-width: calc(100vw - 28px);
                max-height: 76vh;
                overflow-y: auto;
                background: linear-gradient(145deg, #07172c 0%, #0f2544 100%);
                border: 1.5px solid rgba(56, 189, 248, 0.45);
                border-radius: 16px;
                padding: 13px 14px;
                color: #f8fafc;
                font-family: 'Plus Jakarta Sans', 'Outfit', system-ui, sans-serif;
                font-size: 12px;
                box-shadow: 0 20px 50px rgba(2, 6, 23, 0.85);
                display: none;
            }
            #suite-sync-popover.open { display: block; }
            .suite-sync-help-box {
                background: rgba(15, 23, 42, 0.65);
                border: 1px solid rgba(56, 189, 248, 0.25);
                border-radius: 11px;
                padding: 9px 10px;
                margin-bottom: 9px;
                font-size: 11.2px;
                line-height: 1.45;
                color: #cbd5e1;
            }
            .suite-sync-help-box summary {
                cursor: pointer;
                font-weight: 800;
                color: #7dd3fc;
                list-style: none;
                display: flex;
                align-items: center;
                justify-content: space-between;
            }
            .suite-sync-help-box summary::-webkit-details-marker { display: none; }
            .suite-sync-goto-btn {
                display: block;
                width: 100%;
                margin-top: 7px;
                padding: 8px 10px;
                border: none;
                border-radius: 10px;
                background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
                color: #0b0f19;
                font-weight: 800;
                font-size: 11.5px;
                text-align: center;
                cursor: pointer;
                box-shadow: 0 4px 12px rgba(245, 158, 11, 0.35);
            }
            @media (max-width: 900px) {
                #suite-bottom-dock { bottom: 84px; left: 12px; }
                #suite-sync-popover { bottom: 122px; left: 12px; }
                body:not(:has(.mobile-bottom-bar)) #suite-bottom-dock { bottom: 10px; left: 10px; }
                body:not(:has(.mobile-bottom-bar)) #suite-sync-popover { bottom: 48px; left: 10px; }
            }
            body:has(.modal-overlay.active) #suite-bottom-dock,
            body:has(.modal-overlay.active) #suite-sync-popover,
            body:has(.focus-overlay.active) #suite-bottom-dock,
            body:has(.focus-overlay.active) #suite-sync-popover {
                display: none !important;
            }
            @media print {
                #suite-bottom-dock, #suite-sync-popover { display: none !important; }
            }
            .suite-mic-btn {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%);
                color: #1d4ed8;
                border: 1px solid #93c5fd;
                border-radius: 10px;
                padding: 4px 10px;
                font-family: 'Plus Jakarta Sans', 'Outfit', system-ui, sans-serif;
                font-size: 11.5px;
                font-weight: 800;
                cursor: pointer;
                transition: transform 0.15s, background 0.2s;
            }
            .suite-mic-btn:hover {
                transform: translateY(-1px);
            }
            .suite-mic-btn.listening {
                background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
                color: #ffffff;
                border-color: #fecaca;
                animation: pulseMicBtn 1.1s infinite;
            }
            @keyframes pulseMicBtn {
                0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.55); }
                70% { box-shadow: 0 0 0 8px rgba(239, 68, 68, 0); }
                100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
            }
        `;
        document.head.appendChild(syncStyle);

        const PENDING_KEYS = [
            { key: 'salute_pending_sync', label: 'Progetto Salute', url: '/salute/' },
            { key: 'veicoli_pending_sync', label: 'Flotta & Veicoli', url: '/veicoli_mobile/' },
            { key: 'ricette_sync_pending', label: 'Il Ricettario', url: '/ricettario/' },
            { key: 'inventario_sync_pending', label: 'Inventario Attrezzi', url: '/inventario.html' },
            { key: 'posizioni_sync_pending', label: 'Posizioni Inventario', url: '/inventario.html' },
            { key: 'careassist_pending_sync', label: 'CareAssist Pro', url: '/careassist/' },
            { key: 'careassist_sync_pending', label: 'CareAssist Pro', url: '/careassist/' }
        ];

        function getPendingModules() {
            const found = [];
            const seen = new Set();
            try {
                PENDING_KEYS.forEach(item => {
                    const val = localStorage.getItem(item.key);
                    if (val === 'true' || val === '1') {
                        if (!seen.has(item.label)) {
                            seen.add(item.label);
                            found.push({ label: item.label, url: item.url });
                        }
                    }
                });
            } catch (e) {}
            return found;
        }

        function syncLargeTextUi() {
            let active = false;
            try { active = localStorage.getItem('milella_large_text') === '1'; } catch (e) {}
            if (active) {
                document.documentElement.classList.add('suite-large-text');
            } else {
                document.documentElement.classList.remove('suite-large-text');
            }
            const pillA = document.getElementById('suite-a-plus-pill');
            if (pillA) {
                pillA.classList.toggle('active', active);
                pillA.innerHTML = active ? '👓 <span>A+ ON</span>' : '👓 <span>A+</span>';
            }
            const btnPop = document.getElementById('suite-large-text-btn');
            if (btnPop) {
                btnPop.textContent = active ? '👓 Occhiali / Testo Grande: ATTIVO' : '👓 Occhiali / Testo Grande: OFF';
                btnPop.style.background = active ? 'linear-gradient(135deg,#f59e0b,#d97706)' : 'rgba(255,255,255,0.08)';
                btnPop.style.color = active ? '#0b0f19' : '#f8fafc';
                btnPop.style.borderColor = active ? '#fde68a' : 'rgba(255,255,255,0.22)';
            }
        }

        window.toggleSuiteLargeText = function () {
            try {
                const next = localStorage.getItem('milella_large_text') === '1' ? '0' : '1';
                localStorage.setItem('milella_large_text', next);
            } catch (e) {}
            syncLargeTextUi();
        };

        try {
            if (localStorage.getItem('milella_large_text') === '1') {
                document.documentElement.classList.add('suite-large-text');
            }
        } catch (e) {}

        function mountSemaforo() {
            if (!document.body || document.getElementById('suite-sync-pill')) return;

            const dock = document.createElement('div');
            dock.id = 'suite-bottom-dock';

            const pill = document.createElement('button');
            pill.type = 'button';
            pill.id = 'suite-sync-pill';
            pill.className = 'state-ok';
            pill.title = 'Stato sincronizzazione Cloud della Suite';
            pill.innerHTML = '<span class="sync-dot"></span><span id="suite-sync-pill-text">Cloud OK</span>';

            const aPlus = document.createElement('button');
            aPlus.type = 'button';
            aPlus.id = 'suite-a-plus-pill';
            aPlus.title = 'Occhiali da Lettura: ingrandisce scritte e pulsanti su tutta la Suite';
            aPlus.innerHTML = '👓 <span>A+</span>';
            aPlus.addEventListener('click', (ev) => {
                ev.stopPropagation();
                window.toggleSuiteLargeText();
            });

            dock.appendChild(pill);
            dock.appendChild(aPlus);

            const pop = document.createElement('div');
            pop.id = 'suite-sync-popover';
            pop.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;border-bottom:1px solid rgba(255,255,255,0.12);padding-bottom:6px;">
                    <strong style="color:#bae6fd;font-size:12.5px;">📡 Stato Dati & Cloud</strong>
                    <button type="button" id="suite-sync-close" style="background:none;border:none;color:#94a3b8;font-size:15px;cursor:pointer;">✕</button>
                </div>
                <div id="suite-sync-detail" style="color:#e2e8f0;line-height:1.45;margin-bottom:9px;">Verifica in corso...</div>
                <div id="suite-sync-actions" style="margin-bottom:9px;"></div>
                <details class="suite-sync-help-box" id="suite-sync-help">
                    <summary><span>ℹ️ A cosa serve? (Guida rapida)</span><span style="font-size:10px;opacity:0.8;">▼</span></summary>
                    <div style="margin-top:7px;">
                        Questo pannello controlla che tutti i dati della Suite siano <strong>al sicuro e allineati tra PC, Cellulare e Cloud</strong>.<br><br>
                        🟢 <strong>Cloud OK:</strong> tutto sincronizzato.<br>
                        🟡 <strong>In attesa:</strong> c'è una modifica locale da inviare al Cloud.<br>
                        🔴 <strong>Offline:</strong> lavori senza rete, nulla va perso.<br><br>
                        <em style="color:#bae6fd;">Esempio pratico:</em> se vedi <strong>In attesa per Progetto Salute</strong>, tocca il pulsante arancione qui sopra per aprire quel modulo: la modifica sale subito sul Cloud e il pallino torna verde!
                    </div>
                </details>
                <button type="button" id="suite-sync-voice-btn" style="width:100%;background:linear-gradient(135deg,#059669,#10b981);color:#fff;border:none;border-radius:10px;padding:7px 10px;font-weight:800;font-size:11.5px;cursor:pointer;margin-bottom:7px;">🔊 Ascolta guida vocale (Elsa HD)</button>
                <button type="button" id="suite-large-text-btn" style="width:100%;background:rgba(255,255,255,0.08);color:#f8fafc;border:1px solid rgba(255,255,255,0.22);border-radius:10px;padding:7px 10px;font-weight:800;font-size:11.5px;cursor:pointer;margin-bottom:7px;">👓 Occhiali / Testo Grande: OFF</button>
                <button type="button" id="suite-sync-now-btn" style="width:100%;background:linear-gradient(135deg,#0284c7,#2563eb);color:#fff;border:none;border-radius:10px;padding:8px 10px;font-weight:800;font-size:11.5px;cursor:pointer;">🔄 Verifica & Sincronizza Ora</button>
            `;

            document.body.appendChild(dock);
            document.body.appendChild(pop);
            syncLargeTextUi();
            document.getElementById('suite-large-text-btn')?.addEventListener('click', (ev) => {
                ev.stopPropagation();
                window.toggleSuiteLargeText();
            });

            let syncVoiceActive = false;
            let syncVoiceSession = 0;
            let syncVoiceAudio = null;
            let syncVoiceObjUrls = [];

            function stopSyncVoice() {
                syncVoiceSession++;
                syncVoiceActive = false;
                if (syncVoiceAudio) {
                    try { syncVoiceAudio.pause(); syncVoiceAudio.src = ''; } catch (e) {}
                    syncVoiceAudio = null;
                }
                syncVoiceObjUrls.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} });
                syncVoiceObjUrls = [];
                try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
                const vBtn = document.getElementById('suite-sync-voice-btn');
                if (vBtn) {
                    vBtn.textContent = '🔊 Ascolta guida vocale (Elsa HD)';
                    vBtn.style.background = 'linear-gradient(135deg,#059669,#10b981)';
                }
            }

            async function playElsaSegments(segments, mySession) {
                for (let i = 0; i < segments.length; i++) {
                    if (mySession !== syncVoiceSession) return;
                    const text = segments[i];
                    const url = `/api/tts-umano?voice=elsa&text=${encodeURIComponent(text)}`;
                    const res = await fetch(url);
                    if (!res.ok) throw new Error('HTTP ' + res.status);
                    const blob = await res.blob();
                    if (!blob || blob.size < 200) throw new Error('Audio vuoto');
                    if (mySession !== syncVoiceSession) return;
                    const objUrl = URL.createObjectURL(blob);
                    syncVoiceObjUrls.push(objUrl);
                    await new Promise((resolve, reject) => {
                        if (mySession !== syncVoiceSession) return resolve();
                        const audio = new Audio(objUrl);
                        syncVoiceAudio = audio;
                        const vBtn = document.getElementById('suite-sync-voice-btn');
                        if (vBtn) {
                            vBtn.textContent = '🔇 Ferma voce (Elsa HD)';
                            vBtn.style.background = 'linear-gradient(135deg,#dc2626,#ef4444)';
                        }
                        audio.onended = () => resolve();
                        audio.onerror = () => reject(new Error('Errore riproduzione audio'));
                        audio.play().catch(reject);
                    });
                }
                if (mySession === syncVoiceSession) stopSyncVoice();
            }

            document.getElementById('suite-sync-voice-btn')?.addEventListener('click', async (ev) => {
                ev.stopPropagation();
                if (syncVoiceActive) {
                    stopSyncVoice();
                    return;
                }
                const pendingNow = getPendingModules();
                const labels = pendingNow.map(m => m.label).join(' e ');
                const segments = [
                    'Benvenuto nel pannello Stato Dati e Cloud della Suite Milella. Questo semaforo ti assicura che tutti i dati siano sempre salvati e allineati tra computer, cellulare e Cloud.'
                ];
                if (pendingNow.length > 0) {
                    segments.push(`In questo momento il pallino è giallo perché c'è una modifica salvata sul dispositivo in attesa di invio per ${labels}. Per risolvere subito, tocca il pulsante arancione qui sopra per aprire ${pendingNow[0].label}: la modifica salirà automaticamente sul Cloud e il pallino tornerà verde.`);
                } else if (navigator.onLine === false) {
                    segments.push('In questo momento sei offline, ma puoi continuare a lavorare tranquillamente: appena torna la connessione, la Suite sincronizzerà tutto in automatico.');
                } else {
                    segments.push('In questo momento il pallino è verde, quindi tutto è al sicuro e perfettamente sincronizzato. Come esempio, se un giorno vedessi il pallino giallo con scritto In attesa per Progetto Salute o Il Ricettario, ti basterà aprire quel modulo dal pulsante che comparirà qui dentro e il pallino tornerà subito verde.');
                }

                const mySession = ++syncVoiceSession;
                syncVoiceActive = true;
                const vBtn = document.getElementById('suite-sync-voice-btn');
                if (vBtn) {
                    vBtn.textContent = '⏳ Caricamento voce Elsa HD...';
                    vBtn.style.background = 'linear-gradient(135deg,#d97706,#f59e0b)';
                }

                try {
                    await playElsaSegments(segments, mySession);
                } catch (err) {
                    if (mySession !== syncVoiceSession) return;
                    // Fallback offline se il server TTS non è raggiungibile
                    if ('speechSynthesis' in window) {
                        try {
                            window.speechSynthesis.cancel();
                            const utter = new SpeechSynthesisUtterance(segments.join(' '));
                            utter.lang = 'it-IT';
                            utter.rate = 0.98;
                            utter.onend = () => { if (mySession === syncVoiceSession) stopSyncVoice(); };
                            utter.onerror = () => { if (mySession === syncVoiceSession) stopSyncVoice(); };
                            if (vBtn) {
                                vBtn.textContent = '🔇 Ferma guida vocale';
                                vBtn.style.background = 'linear-gradient(135deg,#dc2626,#ef4444)';
                            }
                            window.speechSynthesis.speak(utter);
                        } catch (e2) {
                            stopSyncVoice();
                        }
                    } else {
                        stopSyncVoice();
                    }
                }
            });

            pill.addEventListener('click', (ev) => {
                ev.stopPropagation();
                pop.classList.toggle('open');
                if (!pop.classList.contains('open')) stopSyncVoice();
                checkSyncState();
            });
            document.getElementById('suite-sync-close')?.addEventListener('click', (ev) => {
                ev.stopPropagation();
                stopSyncVoice();
                pop.classList.remove('open');
            });
            document.addEventListener('click', (ev) => {
                if (pop.classList.contains('open') && !pop.contains(ev.target) && ev.target !== pill) {
                    stopSyncVoice();
                    pop.classList.remove('open');
                }
            });
            document.getElementById('suite-sync-now-btn')?.addEventListener('click', async () => {
                try { window.dispatchEvent(new Event('online')); } catch (e) {}
                await checkSyncState();
            });

            let checking = false;
            async function checkSyncState() {
                if (checking) return;
                checking = true;
                const textEl = document.getElementById('suite-sync-pill-text');
                const detailEl = document.getElementById('suite-sync-detail');
                const actionsEl = document.getElementById('suite-sync-actions');
                const pending = getPendingModules();
                const pendingNames = pending.map(m => m.label);
                if (actionsEl) actionsEl.innerHTML = '';

                if (window.location.protocol === 'file:') {
                    pill.className = 'state-local';
                    if (textEl) textEl.textContent = 'USB Locale';
                    if (detailEl) detailEl.textContent = 'Modalità offline da file locale USB.';
                    checking = false;
                    return;
                }

                let serverReachable = false;
                if (navigator.onLine !== false) {
                    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
                    const timer = controller ? setTimeout(() => controller.abort(), 4000) : null;
                    try {
                        const res = await fetch('/ping', {
                            cache: 'no-store',
                            signal: controller ? controller.signal : undefined
                        });
                        if (res && res.ok) serverReachable = true;
                    } catch (e) {
                        serverReachable = false;
                    } finally {
                        if (timer) clearTimeout(timer);
                    }
                }

                const nowStr = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                if (!serverReachable) {
                    pill.className = 'state-offline';
                    if (textEl) textEl.textContent = pending.length ? `Offline (${pending.length})` : 'Offline';
                    if (detailEl) {
                        detailEl.innerHTML = pending.length
                            ? `🔴 <strong>Connessione assente.</strong><br>Modifiche salvate sul dispositivo in attesa di invio: <span style="color:#fde68a;">${pendingNames.join(', ')}</span>.<br><small style="color:#94a3b8;">Ultimo controllo: ${nowStr}</small>`
                            : `🔴 <strong>Server non raggiungibile.</strong> Puoi continuare a lavorare offline in sicurezza.<br><small style="color:#94a3b8;">Ultimo controllo: ${nowStr}</small>`;
                    }
                } else if (pending.length > 0) {
                    pill.className = 'state-pending';
                    if (textEl) textEl.textContent = `In attesa (${pending.length})`;
                    if (detailEl) {
                        detailEl.innerHTML = `🟡 <strong>Rete attiva:</strong> c'è una modifica salvata in coda per <span style="color:#fde68a;">${pendingNames.join(', ')}</span>.<br><span style="color:#bae6fd;font-size:11px;">👉 Tocca il pulsante qui sotto per aprire il modulo e completare subito l'invio al Cloud:</span><br><small style="color:#94a3b8;">Ultimo controllo: ${nowStr}</small>`;
                    }
                    if (actionsEl) {
                        pending.forEach(mod => {
                            const btn = document.createElement('button');
                            btn.type = 'button';
                            btn.className = 'suite-sync-goto-btn';
                            btn.textContent = `➡️ Apri ${mod.label} per sincronizzare`;
                            btn.addEventListener('click', (ev) => {
                                ev.stopPropagation();
                                stopSyncVoice();
                                window.location.href = mod.url;
                            });
                            actionsEl.appendChild(btn);
                        });
                    }
                } else {
                    pill.className = 'state-ok';
                    if (textEl) textEl.textContent = 'Cloud OK';
                    if (detailEl) {
                        detailEl.innerHTML = `🟢 <strong>Tutto al sicuro!</strong> Server Cloud connesso e nessuna modifica in sospeso.<br><small style="color:#94a3b8;">Ultimo controllo: ${nowStr}</small>`;
                    }
                }
                checking = false;
            }

            setTimeout(checkSyncState, 600);
            window.addEventListener('online', checkSyncState);
            window.addEventListener('offline', checkSyncState);
            window.addEventListener('storage', checkSyncState);
            window.addEventListener('focus', checkSyncState);
            setInterval(() => {
                if (document.visibilityState === 'visible') checkSyncState();
            }, 20000);
        }

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', mountSemaforo);
        } else {
            mountSemaforo();
        }
    }
    initSuiteSyncSemaforo();

    // ==============================================================================
    // 4. DETTATURA VOCALE GLOBALE ("DETTA A VOCE") SU TUTTA LA SUITE
    // ==============================================================================
    let activeRecognition = null;
    let activeMicBtn = null;
    let activeMicOrigText = '';

    function resetMicUi() {
        if (activeMicBtn) {
            activeMicBtn.classList.remove('listening');
            activeMicBtn.textContent = activeMicOrigText || '🎤 Detta';
        }
        activeRecognition = null;
        activeMicBtn = null;
        activeMicOrigText = '';
    }

    window.avviaDettaturaVocaleSuite = function (targetId, btnEl) {
        const target = document.getElementById(targetId);
        if (!target) return;

        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRec) {
            alert('La dettatura vocale non è supportata su questo browser.\nSu Android usa Chrome aggiornato oppure il microfono della tastiera del telefono.');
            return;
        }

        if (activeRecognition) {
            const wasSame = (activeMicBtn === btnEl);
            try { activeRecognition.stop(); } catch (e) {}
            resetMicUi();
            if (wasSame) return;
        }

        try {
            const rec = new SpeechRec();
            rec.lang = 'it-IT';
            rec.interimResults = false;
            rec.continuous = false;
            rec.maxAlternatives = 1;

            activeRecognition = rec;
            activeMicBtn = btnEl || null;
            activeMicOrigText = btnEl ? btnEl.textContent : '🎤 Detta';
            if (btnEl) {
                btnEl.classList.add('listening');
                btnEl.textContent = '🔴 In ascolto...';
            }

            rec.onresult = function (event) {
                try {
                    const transcript = (event.results && event.results[0] && event.results[0][0])
                        ? String(event.results[0][0].transcript || '').trim()
                        : '';
                    if (transcript) {
                        const prev = String(target.value || '');
                        if (!prev.trim()) {
                            target.value = transcript;
                        } else if (target.tagName === 'TEXTAREA') {
                            target.value = prev.replace(/\s+$/, '') + '\n' + transcript;
                        } else {
                            target.value = prev.replace(/\s+$/, '') + ' ' + transcript;
                        }
                        target.dispatchEvent(new Event('input', { bubbles: true }));
                        target.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                } catch (e) {}
            };

            rec.onerror = function (ev) {
                const err = ev && ev.error ? String(ev.error) : '';
                resetMicUi();
                if (err === 'not-allowed' || err === 'service-not-allowed') {
                    alert('Permesso microfono negato. Abilita il microfono nelle impostazioni del browser per dettare a voce.');
                } else if (err === 'network') {
                    alert('Questo browser blocca il servizio vocale online (tipico di Brave).\nPer dettare a voce usa Chrome o Edge, oppure su Windows premi tasto Windows + H.');
                } else if (err === 'audio-capture') {
                    alert('Nessun microfono rilevato o microfono occupato da un\'altra app.');
                } else if (err === 'no-speech') {
                    alert('Nessuna voce rilevata. Avvicinati al microfono, premi di nuovo "Detta" e parla chiaramente.');
                }
            };

            rec.onend = function () {
                resetMicUi();
            };

            rec.start();
        } catch (err) {
            resetMicUi();
            alert('Impossibile avviare il microfono in questo momento.');
        }
    };
})();
