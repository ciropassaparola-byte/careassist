/**
 * COLLAUDO AUTOMATICO SUITE C. MILELLA
 * Verifica in ~5 secondi: sintassi JS/HTML, parità file USB <-> Render, sicurezza HTTP e API dati.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname);
const RENDER_DIR = fs.existsSync(path.join(ROOT, 'AGGIORNAMENTO_RENDER'))
    ? path.join(ROOT, 'AGGIORNAMENTO_RENDER')
    : ROOT;
const USB_ROOT = fs.existsSync(path.join(ROOT, 'AGGIORNAMENTO_RENDER'))
    ? ROOT
    : path.resolve(ROOT, '..');

let passed = 0;
let failed = 0;

function pass(label, detail) {
    passed++;
    console.log('  [PASS] ' + label + (detail ? ' — ' + detail : ''));
}

function fail(label, detail) {
    failed++;
    console.error('  [FAIL] ' + label + (detail ? ' — ' + detail : ''));
}

function sha256(filePath) {
    return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function checkSyntax() {
    console.log('\n=== 1. VERIFICA SINTASSI JS & SCRIPT INLINE ===');
    const jsFiles = [
        'server.js',
        'sincronizzazione_intelligente.js',
        'public/sw.js',
        'public/app.js',
        'public/suite_nav.js',
        'public/suite_security_gate.js',
        'public/suite_shield.js',
        'public/careassist/app.js',
        'public/careassist/sw.js',
        'public/veicoli_mobile/app.js',
        'public/ricettario/app.js',
        'public/ricettario/sw.js'
    ];
    for (const rel of jsFiles) {
        const full = path.join(RENDER_DIR, rel);
        try {
            const code = fs.readFileSync(full, 'utf8');
            new vm.Script(code, { filename: rel });
            pass('JS ' + rel);
        } catch (e) {
            fail('JS ' + rel, e.message);
        }
    }

    const htmlFiles = [
        'public/launcher.html',
        'public/salute/index.html',
        'public/careassist/turni.html',
        'public/ricettario/index.html',
        'public/veicoli_mobile/index.html',
        'public/inventario.html'
    ];
    const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
    for (const rel of htmlFiles) {
        const full = path.join(RENDER_DIR, rel);
        try {
            const html = fs.readFileSync(full, 'utf8');
            let m;
            let count = 0;
            re.lastIndex = 0;
            while ((m = re.exec(html)) !== null) {
                count++;
                new vm.Script(m[1], { filename: rel + '#script_' + count });
            }
            pass('HTML inline ' + rel, count + ' blocchi script OK');
        } catch (e) {
            fail('HTML inline ' + rel, e.message);
        }
    }
}

function checkParity() {
    console.log('\n=== 2. VERIFICA PARITA FILE (USB <-> AGGIORNAMENTO_RENDER) ===');
    if (RENDER_DIR === USB_ROOT) {
        pass('Parita saltata (esecuzione diretta dentro AGGIORNAMENTO_RENDER)');
        return;
    }

    const pairs = [
        'server.js',
        'sincronizzazione_intelligente.js',
        'collaudo_suite.js',
        'public/launcher.html',
        'public/sw.js',
        'public/app.js',
        'public/suite_nav.js',
        'public/suite_security_gate.js',
        'public/suite_shield.js',
        'public/inventario.html',
        'public/style.css',
        'public/salute/index.html',
        'public/veicoli_mobile/app.js',
        'public/veicoli_mobile/index.html',
        'public/ricettario/app.js',
        'public/ricettario/index.html',
        'public/ricettario/style.css',
        'public/ricettario/sw.js'
    ];
    for (const rel of pairs) {
        const a = path.join(RENDER_DIR, rel);
        const b = path.join(USB_ROOT, rel);
        if (!fs.existsSync(a) || !fs.existsSync(b)) {
            fail('Parita ' + rel, 'file mancante');
            continue;
        }
        if (sha256(a) === sha256(b)) pass('Parita ' + rel);
        else fail('Parita ' + rel, 'hash diversi tra USB e AGGIORNAMENTO_RENDER');
    }

    const caFiles = ['app.js', 'index.html', 'sw.js', 'turni.html', 'qrcode_data_uri.js', 'suite_nav.js', 'suite_security_gate.js'];
    for (const f of caFiles) {
        const p1 = path.join(RENDER_DIR, 'public', 'careassist', f);
        const p2 = path.join(USB_ROOT, 'public', 'careassist', f);
        const p3 = path.join(USB_ROOT, 'CareAssist_Pro', f);
        if (!fs.existsSync(p1) || !fs.existsSync(p2) || !fs.existsSync(p3)) {
            fail('CareAssist 3-way ' + f, 'file mancante in una delle 3 cartelle');
            continue;
        }
        const h1 = sha256(p1);
        if (h1 === sha256(p2) && h1 === sha256(p3)) pass('CareAssist 3-way ' + f);
        else fail('CareAssist 3-way ' + f, 'disallineamento tra le 3 cartelle');
    }
}

function httpReq(port, method, urlPath, body, headers) {
    return new Promise((resolve, reject) => {
        const req = http.request({
            hostname: '127.0.0.1',
            port,
            path: urlPath,
            method,
            headers: headers || {}
        }, (res) => {
            let data = '';
            res.on('data', c => data += c);
            res.on('end', () => resolve({ status: res.statusCode, body: data }));
        });
        req.on('error', reject);
        if (body) req.write(body);
        req.end();
    });
}

function getAdminPin() {
    if (process.env.PIN_MASTER) return process.env.PIN_MASTER.trim();
    const opPath = path.join(RENDER_DIR, 'data', 'operatori.json');
    try {
        if (fs.existsSync(opPath)) {
            const ops = JSON.parse(fs.readFileSync(opPath, 'utf8') || '[]');
            const adm = Array.isArray(ops) && ops.find(o => o && o.ruolo === 'admin' && o.attivo !== false && o.codice);
            if (adm && adm.codice) return String(adm.codice).trim();
        }
    } catch (e) {}
    return 'SOS999';
}

async function checkHttpServer() {
    console.log('\n=== 3. COLLAUDO HTTP SICUREZZA, APP & API DATI (PORTA 3988) ===');
    const PORT = 3988;
    const env = Object.assign({}, process.env, { PORT: String(PORT), MONGODB_URI: '' });
    const srv = spawn(process.execPath, [path.join(RENDER_DIR, 'server.js')], {
        cwd: RENDER_DIR,
        env,
        stdio: ['ignore', 'pipe', 'pipe']
    });

    try {
        let ready = false;
        for (let i = 0; i < 40; i++) {
            try {
                const ping = await httpReq(PORT, 'GET', '/ping');
                if (ping.status === 200) { ready = true; break; }
            } catch (e) {}
            await new Promise(r => setTimeout(r, 250));
        }
        if (!ready) {
            fail('Avvio server locale', 'timeout su /ping');
            return;
        }
        pass('Avvio server locale', 'risposta su /ping');

        // Sicurezza file e backup protetti
        const secChecks = [
            ['GET', '/server.js', 403],
            ['GET', '/data/operatori.json', 403],
            ['GET', '/careassist/careassist_database.json', 403],
            ['GET', '/api/suite/backup-completo', 401],
            ['POST', '/api/suite/ripristina-backup', 401]
        ];
        for (const [m, p, exp] of secChecks) {
            const r = await httpReq(PORT, m, p, m === 'POST' ? '{}' : null, m === 'POST' ? { 'Content-Type': 'application/json' } : {});
            if (r.status === exp) pass('Sicurezza ' + m + ' ' + p, 'HTTP ' + r.status);
            else fail('Sicurezza ' + m + ' ' + p, 'atteso ' + exp + ', ottenuto ' + r.status);
        }

        // App raggiungibili
        const appPaths = ['/launcher.html', '/careassist/index.html', '/salute/', '/veicoli_mobile/', '/ricettario/', '/ricettario/style.css', '/ricettario/app.js', '/suite_shield.js', '/inventario.html', '/style.css'];
        for (const p of appPaths) {
            const r = await httpReq(PORT, 'GET', p);
            if (r.status === 200) pass('App GET ' + p, 'HTTP 200');
            else fail('App GET ' + p, 'HTTP ' + r.status);
        }

        // Foto Ricettario via /uploads fallback
        const fotoRicRes = await httpReq(PORT, 'GET', '/uploads/pasta_lenticchie.jpg');
        if (fotoRicRes.status === 200 && fotoRicRes.body.length > 1000) {
            pass('Foto Ricettario GET /uploads/pasta_lenticchie.jpg', 'HTTP 200 (' + fotoRicRes.body.length + ' B)');
        } else {
            fail('Foto Ricettario GET /uploads/pasta_lenticchie.jpg', 'HTTP ' + fotoRicRes.status);
        }

        // API dati reali
        const caRes = await httpReq(PORT, 'GET', '/api/get-db');
        try {
            const ca = JSON.parse(caRes.body || '{}');
            if (caRes.status === 200 && Array.isArray(ca.pazienti) && ca.pazienti.length >= 4) {
                pass('API CareAssist /api/get-db', ca.pazienti.length + ' pazienti');
            } else fail('API CareAssist /api/get-db', 'HTTP ' + caRes.status);
        } catch (e) { fail('API CareAssist /api/get-db', e.message); }

        const salRes = await httpReq(PORT, 'GET', '/api/salute/data');
        try {
            const sal = JSON.parse(salRes.body || '{}');
            const wm = typeof sal.weightLog_moglie === 'string' ? JSON.parse(sal.weightLog_moglie) : (sal.weightLog_moglie || []);
            const okWeight = Array.isArray(wm) && wm.some(x => x && x.date === '2026-12-02' && Number(x.weight) === 87.2);
            if (salRes.status === 200 && okWeight) {
                pass('API Salute /api/salute/data', 'pesata 2026-12-02 (87.2 kg) presente');
            } else fail('API Salute /api/salute/data', 'HTTP ' + salRes.status + ', hasWeight=' + okWeight);
        } catch (e) { fail('API Salute /api/salute/data', e.message); }

        const veiRes = await httpReq(PORT, 'GET', '/api/veicoli/data');
        try {
            const vei = JSON.parse(veiRes.body || '{}');
            if (veiRes.status === 200 && vei && (Array.isArray(vei.rifornimenti) || Array.isArray(vei.spese))) {
                pass('API Veicoli /api/veicoli/data', 'rifornimenti=' + (vei.rifornimenti || []).length + ', spese=' + (vei.spese || []).length);
            } else fail('API Veicoli /api/veicoli/data', 'HTTP ' + veiRes.status);
        } catch (e) { fail('API Veicoli /api/veicoli/data', e.message); }

        const ricRes = await httpReq(PORT, 'GET', '/api/recipes');
        try {
            const ric = JSON.parse(ricRes.body || '[]');
            if (ricRes.status === 200 && Array.isArray(ric) && ric.length > 0) {
                pass('API Ricettario /api/recipes', ric.length + ' ricette');
            } else fail('API Ricettario /api/recipes', 'HTTP ' + ricRes.status);
        } catch (e) { fail('API Ricettario /api/recipes', e.message); }

        const invRes = await httpReq(PORT, 'GET', '/api/inventory');
        try {
            const inv = JSON.parse(invRes.body || '[]');
            if (invRes.status === 200 && Array.isArray(inv) && inv.length > 0) {
                pass('API Inventario /api/inventory', inv.length + ' attrezzature');
            } else fail('API Inventario /api/inventory', 'HTTP ' + invRes.status);
        } catch (e) { fail('API Inventario /api/inventory', e.message); }

        // Login Admin + Backup completo con tutte le 6 sezioni
        const loginRes = await httpReq(PORT, 'POST', '/api/auth/login', JSON.stringify({ codice: getAdminPin() }), { 'Content-Type': 'application/json' });
        let token = '';
        try {
            const ld = JSON.parse(loginRes.body || '{}');
            token = ld.token || '';
            if (loginRes.status === 200 && Boolean(token)) pass('Login Admin POST /api/auth/login', 'token valido emesso');
            else fail('Login Admin POST /api/auth/login', 'HTTP ' + loginRes.status);
        } catch (e) { fail('Login Admin POST /api/auth/login', e.message); }

        if (token) {
            const bkpRes = await httpReq(PORT, 'GET', '/api/suite/backup-completo', null, { 'Authorization': 'Bearer ' + token });
            try {
                const bkp = JSON.parse(bkpRes.body || '{}');
                const keys = Object.keys(bkp.dati || {});
                const reqKeys = ['careassist', 'salute', 'veicoli', 'inventario', 'ricette', 'turnario'];
                const missing = reqKeys.filter(k => !keys.includes(k));
                if (bkpRes.status === 200 && missing.length === 0) {
                    pass('Backup completo autenticato', 'tutte le 6 sezioni presenti');
                } else {
                    fail('Backup completo autenticato', 'HTTP ' + bkpRes.status + ', mancanti=' + missing.join(','));
                }
            } catch (e) { fail('Backup completo autenticato', e.message); }
        }
    } finally {
        try { srv.kill(); } catch (e) {}
    }
}

(async () => {
    console.log('================================================================================');
    console.log('   🛡️ COLLAUDO AUTOMATICO SUITE C. MILELLA');
    console.log('================================================================================');
    checkSyntax();
    checkParity();
    await checkHttpServer();
    console.log('\n--------------------------------------------------------------------------------');
    console.log('  RISULTATO FINALE: ' + passed + ' PASS | ' + failed + ' FAIL');
    console.log('--------------------------------------------------------------------------------\n');
    process.exit(failed > 0 ? 1 : 0);
})();
