/**
 * SINCRONIZZAZIONE INTELLIGENTE BIDIREZIONALE (MERGE SENZA PERDITA DATI)
 * Suite Aziendale C. Milella
 * 
 * Permette di fondere le modifiche fatte offline da USB con le novita registrate online dal Cellulare.
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

const suiteDir = path.resolve(__dirname);
const rootData = path.join(suiteDir, 'data');
const renderData = path.join(suiteDir, 'AGGIORNAMENTO_RENDER', 'data');
const careassistUsbPath = path.join(suiteDir, 'public', 'careassist', 'careassist_database.json');
const careassistRenderPath = path.join(suiteDir, 'AGGIORNAMENTO_RENDER', 'public', 'careassist', 'careassist_database.json');

const CLOUD_URL_GET = 'https://careassist-suite-weuj.onrender.com/api/suite/backup-completo';
const CLOUD_URL_POST = 'https://careassist-suite-weuj.onrender.com/api/suite/ripristina-backup';

console.log('================================================================================');
console.log('   🔄 SINCRONIZZAZIONE INTELLIGENTE BIDIREZIONALE: USB <--> WEB CLOUD');
console.log('================================================================================');
console.log('[*] 1. Connessione a Cloud Web Render in corso...');

function getAdminPinLocale() {
    if (process.env.PIN_MASTER) return process.env.PIN_MASTER.trim();
    const candidates = [
        path.join(rootData, 'operatori.json'),
        path.join(renderData, 'operatori.json'),
        path.join(suiteDir, 'operatori.json'),
        path.join(suiteDir, 'AGGIORNAMENTO_RENDER', 'operatori.json')
    ];
    for (const p of candidates) {
        try {
            if (fs.existsSync(p)) {
                const ops = JSON.parse(fs.readFileSync(p, 'utf8') || '[]');
                const admin = Array.isArray(ops) && ops.find(o => o && o.ruolo === 'admin' && o.attivo !== false && o.codice);
                if (admin && admin.codice) return String(admin.codice).trim();
            }
        } catch (e) {}
    }
    return 'SOS999';
}

function getCloudAdminToken() {
    return new Promise((resolve) => {
        const body = JSON.stringify({ codice: getAdminPinLocale() });
        const urlObj = new URL('https://careassist-suite-weuj.onrender.com/api/auth/login');
        const req = https.request({
            hostname: urlObj.hostname,
            port: 443,
            path: urlObj.pathname,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(body)
            }
        }, (res) => {
            let resp = '';
            res.setEncoding('utf8');
            res.on('data', chunk => { resp += chunk; });
            res.on('end', () => {
                try {
                    const d = JSON.parse(resp);
                    resolve((d && d.token) ? d.token : '');
                } catch (e) {
                    resolve('');
                }
            });
        });
        req.on('error', () => resolve(''));
        req.write(body);
        req.end();
    });
}

function getCloudData(token) {
    return new Promise((resolve, reject) => {
        const urlObj = new URL(CLOUD_URL_GET);
        const headers = {};
        if (token) headers['Authorization'] = 'Bearer ' + token;
        const req = https.request({
            hostname: urlObj.hostname,
            port: 443,
            path: urlObj.pathname,
            method: 'GET',
            headers
        }, (res) => {
            if (res.statusCode !== 200) {
                return reject(new Error('Cloud ha risposto con codice HTTP ' + res.statusCode));
            }
            let data = '';
            res.setEncoding('utf8');
            res.on('data', chunk => { data += chunk; });
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(data);
                    if (!parsed || !parsed.dati) {
                        return reject(new Error('Risposta Cloud priva della sezione dati.'));
                    }
                    resolve(parsed.dati);
                } catch(err) {
                    reject(err);
                }
            });
        });
        req.on('error', (e) => reject(e));
        req.end();
    });
}

function postCloudData(mergedPayload, token) {
    return new Promise((resolve, reject) => {
        const jsonStr = JSON.stringify(mergedPayload);
        const urlObj = new URL(CLOUD_URL_POST);
        const headers = {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(jsonStr)
        };
        if (token) headers['Authorization'] = 'Bearer ' + token;
        const options = {
            hostname: urlObj.hostname,
            port: 443,
            path: urlObj.pathname,
            method: 'POST',
            headers
        };

        const req = https.request(options, (res) => {
            let resp = '';
            res.setEncoding('utf8');
            res.on('data', chunk => { resp += chunk; });
            res.on('end', () => {
                try {
                    const r = JSON.parse(resp);
                    if (res.statusCode === 200 && r.success) {
                        resolve(r);
                    } else {
                        reject(new Error(r.message || resp));
                    }
                } catch(e) {
                    reject(new Error('Risposta non JSON dal Cloud: ' + resp));
                }
            });
        });
        req.on('error', (e) => reject(e));
        req.write(jsonStr);
        req.end();
    });
}

function readLocalJson(filePath) {
    if (fs.existsSync(filePath)) {
        try {
            const txt = fs.readFileSync(filePath, 'utf8');
            if (txt && txt.trim()) return JSON.parse(txt);
        } catch(e) {}
    }
    return null;
}

function saveLocalJson(filePath, dataObj) {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(dataObj, null, 2), 'utf8');
}

/**
 * FUSIONE CAREASSIST PRO
 */
function mergeCareAssist(localCA, cloudCA) {
    if (!localCA && !cloudCA) return null;
    if (!localCA) return cloudCA;
    if (!cloudCA) return localCA;

    const merged = { ...cloudCA, ...localCA };
    merged.lastModified = new Date().toISOString();
    merged.lastModifiedBy = 'Merge Intelligente USB <-> Web';

    const localPazienti = Array.isArray(localCA.pazienti) ? localCA.pazienti : [];
    const cloudPazienti = Array.isArray(cloudCA.pazienti) ? cloudCA.pazienti : [];
    const allPazMap = new Map();

    // Inserisci prima i cloud
    cloudPazienti.forEach(p => { if (p && p.id != null) allPazMap.set(String(p.id), JSON.parse(JSON.stringify(p))); });

    // Fai merge con i locali
    localPazienti.forEach(locP => {
        if (!locP || locP.id == null) return;
        const pId = String(locP.id);
        if (!allPazMap.has(pId)) {
            allPazMap.set(pId, JSON.parse(JSON.stringify(locP)));
        } else {
            const cP = allPazMap.get(pId);
            const fusedP = { ...cP, ...locP };

            // 1. Fondi registrazioni / cronologia senza duplicati (per ID o timestamp+testo)
            const cReg = Array.isArray(cP.registrazioni) ? cP.registrazioni : [];
            const lReg = Array.isArray(locP.registrazioni) ? locP.registrazioni : [];
            const regMap = new Map();
            cReg.forEach(r => {
                const k = r.id || (r.timestamp + '_' + (r.testo || ''));
                regMap.set(k, r);
            });
            lReg.forEach(r => {
                const k = r.id || (r.timestamp + '_' + (r.testo || ''));
                regMap.set(k, r);
            });
            fusedP.registrazioni = Array.from(regMap.values()).sort((a,b) => (new Date(b.timestamp) - new Date(a.timestamp)));

            // 2. Fondi Terapie / Farmaci
            const cTer = Array.isArray(cP.terapie) ? cP.terapie : [];
            const lTer = Array.isArray(locP.terapie) ? locP.terapie : [];
            const terMap = new Map();
            cTer.forEach(t => { if (t && t.id != null) terMap.set(String(t.id), t); });
            lTer.forEach(t => {
                if (!t || t.id == null) return;
                const tId = String(t.id);
                if (!terMap.has(tId)) {
                    terMap.set(tId, t);
                } else {
                    const ct = terMap.get(tId);
                    // Mantieni chi ha somministrazione piu recente
                    const locTime = t.fattoOggiTimestamp ? new Date(t.fattoOggiTimestamp).getTime() : 0;
                    const cldTime = ct.fattoOggiTimestamp ? new Date(ct.fattoOggiTimestamp).getTime() : 0;
                    if (locTime >= cldTime) {
                        terMap.set(tId, { ...ct, ...t });
                    } else {
                        terMap.set(tId, { ...t, ...ct });
                    }
                }
            });
            const _oggiIso = (() => {
                const d = new Date();
                return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
            })();
            fusedP.terapie = Array.from(terMap.values()).map(t => {
                if (t && t.fattoOggi && t.fattoOggiGiorno && t.fattoOggiGiorno !== _oggiIso) {
                    return { ...t, fattoOggi: false, saltatoOggi: false };
                }
                return t;
            });

            // 3. Fondi Visite senza perdere modifiche mobile o PC
            const cVis = Array.isArray(cP.visite) ? cP.visite : [];
            const lVis = Array.isArray(locP.visite) ? locP.visite : [];
            const visMap = new Map();
            cVis.forEach(v => { if (v && v.id != null) visMap.set(String(v.id), v); });
            lVis.forEach(v => {
                if (!v || v.id == null) return;
                const vId = String(v.id);
                visMap.set(vId, visMap.has(vId) ? { ...visMap.get(vId), ...v } : v);
            });
            fusedP.visite = Array.from(visMap.values());

            allPazMap.set(pId, fusedP);
        }
    });

    merged.pazienti = Array.from(allPazMap.values());

    // 4. Fondi _cestino mantenendo solo gli ultimi 30 giorni e massimo 100 elementi
    const cCest = Array.isArray(cloudCA._cestino) ? cloudCA._cestino : [];
    const lCest = Array.isArray(localCA._cestino) ? localCA._cestino : [];
    const cestMap = new Map();
    const limiteCestino = Date.now() - 30 * 86400000;
    [...cCest, ...lCest].forEach(item => {
        if (!item || !item.id) return;
        if (item.ts && item.ts <= limiteCestino) return;
        cestMap.set(String(item.id), item);
    });
    merged._cestino = Array.from(cestMap.values())
        .sort((a, b) => (b.ts || 0) - (a.ts || 0))
        .slice(0, 100);

    return merged;
}

/**
 * FUSIONE INVENTARIO (Array di oggetti con ID o codice)
 */
function mergeArrayById(localArr, cloudArr) {
    if (!localArr && !cloudArr) return [];
    if (!localArr) return cloudArr;
    if (!cloudArr) return localArr;

    const map = new Map();
    cloudArr.forEach(item => {
        const k = String(item.id || item.codice || item.nome || Math.random());
        map.set(k, item);
    });
    localArr.forEach(item => {
        const k = String(item.id || item.codice || item.nome || Math.random());
        if (map.has(k)) {
            map.set(k, { ...map.get(k), ...item });
        } else {
            map.set(k, item);
        }
    });
    return Array.from(map.values());
}

/**
 * FUSIONE RICETTARIO (vince la versione con updatedAt piu recente o contenuto piu completo)
 */
function mergeRicette(localArr, cloudArr) {
    if (!localArr && !cloudArr) return [];
    if (!localArr) return cloudArr;
    if (!cloudArr) return localArr;

    const scoreContent = (r) =>
        String(r && r.ingredienti || '').trim().length +
        String(r && r.procedimento || '').trim().length +
        String(r && r.note || '').trim().length +
        String(r && r.curiosita || '').trim().length;

    const map = new Map();
    cloudArr.forEach(item => {
        if (!item) return;
        const k = String(item.id || item.titolo || Math.random());
        map.set(k, item);
    });
    localArr.forEach(loc => {
        if (!loc) return;
        const k = String(loc.id || loc.titolo || Math.random());
        if (!map.has(k)) {
            map.set(k, loc);
            return;
        }
        const cld = map.get(k);
        const locTs = Number(loc.updatedAt || 0);
        const cldTs = Number(cld.updatedAt || 0);
        if (locTs > cldTs) {
            map.set(k, loc);
        } else if (cldTs > locTs) {
            map.set(k, cld);
        } else if (scoreContent(loc) >= scoreContent(cld)) {
            map.set(k, loc);
        } else {
            map.set(k, cld);
        }
    });
    return Array.from(map.values());
}

/**
 * FUSIONE MODULO A OGGETTO CHIAVE-VALORE
 */
function mergeObjectByKey(localObj, cloudObj) {
    if (!localObj && !cloudObj) return {};
    if (!localObj) return cloudObj;
    if (!cloudObj) return localObj;
    return { ...cloudObj, ...localObj };
}

/**
 * FUSIONE INTELLIGENTE PROGETTO SALUTE (WEIGHTLOG PER DATA/TIMESTAMP & DELETED LOG)
 */
function mergeSalute(localObj, cloudObj) {
    if (!localObj && !cloudObj) return {};
    if (!localObj) return cloudObj;
    if (!cloudObj) return localObj;

    const merged = { ...cloudObj, ...localObj };
    const lmLocal = Number(localObj.lastModified || 0);
    const lmCloud = Number(cloudObj.lastModified || 0);
    if (lmCloud > lmLocal) merged.lastModified = cloudObj.lastModified;

    const delSet = new Set([
        ...(Array.isArray(cloudObj._deletedWeightsLog) ? cloudObj._deletedWeightsLog : []),
        ...(Array.isArray(localObj._deletedWeightsLog) ? localObj._deletedWeightsLog : [])
    ]);
    merged._deletedWeightsLog = Array.from(delSet);

    const parseLog = (raw) => {
        if (!raw) return [];
        if (Array.isArray(raw)) return raw;
        try {
            const p = JSON.parse(raw);
            return Array.isArray(p) ? p : [];
        } catch (e) {
            return [];
        }
    };

    const mergeWeightArrays = (profName, arrA, arrB) => {
        const map = new Map();
        arrA.forEach(item => {
            if (item && item.date) map.set(item.date, item);
        });
        arrB.forEach(item => {
            if (!item || !item.date) return;
            const prev = map.get(item.date);
            if (!prev || Number(item.timestamp || 0) >= Number(prev.timestamp || 0)) {
                map.set(item.date, item);
            }
        });
        return Array.from(map.values())
            .filter(item => !delSet.has(profName + '|' + item.date))
            .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || (Number(a.timestamp || 0) - Number(b.timestamp || 0)));
    };

    const allKeys = new Set([...Object.keys(cloudObj), ...Object.keys(localObj)]);
    allKeys.forEach(k => {
        if (!k.startsWith('weightLog_')) return;
        const profName = k.replace('weightLog_', '');
        const arrCloud = parseLog(cloudObj[k]);
        const arrLocal = parseLog(localObj[k]);
        merged[k] = JSON.stringify(mergeWeightArrays(profName, arrLocal, arrCloud));
    });

    // Sincronizza weightLog_moglie e weightLog_1
    const wm = parseLog(merged['weightLog_moglie']);
    const w1 = parseLog(merged['weightLog_1']);
    if (wm.length > 0 || w1.length > 0) {
        const synced = mergeWeightArrays('moglie', wm, w1).filter(item => !delSet.has('1|' + item.date));
        const syncedStr = JSON.stringify(synced);
        merged['weightLog_moglie'] = syncedStr;
        merged['weightLog_1'] = syncedStr;
    }

    return merged;
}

/**
 * FUSIONE INTELLIGENTE FLOTTA VEICOLI (RIFORNIMENTI, SPESE & RIMBORSI PER ID)
 */
function mergeVeicoli(localObj, cloudObj) {
    if (!localObj && !cloudObj) return {};
    if (!localObj) return cloudObj;
    if (!cloudObj) return localObj;

    const merged = { ...cloudObj, ...localObj };
    const getStableKey = (item) => {
        if (item.id != null && String(item.id).trim() !== '') return 'id:' + String(item.id);
        if (item.mese != null && String(item.mese).trim() !== '') return 'mese:' + String(item.mese).trim().toLowerCase();
        return 'json:' + JSON.stringify(item);
    };
    const mergeByKey = (arrC, arrL, sortByDateDesc) => {
        const c = Array.isArray(arrC) ? arrC : [];
        const l = Array.isArray(arrL) ? arrL : [];
        const map = new Map();
        c.forEach((item) => {
            if (!item || typeof item !== 'object') return;
            map.set(getStableKey(item), item);
        });
        l.forEach((item) => {
            if (!item || typeof item !== 'object') return;
            const k = getStableKey(item);
            map.set(k, map.has(k) ? { ...map.get(k), ...item } : item);
        });
        const out = Array.from(map.values());
        if (sortByDateDesc) {
            out.sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));
        }
        return out;
    };

    if (cloudObj.rifornimenti || localObj.rifornimenti) {
        merged.rifornimenti = mergeByKey(cloudObj.rifornimenti, localObj.rifornimenti, true);
    }
    if (cloudObj.spese || localObj.spese) {
        merged.spese = mergeByKey(cloudObj.spese, localObj.spese, true);
    }
    if (cloudObj.rimborsiMesi || localObj.rimborsiMesi) {
        merged.rimborsiMesi = mergeByKey(cloudObj.rimborsiMesi, localObj.rimborsiMesi, false);
    }
    return merged;
}

/**
 * FUSIONE PROGETTI/APP DEL LAUNCHER (ARRAY ORDINATO)
 * L'ordine locale (PC) vince; le app presenti solo sul cloud vengono aggiunte in fondo.
 */
function mergeProgetti(localArr, cloudArr) {
    const loc = Array.isArray(localArr) ? localArr : null;
    const cld = Array.isArray(cloudArr) ? cloudArr : null;
    if (!loc && !cld) return null;
    if (!loc) return cld;
    if (!cld) return loc;
    const cloudMap = new Map(cld.filter(p => p && p.id).map(p => [p.id, p]));
    const result = [];
    const seen = new Set();
    loc.forEach(p => {
        if (!p || !p.id || seen.has(p.id)) return;
        seen.add(p.id);
        result.push({ ...(cloudMap.get(p.id) || {}), ...p });
    });
    cld.forEach(p => {
        if (!p || !p.id || seen.has(p.id)) return;
        seen.add(p.id);
        result.push(p);
    });
    return result;
}

async function main() {
    try {
        const authToken = await getCloudAdminToken();
        const cloudDati = await getCloudData(authToken);
        console.log('  [+] Dati Cloud scaricati correttamente.');

        console.log('[*] 2. Lettura dati locali da USB (unendo AGGIORNAMENTO_RENDER e USB root)...');
        const localCA = mergeCareAssist(readLocalJson(careassistRenderPath), readLocalJson(careassistUsbPath));
        const localInv = mergeArrayById(readLocalJson(path.join(renderData, 'inventario.json')), readLocalJson(path.join(rootData, 'inventario.json')));
        const localSalute = mergeSalute(readLocalJson(path.join(renderData, 'salute_db.json')), readLocalJson(path.join(rootData, 'salute_db.json')));
        const localVeicoli = mergeVeicoli(
            readLocalJson(path.join(renderData, 'veicoli_cloud_db.json')) || readLocalJson(path.join(renderData, 'veicoli_db.json')),
            readLocalJson(path.join(rootData, 'veicoli_cloud_db.json')) || readLocalJson(path.join(rootData, 'veicoli_db.json'))
        );
        const localRicette = mergeRicette(readLocalJson(path.join(renderData, 'ricette.json')), readLocalJson(path.join(rootData, 'ricette.json')));
        const localTurnario = mergeObjectByKey(readLocalJson(path.join(renderData, 'turnario_settimanale.json')), readLocalJson(path.join(rootData, 'turnario_settimanale.json')));
        const localProgetti = mergeProgetti(
            readLocalJson(path.join(renderData, 'progetti_config.json')) || readLocalJson(path.join(suiteDir, 'AGGIORNAMENTO_RENDER', 'progetti_config.json')),
            readLocalJson(path.join(rootData, 'progetti_config.json'))
        );

        console.log('[*] 3. Esecuzione fusione intelligente (Merge senza sovrascritture)...');
        const mergedCareAssist = mergeCareAssist(localCA, cloudDati.careassist);
        const mergedInventario = mergeArrayById(localInv, cloudDati.inventario);
        const mergedSalute = mergeSalute(localSalute, cloudDati.salute);
        const mergedVeicoli = mergeVeicoli(localVeicoli, cloudDati.veicoli);
        const mergedRicette = mergeRicette(localRicette, cloudDati.ricette);
        const mergedTurnario = mergeObjectByKey(localTurnario, cloudDati.turnario);
        const mergedProgetti = mergeProgetti(localProgetti, cloudDati.progetti);

        // SALVA SU USB IN TUTTE LE CARTELLE
        console.log('[*] 4. Aggiornamento file locali su Chiavetta USB...');
        if (mergedCareAssist) {
            saveLocalJson(careassistUsbPath, mergedCareAssist);
            saveLocalJson(careassistRenderPath, mergedCareAssist);
            console.log('  [OK] CareAssist Pro salvato su USB (terapie e note unificate)');
        }
        if (mergedInventario) {
            saveLocalJson(path.join(rootData, 'inventario.json'), mergedInventario);
            saveLocalJson(path.join(renderData, 'inventario.json'), mergedInventario);
            console.log('  [OK] Inventario salvato su USB (' + mergedInventario.length + ' elementi)');
        }
        if (mergedSalute) {
            saveLocalJson(path.join(rootData, 'salute_db.json'), mergedSalute);
            saveLocalJson(path.join(renderData, 'salute_db.json'), mergedSalute);
            console.log('  [OK] Salute DB salvato su USB');
        }
        if (mergedVeicoli) {
            saveLocalJson(path.join(rootData, 'veicoli_cloud_db.json'), mergedVeicoli);
            saveLocalJson(path.join(renderData, 'veicoli_cloud_db.json'), mergedVeicoli);
            console.log('  [OK] Veicoli DB salvato su USB');
        }
        if (mergedRicette) {
            saveLocalJson(path.join(rootData, 'ricette.json'), mergedRicette);
            saveLocalJson(path.join(renderData, 'ricette.json'), mergedRicette);
            console.log('  [OK] Ricettario salvato su USB (' + mergedRicette.length + ' ricette)');
        }
        if (mergedTurnario) {
            saveLocalJson(path.join(rootData, 'turnario_settimanale.json'), mergedTurnario);
            saveLocalJson(path.join(renderData, 'turnario_settimanale.json'), mergedTurnario);
            console.log('  [OK] Turnario salvato su USB');
        }
        if (mergedProgetti) {
            saveLocalJson(path.join(rootData, 'progetti_config.json'), mergedProgetti);
            saveLocalJson(path.join(renderData, 'progetti_config.json'), mergedProgetti);
            saveLocalJson(path.join(suiteDir, 'AGGIORNAMENTO_RENDER', 'progetti_config.json'), mergedProgetti);
            console.log('  [OK] Progetti & Launcher salvati su USB');
        }

        // CARICA IL MERGED SU CLOUD UN MODULO ALLA VOLTA (EVITA PAYLOAD TOO LARGE)
        console.log('[*] 5. Trasmissione modulare (un modulo alla volta) a Cloud Web Render...');
        const moduliDaInviare = [
            { nome: 'CareAssist Pro', chiave: 'careassist', valore: mergedCareAssist },
            { nome: 'Inventario', chiave: 'inventario', valore: mergedInventario },
            { nome: 'Progetto Salute', chiave: 'salute', valore: mergedSalute },
            { nome: 'Flotta Veicoli', chiave: 'veicoli', valore: mergedVeicoli },
            { nome: 'Ricettario', chiave: 'ricette', valore: mergedRicette },
            { nome: 'Turnario', chiave: 'turnario', valore: mergedTurnario },
            { nome: 'Progetti & Launcher', chiave: 'progetti', valore: mergedProgetti }
        ];

        let moduliOk = 0;
        let moduliFail = 0;
        for (const mod of moduliDaInviare) {
            if (!mod.valore) continue;
            const singlePayload = {
                suite: 'Suite Milella Aziendale',
                versione: '2.5.0',
                timestamp: new Date().toISOString(),
                autore: 'Merge Automatico Intelligente USB-Web (Modulare)',
                dati: { [mod.chiave]: mod.valore }
            };
            const kb = (Buffer.byteLength(JSON.stringify(singlePayload)) / 1024).toFixed(1);
            try {
                await postCloudData(singlePayload, authToken);
                console.log('  [OK] Cloud aggiornato: ' + mod.nome + ' (' + kb + ' KB)');
                moduliOk++;
            } catch (modErr) {
                console.error('  [ERRORE] Invio Cloud fallito per ' + mod.nome + ' (' + kb + ' KB): ' + modErr.message);
                moduliFail++;
            }
        }

        if (moduliFail > 0) {
            throw new Error(moduliFail + ' moduli non sincronizzati su Cloud (' + moduliOk + ' riusciti).');
        }

        console.log('\n================================================================================');
        console.log('  ✅ SINCRONIZZAZIONE INTELLIGENTE COMPLETATA CON SUCCESSO!');
        console.log('  - Le novita registrate dal Cellulare sono state importate sulla USB');
        console.log('  - Le modifiche fatte dal PC offline sono state caricate sul Cloud');
        console.log('  - Nessun dato e andato perso o sovrascritto.');
        console.log('================================================================================\n');

    } catch (err) {
        console.error('\n[ERRORE DURANTE LA SINCRONIZZAZIONE]:', err.message);
        process.exit(1);
    }
}

main();
