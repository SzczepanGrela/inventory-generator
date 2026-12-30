# Inventory Generator

[English](#english) · [Polski](#polski) · [Live demo](https://inventory-generator.grela.dev/) · [Source](../README.md)

![Six rows of camera, lighting and audio equipment in the inventory editor](studio-kit.png)

## English

### A packing list that survives a page refresh

A camera crew needs an editable packing list and a copy to hand to the person
loading the van. In the [sample project](../Tests/Examples/studio-kit.json),
the monitor goes in case A1. Its name contains a quotation mark and the note
`HDMI; spare battery` contains the CSV separator. Both have to survive the
trip from the editor to the report.

I rebuilt my Windows Forms inventory tool as a browser editor with an ASP.NET
Core API. My work covered editable columns, local recovery, three report
generators and the release checks. The main design decision was where the
working copy should live.

### Try it with six rows

1. **Save your current project first.** A successful import replaces the table.
   You can also use a fresh private window.
2. Open [studio-kit.json](../Tests/Examples/studio-kit.json) on GitHub, choose
   **Download raw file**, then select **Load** in the [demo](https://inventory-generator.grela.dev/).
3. Refresh the page. The six rows should still be there. Choose **Export Report**
   → **Excel (.csv)** → **Download File**. Open the file as UTF-8 with a semicolon
   delimiter. The monitor row should have five cells, including one complete note.
4. Choose **Word (.docx)** for the handover sheet or **Webpage (.html)** to read
   it in a browser. Use **Save** for an editable JSON copy.

### Why the browser owns the project

There is no sign-in step. The [editor](../wwwroot/js/app.js) writes the schema
and rows together in one versioned `localStorage` entry. With separate writes,
a full storage quota could leave new columns paired with old rows. On import,
the editor validates the file and commits it to storage before replacing the
working view. If the saved data cannot be read, the recovery dialog lets the
user download the original data.

This choice rules out automatic cross-device sync and simultaneous editing.
Clearing site data can erase the only copy. JSON import, save and report preview
run locally. **Downloading a report sends the table and column definitions to
the API.** It builds the file in memory and keeps no project or report copy.
The [privacy notice](https://inventory-generator.grela.dev/privacy#english)
covers diagnostics and external services.

### Why only three reports at once

The [DOCX writer](../Generators/DocxGenerator.cs) writes one row at a time,
but the completed document still occupies memory before download. To bound
that cost, the [API](../Program.cs) checks the request size and table shape,
charges DOCX twice the shared budget of CSV or HTML, then tries to acquire
one of [three slots per process](../Services/ExportRateLimiter.cs). When all
three are busy, the caller gets HTTP 429 with a one-second retry delay.
The editor keeps the table available.

In a [rolling release exercise](operational-acceptance.md), the test sent
1,000-row, 50-column tables to instances limited to one CPU and 512 MiB each.
All eight reports passed structural checks. This measured a short deployment
overlap. A larger permanent pool would need another review because each
process maintains its own counters.

## Polski

### Jak przenieść spis z przeglądarki do drukowanego raportu

Ekipa filmowa pakuje sprzęt. Jedna osoba aktualizuje listę, druga potrzebuje
wydruku do załadunku samochodu. W [przykładowym spisie](../Tests/Examples/studio-kit.json)
monitor trafia do skrzyni A1. W nazwie ma cudzysłów, a w uwagach tekst
`HDMI; spare battery`. Średnik rozdziela pola w CSV, więc ten wpis łatwo
przez pomyłkę rozbić na dwie kolumny.

Przeniosłem narzędzie z Windows Forms do przeglądarki. Przygotowałem edytor
kolumn, odzyskiwanie danych, API w ASP.NET Core, trzy generatory raportów
i testy wdrożenia. Najważniejszą decyzją było miejsce zapisu roboczej wersji spisu.

### Wypróbuj na sześciu pozycjach

1. **Najpierw zapisz własny projekt.** Udany import zastępuje bieżącą tabelę.
   Możesz też otworzyć demo w nowym oknie prywatnym.
2. Na stronie [studio-kit.json](../Tests/Examples/studio-kit.json) wybierz
   **Download raw file**. Otwórz [demo](https://inventory-generator.grela.dev/),
   wybierz **PL** i użyj przycisku **Wgraj**.
3. Odśwież stronę. Na liście powinno zostać sześć pozycji. Wybierz **Eksportuj raport** → **Excel (.csv)** → **Pobierz plik**. Otwórz CSV jako UTF-8
   z separatorem średnikowym. Wiersz monitora powinien mieć pięć pól, a cała
   uwaga powinna się znaleźć w jednej komórce.
4. Do wydruku wybierz **Word (.docx)**, a do przeglądania **Webpage (.html)**.
   Przycisk **Zapisz** pobiera projekt JSON do dalszej edycji.

### Dlaczego projekt zostaje w przeglądarce

Spis można prowadzić bez konta. [Edytor](../wwwroot/js/app.js) zapisuje definicje
kolumn, wiersze i numer wersji w jednym wpisie `localStorage`. Przy dwóch
osobnych zapisach mogłoby zabraknąć miejsca tuż po zmianie kolumn. Po odświeżeniu
do nowego układu trafiłyby wtedy stare wiersze. Przy imporcie edytor sprawdza
plik i dopiero po udanym zapisie podmienia widok. Gdy nie da się odczytać
zapisanego projektu, można pobrać oryginalne dane przez okno odzyskiwania.

W takim modelu brakuje wspólnej edycji i automatycznej synchronizacji urządzeń.
Wyczyszczenie danych witryny może usunąć jedyny egzemplarz spisu. Import i zapis
JSON oraz podgląd raportu działają lokalnie. **Pobranie raportu wysyła tabelę
i definicje kolumn do API.** Serwer tworzy dokument w pamięci i odsyła go bez
zachowywania kopii projektu czy pliku. [Informacja o prywatności](https://inventory-generator.grela.dev/privacy)
opisuje logi i udział zewnętrznych usług.

### Dlaczego tylko trzy raporty naraz

[Generator DOCX](../Generators/DocxGenerator.cs) zapisuje dokument wiersz po
wierszu, ale przed wysłaniem musi pomieścić w pamięci cały plik. Dlatego
[API](../Program.cs) ogranicza rozmiar żądania i tabeli, nalicza podwójny koszt
za DOCX względem CSV lub HTML i dopuszcza do [trzech równoczesnych eksportów
na proces](../Services/ExportRateLimiter.cs). Przy pełnym obciążeniu zwraca
HTTP 429 z informacją, by spróbować za sekundę. Spis pozostaje w edytorze.

Podczas [próby wymiany kontenerów](operational-acceptance.md) każda instancja
miała do dyspozycji jeden procesor i 512 MiB pamięci. Dla tabel zawierających
1 000 wierszy i 50 kolumn wszystkie osiem raportów przeszło kontrolę struktury.
Próba obejmowała krótki czas równoległej pracy dwóch instancji. Przed trwałym
zwiększeniem liczby instancji trzeba ponownie sprawdzić limity, bo każdy
proces prowadzi własne liczniki.
