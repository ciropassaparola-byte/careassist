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
})();
