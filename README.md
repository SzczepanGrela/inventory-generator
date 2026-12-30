# Inventory Generator

[Open the editor](https://inventory-generator.grela.dev/) · [Case study](docs/case-study.md#english) · [Polski](#polski)

Build a stock list in your browser and download it as a Word document, a CSV
spreadsheet or a standalone HTML table. You can define your own columns and
start without an account.

![The editor with six items of studio equipment, their quantities and case numbers](docs/studio-kit.png)

**Try the [sample packing list](Tests/Examples/studio-kit.json).** Save your
current project first or use a private window. Import replaces the table.
On GitHub, choose **Download raw file**, then **Load** in the editor.
**Save** downloads an editable JSON backup. **Export Report** opens a preview
before you download the report.

## How it works

The [JavaScript editor](wwwroot/js/app.js) keeps the table and column settings
together in browser storage. Columns support text, integers, decimals, date and
time, yes/no values and dropdowns. The interface supports English and Polish,
keyboard navigation, modal focus and recovery of unreadable saved data.

JSON import and backup run in the browser. Downloading a report sends the
table to ASP.NET Core 10. The API generates the file in memory without saving
a copy. The limiter uses IP addresses in memory. Application export logs
contain request IDs and diagnostics, excluding IP addresses and cell contents.
[Privacy and external services](https://inventory-generator.grela.dev/privacy#english)

| Request | Response |
| --- | --- |
| `GET /api/health` | Status and release revision |
| `GET /api/attributes/default/{lang}` | Starting columns for `en` or `pl` |
| `POST /api/export/{format}` | Send [columns and rows](Tests/Examples/studio-kit.json) as JSON to download `csv`, `html` or `docx` |

- [CSV](Generators/CsvGenerator.cs) uses a UTF-8 BOM, semicolons and quoted fields.
  Formula-like prefixes receive a leading apostrophe, with an exception for signed numbers.
- [HTML](Generators/HtmlGenerator.cs) encodes headings and values and includes the table styles.
- [DOCX](Generators/DocxGenerator.cs) uses Open XML SDK to write rows into a memory
  buffer, scaling column widths to fit the page.

## Limits and failure handling

The [server](Program.cs) caps request bodies at 2 MiB of JSON.
[Table validation](Services/PayloadValidator.cs) allows up to 50 columns,
5,000 rows and 50,000 cells. All limits apply together.
Column names allow 100 characters and cell strings 1,000. The API rejects
nested cell values and reserved keys. A size violation can return HTTP 413,
while an invalid table returns HTTP 400.

The [export limiter](Services/ExportRateLimiter.cs) keeps a bucket per client
IP with capacity 10 and a refill rate of 10 units per minute. CSV and HTML
cost one unit each. DOCX costs two and also consumes one token from a separate
bucket with capacity two and a refill rate of five per minute. Each process
admits three concurrent generators without a queue. The editor uses
`Retry-After` on HTTP 429 to show when a download can be retried.

[Case study and trade-offs](docs/case-study.md#english) · [Generator benchmarks](Tests/inventory-generator.UnitTests/Generators/BenchmarkTests.cs) · [Measured deployment results](docs/operational-acceptance.md)

## Run locally

From the repository root with the .NET 10 SDK installed, run

```sh
dotnet run --no-launch-profile --urls http://127.0.0.1:8080
```

Open [the local editor](http://127.0.0.1:8080). If you set `PORT`, the server
uses that port and listens on all interfaces.

## Tests and releases

The browser tests use the Release build. They need Node.js, npm and Chromium.
The release automation tests use Python 3.10 or later.

```sh
dotnet test inventory-generator.sln -c Release
npm ci --prefix tests/browser
npx --prefix tests/browser playwright install chromium
npm test --prefix tests/browser
python3 -m unittest discover -s tests -v
```

[Quality](.github/workflows/quality.yml) checks the app and the container
under a one-CPU, 512 MiB limit. [Deploy](.github/workflows/deploy.yml)
verifies the GHCR image attestation and revision before promotion through
Coolify. The [release client](infra/coolify_release.py) checks public health
and exports. It stops for investigation when deployment state is uncertain.

[Operator procedures](docs/operator-procedures.md) · [MIT license](LICENSE)

## Polski

[Otwórz generator](https://inventory-generator.grela.dev/) · [Jak powstał projekt](docs/case-study.md#polski) · [Prywatność](https://inventory-generator.grela.dev/privacy)

Ułóż własne kolumny, dodaj pozycje i pobierz spis jako dokument Word, plik
CSV lub stronę HTML. Do pracy wystarczy przeglądarka. Kolumny obsługują tekst,
liczby całkowite i dziesiętne, datę z godziną, wartości tak/nie oraz listy wyboru.

1. **Zapisz bieżący spis lub otwórz okno prywatne.** Import zastępuje tabelę.
2. Pobierz [przykładowy spis sprzętu](Tests/Examples/studio-kit.json) przez
   **Download raw file**. W generatorze wybierz **PL** → **Wgraj**.
3. **Zapisz** pobiera projekt JSON do dalszej edycji. **Eksportuj raport**
   pokazuje podgląd. Dopiero **Pobierz plik** wysyła tabelę i definicje kolumn
   do serwera.

Edytor przechowuje spis w pamięci lokalnej przeglądarki. Przed zmianą urządzenia
lub wyczyszczeniem danych witryny zachowaj kopię JSON. API tworzy raport
w pamięci i odsyła go bez zapisywania kopii. Adres IP służy do ograniczania
ruchu w pamięci procesu. Logi eksportu zawierają identyfikator żądania i dane
diagnostyczne, bez adresu IP i treści spisu.

Jedno żądanie może zawierać do 2 MiB danych, 50 kolumn, 5 000 wierszy i 50 000
komórek łącznie. Proces generuje do trzech raportów jednocześnie. Eksport DOCX
zużywa dwie jednostki wspólnego limitu, a CSV i HTML po jednej. Przy odpowiedzi
HTTP 429 edytor pokazuje, kiedy można ponowić pobieranie.

[Polecenia uruchomienia](#run-locally) · [Testy](#tests-and-releases) · [Procedury wdrożenia](docs/operator-procedures.md) · [Licencja MIT](LICENSE)
