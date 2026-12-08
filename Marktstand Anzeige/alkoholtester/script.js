// Aktualisiert die Werte alle 5 Sekunden über daten.php, ohne die Seite neu zu laden.
const INTERVALL_MS = 5000;

function setzeAnzeige(wert) {
    let stufe = 'high';
    let status = 'Deutlich erhöht';

    if (wert < 0.2) {
        stufe = 'low';
        status = 'Im grünen Bereich';
    } else if (wert < 0.5) {
        stufe = 'medium';
        status = 'Leicht erhöht';
    }

    document.body.dataset.level = stufe;
    document.getElementById('status').textContent = status;
}

async function aktualisieren() {
    const fehlerEl = document.getElementById('fehler');
    const aktualisierenButton = document.getElementById('aktualisieren');
    aktualisierenButton.disabled = true;

    try {
        const antwort = await fetch('daten.php', { cache: 'no-store' });
        if (!antwort.ok) {
            throw new Error(`HTTP ${antwort.status}`);
        }
        const daten = await antwort.json();

        if (daten.fehler) {
            fehlerEl.textContent = daten.fehler;
            fehlerEl.hidden = false;
            document.body.dataset.level = 'error';
            document.getElementById('status').textContent = 'Keine Messung';
            return;
        }

        const wert = Number(daten.wert);
        fehlerEl.textContent = '';
        fehlerEl.hidden = true;
        document.getElementById('wert').textContent = wert.toFixed(2);
        document.getElementById('einheit').textContent = daten.einheit;
        document.getElementById('zeit').textContent = daten.zeit || '–';
        setzeAnzeige(wert);
    } catch (e) {
        fehlerEl.textContent = 'Messwert konnte nicht aktualisiert werden.';
        fehlerEl.hidden = false;
        document.body.dataset.level = 'error';
        document.getElementById('status').textContent = 'Verbindung verloren';
    } finally {
        aktualisierenButton.disabled = false;
    }
}

document.getElementById('aktualisieren').addEventListener('click', aktualisieren);
setInterval(aktualisieren, INTERVALL_MS);
