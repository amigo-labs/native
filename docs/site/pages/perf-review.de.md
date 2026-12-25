Ein Paket bleibt nur, wenn es deutlich schneller ist als die beste Alternative. Jedes wird gegen sie gemessen und geprüft, und das Ergebnis ist öffentlich, auch wenn es schlecht ausfällt.

## Die Regel

Im Dezember 2026 wurden alle Pakete neu gemessen. War der native Build weniger als 1,5-mal so schnell wie die schnellste Alternative (Median über alle Szenarien), wurde das Paket archiviert. Die aktuellen Zahlen stehen auf der [Benchmark-Seite](../benchmarks/).

## Die Einstufungen

| Einstufung | Bedeutung |
|:---|:---|
| 🟢 Grün | Mindestens 2× so schnell wie die beste JavaScript-Alternative bei mittleren und großen Eingaben und auch bei der kleinsten realistischen nie langsamer. |
| 🟡 Gelb | Gemischte Ergebnisse oder nur etwas schneller. Eine Optimierung entscheidet, ob daraus Grün oder Rot wird. |
| 🔴 Rot | Meist langsamer als die Alternative. Das Paket wird eingestellt, wenn eine Neufassung das nicht ändert. |
| ⚫ Schwarz | Nativer Code kann hier nicht gewinnen, meist weil die JavaScript-Version schon schnell genug ist. |

Eine Einstufung gilt für den Tag der Prüfung, die Benchmarks können also neuer sein. Auf der [Benchmark-Seite](../benchmarks/) ist bei jedem Paket seine Prüfung verlinkt (englisch).

## Archivierte Pakete

Archivierte Pakete lassen sich weiter von npm installieren, bekommen aber keine Updates mehr. Das [Archiv](https://github.com/amigo-labs/native/tree/main/archived) nennt für jedes einen Ersatz, und die [Post-Mortems](https://github.com/amigo-labs/native/tree/main/docs/post-mortems) beschreiben, was gemessen wurde und woran es lag (beides englisch).

Der [Verlauf der Prüfungen](https://github.com/amigo-labs/native/blob/main/docs/perf-review.md) behandelt die ersten Pakete und ihre Optimierungen (englisch).
