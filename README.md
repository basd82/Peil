# Peil desktop

Open de hele projectmap in IntelliJ IDEA. Kies **Peil Desktop** en klik op Run. De shellconfiguraties gebruiken de Shell Script-plugin. In de IntelliJ-terminal werkt ook `./peil.sh desktop`. Op deze Mac bevat de uitgesloten map .tools de lokale Node-, npm- en Rust-installatie. De broncode-zip bevat die tools niet.

## Werken aan Peil

- `./peil.sh test` voert de parsercontroles uit.
- `./peil.sh build` controleert TypeScript en bundelt Vue.
- `./peil.sh package` bouwt de macOS-app. De eerste releasebuild kan enkele minuten duren.
- Zonder lokale tools gebruik je Node 24, npm, Rust stable en de Tauri-platformvereisten. Voer eerst `npm ci` uit, daarna `npm run desktop`. Gebruik voor andere desktops `npx tauri build`.

De interface staat in src/App.vue. De Rust-code in src-tauri/src/lib.rs haalt statussen rechtstreeks op via HTTPS. status.mjs verwerkt beide Icinga-formaten. Kies Verbinding en meld je aan bij Icinga DB Web. Standaard bewaart Peil wachtwoorden alleen tijdens de sessie. Kies in Instellingen voor de sleutelhanger als je automatisch wilt verbinden. Serveradres en gebruikersnaam worden lokaal opgeslagen. Afmelden en verwijderen wissen het bijbehorende wachtwoord uit de sleutelhanger. Bij sluiten blijft Peil draaien. Klik op de stip in de menubalk om het venster terug te halen. Rechtsklik voor Stop Peil. Grijs met een vraagteken betekent dat gegevens ontbreken, groen geen problemen, rood Critical of Down, geel Warning en paars Unknown. Na een fout kun je handmatig verversen.

## Acties en geluid in Peil 0.4

Klik, rechtsklik of tik op een probleem voor de acties. Hercontrole, acknowledge en vaste downtime gebruiken de rechten van de aangemelde gebruiker in Icinga DB Web. Geef tijden op in de tijdzone van dat account. Controleer bij een onduidelijk antwoord de status in Icinga voor je het nogmaals probeert.

Geluid dempen geldt per serveradres, host en service op dit apparaat. Gebruik een duur, een eindtijd of permanent. Onder Instellingen kun je elke demping verwijderen. Afloop geeft geen herhaalde melding voor een ongewijzigd probleem. Nieuwe verbindingen beginnen met een leeg serverveld.

## Apple-builds

Gebruik op de ontwikkel-Mac `./peil.sh package` voor de ondertekende app. Als .tools/mac-signing-id bestaat gebruikt het script de opgegeven lokale identiteit. Controleer met `codesign -dv --verbose=4 Peil.app` het team en de identifier voordat je een update installeert. Een losse ontwikkelserver is geen vervanging voor de ondertekende app.

Voor iOS op een nieuwe Mac installeer je Xcode, de vereiste Rust-targets en de Tauri iOS-tools. Voer na npm ci eerst `npx tauri ios init` uit. Het gegenereerde Xcode-project in src-tauri/gen/apple is lokaal. Op de geconfigureerde Mac werkt `./peil.sh ios-build` voor een simulatorbuild. Gebruik `./peil.sh ios-xcode` om te ontwikkelen. Een simulatorbuild is niet geschikt voor TestFlight. iOS controleert in de voorgrond en heeft nog geen pushmeldingen.

## Peil op macOS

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

## Apple-archieven

Het vierkante bronicoon staat in public/icon.png. Na het genereren van het Apple-project moeten de iOS-iconen in de AppIcon-catalogus staan. Controleer bij updates de encryptieverklaring in src-tauri/Info.plist als afhankelijkheden of netwerkfuncties wijzigen.

Voor de Mac App Store op Apple Silicon maakt `scripts/archive-mac.sh 3` lokaal een ondertekend sandboxarchief met buildnummer 3 en bijpassende crashsymbolen. Gebruik per upload een nieuw nummer. Het script controleert de UUID en uploadt niets. Verhoog voor iOS ook bundleVersion in src-tauri/tauri.ios.conf.json.

## Vrijwillige bijdrage

Stel bij het bouwen een openbare PayPal.Me- of donatielink zonder vast bedrag in via VITE_PAYPAL_URL in .env.local. De link wordt in de app opgenomen en mag geen geheime gegevens bevatten. Zonder geldige HTTPS-link blijft de knop onder Instellingen verborgen. De app opent de externe betaalpagina en verstuurt geen server- of gebruikersgegevens. De bijdrage verandert geen functies of toegang.

Controleer voor App Store-distributie of de ontvanger en de betaalwijze voldoen aan de actuele voorwaarden van Apple voor vrijwillige giften (App Review Guidelines 3.2.1 vii).
