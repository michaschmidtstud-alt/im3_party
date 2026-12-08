(() => {
    const timeline = document.querySelector(".night-timeline");
    const chapterElements = [...timeline.querySelectorAll(".night-chapter")];
    const minute = 60_000;
    const dayLength = 24 * 60 * minute;
    const maxSensorGap = 150_000;
    const numberFormat = new Intl.NumberFormat("de-CH", { maximumFractionDigits: 1 });
    const dateFormat = new Intl.DateTimeFormat("de-CH", { timeZone: "UTC", day: "numeric", month: "short" });
    const clock = (time) => new Date(time).toISOString().slice(11, 16);
    const parseTime = (value) => Date.parse(value.replace(" ", "T") + "Z");
    const nightEnd = parseTime([...chapterElements.at(-1).querySelectorAll("time")].at(-1).dateTime);
    const midnight = Math.floor(nightEnd / dayLength) * dayLength;
    const chapters = chapterElements.map((element) => ({
        element,
        start: parseTime(element.querySelector("time").dateTime)
    }));
    chapters.forEach((chapter, index) => {
        chapter.end = chapters[index + 1]?.start ?? nightEnd;
    });
    const nightStart = chapters[0].start;

    const rows = (window.PARTY_UNLOAD_DATA?.data ?? [])
        .map((row) => ({ ...row, time: parseTime(row.measured_at) }))
        .filter(({ time }) => time >= nightStart && time <= nightEnd)
        .sort((left, right) => left.time - right.time);
    const guestData = (window.PARTY_GUEST_DATA ?? []).map((entry) => {
        const time = entry.time.slice(0, 5);
        const day = time < clock(nightStart) ? midnight : midnight - dayLength;
        return { ...entry, time: parseTime(new Date(day).toISOString().slice(0, 10) + "T" + time + ":00") };
    });
    const guestSeries = guestData.filter(({ reliable, value }) => reliable && Number.isFinite(value));
    const unreliableFrom = guestData.find(({ reliable }) => reliable === false);
    const missingFrom = guestData.find(({ value }) => value === null);
    const lastAlcohol = rows.findLast((row) => row.box_id === 5 && Number.isFinite(row.alcohol_mgl));
    const sensors = (box, key) => rows.filter((row) => row.box_id === box && Number.isFinite(row[key]))
        .map((row) => ({ value: row[key], time: row.time }));
    const studioNoise = sensors(3, "noise_pct");
    const studioTemp = sensors(3, "temperature_c");
    const mensaHumidity = sensors(7, "humidity_pct");
    const inChapter = (series, chapter) => series.filter(({ time }) =>
        time >= chapter.start && (time < chapter.end || (chapter.end === nightEnd && time === nightEnd)));
    const peakOf = (series) => series.reduce((peak, point) => !peak || point.value > peak.value ? point : peak, null);
    const format = (value, unit) => `${numberFormat.format(value)}${unit ? " " + unit : ""}`;
    const bold = (value, unit) => `<strong>${format(value, unit)}</strong>`;

    const overview = [
        { id: "temperature", key: "temperature_c", label: "Temperatur", unit: "°C", accent: "red" },
        { id: "humidity", key: "humidity_pct", label: "Luftfeuchtigkeit", unit: "%", accent: "blue" },
        { id: "noise", key: "noise_pct", label: "Lautstärke", unit: "dB", accent: "orange" }
    ];
    document.getElementById("metric-grid").innerHTML = overview.map((metric) => {
        const peak = peakOf(rows.filter((row) => Number.isFinite(row[metric.key]))
            .map((row) => ({ value: row[metric.key], time: row.time })));
        return `<a class="metric-card ${metric.accent}" id="${metric.id}" href="${metric.id}.html">
            <div class="metric-label">${metric.label}</div>
            <strong>${peak ? format(peak.value, metric.unit) : "—"}</strong>
            <span class="metric-note">${peak ? `Höchstwert um ${clock(peak.time)}` : "Keine Messwerte"}</span>
        </a>`;
    }).join("");

    const [arrival, dinner, karaoke, closing] = chapters;
    const firstCounts = inChapter(guestSeries, arrival);
    const dinnerCounts = inChapter(guestSeries, dinner);
    const karaokeNoise = peakOf(inChapter(studioNoise, karaoke));
    const dinnerNoise = peakOf(inChapter(studioNoise, dinner));
    const karaokeTemp = inChapter(studioTemp, karaoke);
    const karaokeWarmest = peakOf(karaokeTemp);
    const lateNoise = inChapter(studioNoise, closing);
    const lateNoisePeak = peakOf(lateNoise);
    const lastNoise = lateNoise.at(-1);
    const humidityPeak = peakOf(inChapter(mensaHumidity, dinner));

    const studioNoiseChart = { title: "Lautstärke im Studio", series: studioNoise, unit: "dB", step: 10 };
    const chartSettings = [
        null,
        { title: "Luftfeuchtigkeit in der Mensa", series: mensaHumidity, unit: "%", step: 5 },
        studioNoiseChart,
        studioNoiseChart
    ];
    const evidence = [
        firstCounts.length >= 2
            ? `Um ${clock(firstCounts[0].time)} zählen wir ${bold(firstCounts[0].value)} Gäste. Um ${clock(firstCounts.at(-1).time)} sind es schon ${bold(firstCounts.at(-1).value)}. Fürs Namenmerken wird die Sache langsam sportlich.`
            : "",
        [
            dinnerCounts.length ? `Um ${clock(dinnerCounts[0].time)} zählen wir ${bold(dinnerCounts[0].value)} Gäste. Das erklärt, warum es am Buffet plötzlich auf Schnelligkeit ankommt.` : "",
            humidityPeak ? `Die Luftfeuchtigkeit in der Mensa erreicht um ${clock(humidityPeak.time)} ${bold(humidityPeak.value, "%")}.` : "",
            unreliableFrom ? `Ab ${clock(unreliableFrom.time)} wird bei der <a href="guests.html">Gästezählung</a> doppelt gesehen. Damit endet die verlässliche Zählreihe.` : ""
        ].join(" ").trim(),
        [
            karaokeNoise ? `Um ${clock(karaokeNoise.time)} misst das Studio ${bold(karaokeNoise.value, "dB")}${dinnerNoise && karaokeNoise.value > dinnerNoise.value ? `, also <strong>${format(karaokeNoise.value - dinnerNoise.value, "dB")} mehr</strong> als der Höchstwert im Kapitel davor` : ""}. Den Refrain hat die Box jedenfalls mitbekommen.` : "",
            karaokeWarmest && karaokeWarmest.value > karaokeTemp[0].value
                ? `Zwischen ${clock(karaokeTemp[0].time)} und ${clock(karaokeWarmest.time)} steigt die Temperatur im Studio von ${bold(karaokeTemp[0].value, "°C")} auf ${bold(karaokeWarmest.value, "°C")}.`
                : ""
        ].join(" ").trim(),
        [
            lateNoisePeak && lastNoise && lateNoisePeak.time !== lastNoise.time
                ? `Um ${clock(lateNoisePeak.time)} misst das Studio noch ${bold(lateNoisePeak.value, "dB")}. Die letzte Messung im Protokoll liegt bei ${bold(lastNoise.value, "dB")} um ${clock(lastNoise.time)}.` : "",
            missingFrom ? `Ab ${clock(missingFrom.time)} steht bei der Gästezahl nur noch ein Fragezeichen.` : "",
            `Beim letzten Shot muss die Redaktion passen. ${lastAlcohol && lastAlcohol.time >= closing.start ? `Box 5 liefert bis ${clock(lastAlcohol.time)} Signale. ` : ""}Der <a href="alcohol.html">Alkoholtester</a> liefert wegen der Fehlmessungen keinen belastbaren Pegel.`
        ].join(" ").trim()
    ];

    function renderCrowd() {
        if (!firstCounts.length) return '<p class="night-chart-empty">Gäste beim Ankommen · keine verlässliche Zählung</p>';

        const columns = 14;
        const maxGuests = peakOf(firstCounts).value;
        const icons = Array.from({ length: maxGuests }, (_, index) => {
            const x = index % columns * 18;
            const y = Math.floor(index / columns) * 20;
            return `<g transform="translate(${x} ${y})">
                <circle cx="9" cy="3" r="2"/>
                <path d="M9 6c-2.7 0-4 1.4-4 3.6V12h1.5V9.5H7V18h1.6v-5h.8v5H11V9.5h.5V12H13V9.6C13 7.4 11.7 6 9 6Z"/>
            </g>`;
        }).join("");
        return `<figure class="night-chart night-crowd">
            <figcaption><strong>Gäste beim Ankommen</strong><small class="night-crowd-count"></small></figcaption>
            <svg class="night-crowd-grid" viewBox="0 0 ${columns * 18} ${Math.ceil(maxGuests / columns) * 20}" aria-hidden="true">${icons}</svg>
        </figure>`;
    }

    function updateCrowd(panel, count) {
        if (!panel || panel.dataset.counted === String(count?.time)) return;
        panel.dataset.counted = String(count?.time);
        panel.querySelector(".night-crowd-count").textContent = count
            ? `${format(count.value)} Gäste gezählt um ${clock(count.time)}`
            : "Noch keine Zählung";
        panel.querySelectorAll(".night-crowd-grid > g").forEach((icon, index) => {
            icon.classList.toggle("is-counted", index < (count?.value ?? 0));
        });
    }

    function renderChart(chapter, settings) {
        const { series, title, unit, step } = settings;
        const points = inChapter(series, chapter);
        const peak = peakOf(points);
        if (!peak) return `<p class="night-chart-empty">${title} · keine Messwerte in diesem Zeitraum</p>`;

        const minimum = Math.floor(Math.min(...series.map(({ value }) => value)) / step) * step;
        const maximum = Math.max(minimum + step, Math.ceil(peakOf(series).value / step) * step);
        const x = (time) => 4 + (time - chapter.start) / (chapter.end - chapter.start) * 312;
        const y = (value) => 6 + (maximum - value) / (maximum - minimum) * 54;
        const path = points.map((point, index) => {
            const previous = points[index - 1];
            const command = previous && point.time - previous.time <= maxSensorGap ? "L" : "M";
            return `${command}${x(point.time).toFixed(2)},${y(point.value).toFixed(2)}`;
        }).join(" ");
        const dots = points.filter((point, index) =>
            point === peak || ((index === 0 || point.time - points[index - 1].time > maxSensorGap)
                && (index === points.length - 1 || points[index + 1].time - point.time > maxSensorGap)));
        const crossesMidnight = chapter.start < midnight && midnight < chapter.end;
        const minPoint = Math.min(...points.map(({ value }) => value));
        const summary = `Gemessen zwischen ${format(minPoint, unit)} und ${format(peak.value, unit)}. Höchstwert um ${clock(peak.time)}.`;
        return `<figure class="night-chart">
            <figcaption><strong>${title}</strong><small>${format(peak.value, unit)} · Höchstwert um ${clock(peak.time)}</small></figcaption>
            <svg viewBox="0 0 320 66" role="img" aria-label="${title}. ${summary}">
                <path class="night-chart-grid" d="M4 6H316 M4 33H316 M4 60H316"/>
                ${crossesMidnight ? `<path class="night-chart-grid" d="M${x(midnight)} 6V60"/>` : ""}
                <path class="night-chart-trace" d="${path}"/>
                ${dots.map((point) => `<circle cx="${x(point.time)}" cy="${y(point.value)}" r="${point === peak ? 3.5 : 2.5}"/>`).join("")}
            </svg>
            <div class="night-chart-axis">
                <span>${clock(chapter.start)}</span>
                ${crossesMidnight ? `<span class="night-midnight" style="left:${x(midnight) / 3.2}%">00:00</span>` : ""}
                <span>${clock(chapter.end)}</span>
            </div>
            <small class="night-chart-scale">Skala ${format(minimum, unit)} bis ${format(maximum, unit)}</small>
        </figure>`;
    }

    chapters.forEach((chapter, index) => {
        chapter.chart = chapter === arrival ? renderCrowd() : renderChart(chapter, chartSettings[index]);
        chapter.element.querySelector(".night-inline").innerHTML = chapter.chart;
        chapter.element.querySelector(".night-evidence").innerHTML = evidence[index] || "Für diese Szene fehlen passende Messwerte.";
    });

    const desk = timeline.querySelector(".night-desk");
    const dispatch = document.getElementById("night-dispatch");
    const inlineCrowd = arrival.element.querySelector(".night-crowd");
    const timeLabel = document.getElementById("night-time");
    const dateLabel = document.getElementById("night-date");
    const progressBar = timeline.querySelector(".night-progress > div");
    let activeChapter;
    let stickyCrowd;
    let shownMinute;
    let framePending = false;
    desk.hidden = false;

    function updateTimeline() {
        framePending = false;
        const readingLine = window.innerHeight * 0.42;
        const bounds = chapters.map(({ element }) => element.getBoundingClientRect());
        const index = Math.max(0, bounds.findLastIndex(({ top }) => top <= readingLine));
        const chapter = chapters[index];
        const scrollRemaining = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
        const nextTop = bounds[index + 1]?.top ?? Math.min(bounds[index].bottom, readingLine + scrollRemaining);
        const fraction = Math.min(1, Math.max(0, (readingLine - bounds[index].top) / Math.max(1, nextTop - bounds[index].top)));
        const time = chapter.start + fraction * (chapter.end - chapter.start);
        const currentMinute = Math.floor(time / minute) * minute;

        if (activeChapter !== chapter) {
            activeChapter?.element.classList.remove("is-current");
            chapter.element.classList.add("is-current");
            dispatch.innerHTML = `<p class="night-dispatch-label">${chapter.element.querySelector(".linea-chapter").textContent}</p>${chapter.chart}`;
            stickyCrowd = dispatch.querySelector(".night-crowd");
            activeChapter = chapter;
        }
        if (shownMinute !== currentMinute) {
            timeLabel.textContent = clock(currentMinute);
            timeLabel.dateTime = new Date(currentMinute).toISOString().slice(0, 16);
            dateLabel.textContent = dateFormat.format(currentMinute);
            progressBar.style.transform = `scaleX(${(currentMinute - nightStart) / (nightEnd - nightStart)})`;
            const count = firstCounts.findLast((entry) => entry.time <= currentMinute);
            updateCrowd(inlineCrowd, count);
            updateCrowd(stickyCrowd, count);
            shownMinute = currentMinute;
        }
    }

    function requestUpdate() {
        if (framePending) return;
        framePending = true;
        window.requestAnimationFrame(updateTimeline);
    }

    updateTimeline();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    window.addEventListener("pageshow", requestUpdate);
})();
