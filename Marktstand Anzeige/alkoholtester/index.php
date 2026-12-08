<?php
require __DIR__ . '/sensor.php';
$daten = holeSensorDaten();
$wert = isset($daten['wert']) ? (float) $daten['wert'] : null;

if ($wert === null) {
    $stufe = 'error';
    $status = 'Keine Messung';
} elseif ($wert < 0.2) {
    $stufe = 'low';
    $status = 'Im grünen Bereich';
} elseif ($wert < 0.5) {
    $stufe = 'medium';
    $status = 'Leicht erhöht';
} else {
    $stufe = 'high';
    $status = 'Deutlich erhöht';
}
?>
<!DOCTYPE html>
<html lang="de">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>MMP News | Alkoholtester</title>
    <link rel="stylesheet" href="style.css">
</head>
<body data-level="<?= $stufe ?>">
<main class="tester-page">
    <header class="tester-header">
        <p class="tester-kicker"><span aria-hidden="true"></span> Sensorbox 05</p>
        <h1 id="tester-title">Alkoholpegel</h1>
        <p class="tester-intro">Live-Messung der aktuellen Atemluft</p>
    </header>

    <section class="tester-content" aria-labelledby="tester-title">
        <div class="tester-gauge">
            <div class="tester-reading" id="messwert" aria-live="polite" aria-atomic="true">
                <span class="tester-label">Aktueller Messwert</span>
                <span class="tester-number">
                    <strong id="wert"><?= $wert !== null ? number_format($wert, 2, '.', '') : '–' ?></strong>
                    <span id="einheit"><?= htmlspecialchars($daten['einheit'] ?? '‰') ?></span>
                </span>
                <span class="tester-status" id="status"><?= $status ?></span>
            </div>
        </div>

        <p class="tester-time">
            <span>Letzte Messung</span>
            <time id="zeit"><?= htmlspecialchars($daten['zeit'] ?? '–') ?></time>
        </p>
        <p id="fehler" class="tester-error" role="status" aria-live="polite"<?= isset($daten['fehler']) ? '' : ' hidden' ?>>
            <?= isset($daten['fehler']) ? htmlspecialchars($daten['fehler']) : '' ?>
        </p>
    </section>

    <button class="tester-refresh" id="aktualisieren" type="button">
        <span class="refresh-icon" aria-hidden="true"></span>
        <span>Messwert aktualisieren</span>
    </button>
</main>
<script src="script.js"></script>
</body>
</html>
