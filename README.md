# Peil desktop

Open de hele projectmap in IntelliJ IDEA. Kies **Peil Desktop** en klik op Run. De shellconfiguraties gebruiken de Shell Script-plugin. In de IntelliJ-terminal werkt ook `./peil.sh desktop`. Op deze Mac bevat de uitgesloten map .tools de lokale Node-, npm- en Rust-installatie. De broncode-zip bevat die tools niet.

## Werken aan Peil

- `./peil.sh test` voert de parsercontroles uit.
- `./peil.sh build` controleert TypeScript en bundelt Vue.
- `./peil.sh package` bouwt de macOS-app. De eerste releasebuild kan enkele minuten duren.
- Zonder lokale tools gebruik je Node 24, npm, Rust stable en de Tauri-platformvereisten. Voer eerst `npm ci` uit, daarna `npm run desktop`. Gebruik voor andere desktops `npx tauri build`.

De interface staat in src/App.vue. De Rust-code in src-tauri/src/main.rs haalt statussen rechtstreeks op via HTTPS. status.mjs verwerkt beide Icinga-formaten. Kies Verbinding en meld je aan bij Icinga DB Web. Standaard bewaart Peil wachtwoorden alleen tijdens de sessie. Kies in Instellingen voor de sleutelhanger als je automatisch wilt verbinden. Serveradres en gebruikersnaam worden lokaal opgeslagen. Afmelden en verwijderen wissen het bijbehorende wachtwoord uit de sleutelhanger. Bij sluiten blijft Peil draaien. Klik op de stip in de menubalk om het venster terug te halen. Rechtsklik voor Stop Peil. Grijs met een vraagteken betekent dat gegevens ontbreken, groen geen problemen, rood Critical of Down, geel Warning en paars Unknown. Na een fout kun je handmatig verversen. Check All vereist bevestiging in de browser.

## Peil 0.3 op macOS

Open Instellingen om meerdere servers te verbinden. Kies één Icinga DB Web-server voor Check All. Eén klik verstuurt direct de opdracht check-now voor actieve services in Warning, Critical of Unknown, inclusief verborgen, bevestigde en in onderhoud geplaatste services. Het getal op de knop is de laatste momentopname. Icinga bepaalt de selectie bij uitvoering. De menubalk toont het totale aantal problemen op alle actieve servers, ongeacht zoekopdrachten en filters. Bij een verbindingsfout telt Peil alleen de beschikbare gegevens en verschijnt een vraagteken. Na HTTP 401 of 403 wacht Peil op een handmatige poging.

Kies een interval van 15 seconden tot 5 minuten en een licht, donker of automatisch thema. Automatisch starten is optioneel. Schakel dit in vanuit de app op de plek waar je die wilt houden. Bij automatisch starten blijft het venster verborgen. Peil heeft op de Mac geen Dock-icoon.

## Eerdere webdemo

Onderstaande instructies gelden alleen voor de losse webdemo in public en server.mjs.

# Peil voor Icinga Web 2

Start vanuit deze map met Node.js 22 of hoger via `node server.mjs`. Open http://127.0.0.1:8791 en kies Verbinding. Gebruik een account met alleen leesrechten en Basic Auth. De app start na herladen altijd in demo. Het adres en de module blijven lokaal bewaard. De lokale Node-server verwerkt de aanmelding bij elke aanvraag en volgt geen redirects.

Gebruik alleen lokaal op een vertrouwd apparaat. Voor mobiel gebruik is een eigen beveiligde HTTPS-reverse-proxy nodig met toegangscontrole. Zet bij die opstelling ICINGA_URL op de exacte toegestane basis-URL zonder dashboard of afsluitende slash. Zonder deze beperking kan de lokale server aanvragen naar willekeurige HTTPS-hosts doorsturen. Plaats de app op een eigen oorsprong. Log geen Authorization-headers.

Het prototype vraagt beide lijsten op terwijl de app zichtbaar is. Controleer de aantallen tegen Icinga voordat je erop vertrouwt. Exportkolommen, eventuele paginering en detailroutes zijn nog niet op de doelserver gevalideerd. Er zijn geen achtergrondmeldingen of schrijfacties.

Check All opent voor Icinga DB Web het hercontroleformulier in de browser. Meld je zo nodig daar apart aan. De browsergebruiker voert de opdracht uit. Controleer de selectie voor bevestiging. Alle actieve probleemservices tellen mee, onafhankelijk van lokale filters, bevestigingen en onderhoud. De opdracht is niet live uitgevoerd.

## Geluid in de desktopapp

Onder Instellingen kun je Warning en Critical afzonderlijk testen en dempen. De eerste meting blijft stil. Nieuwe problemen en escalaties geven een geluid, behalve bij onderhoud of bevestigde problemen.
