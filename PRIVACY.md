# Privacyverklaring voor Peil – Icinga Monitor

19 december 2026 · Bas van den Dikkenberg

Peil laat je de status van je eigen Icinga-omgeving bekijken. De maker beheert geen centrale Peil-server voor je account of monitoringgegevens. Peil bevat geen advertentienetwerken, tracking of eigen gebruiksanalyses.

## Wat blijft op je apparaat?

De app bewaart serveradressen, gebruikersnamen, weergavevoorkeuren en regels voor gedempte meldingen lokaal. Zo’n regel bevat het serveradres, de hostnaam en de servicenaam. Peil houdt het wachtwoord tijdens de sessie in het geheugen. Bewaar je het voor een volgende sessie, dan gebruikt Peil de systeemsleutelhanger. Het probleemoverzicht wordt tijdens het gebruik in het geheugen bijgehouden.

## Welke gegevens verlaten het apparaat?

- Voor een liveverbinding stuurt Peil je aanmeldgegevens via HTTPS naar de server die je zelf kiest. De server stuurt de gegevens van hosts en services terug. Gebruik alleen een adres dat je vertrouwt.
- Bij een monitoringactie ontvangt die server de opdracht en waar nodig de host, service, opmerking en onderhoudstijden. De beheerder van je Icinga-omgeving bepaalt de toegangsrechten, logging en bewaartermijnen. Neem voor inzage of verwijdering van deze gegevens contact op met die beheerder.
- In de demo gebruikt Peil fictieve gegevens. Demo-opdrachten gaan niet naar een server.
- Gebruik je Kopiëren, dan komt de geselecteerde tekst op het systeemklembord. Wie een externe link kiest, opent de browser. GitHub en, waar beschikbaar, PayPal verwerken bezoeken volgens hun eigen privacybeleid. De app ontvangt geen betaalgegevens.
- Apple beheert de App Store, TestFlight en eventuele diagnostische rapporten volgens de instellingen van je apparaat en account.

## Gegevens verwijderen

Ga naar Instellingen en kies Afmelden om een opgeslagen wachtwoord te verwijderen. Met Verwijderen wis je ook het profiel. Verwijder afzonderlijke dempingen via Gedempte services. Sluit de app volledig af om de sessie te beëindigen. Het verwijderen van een lokaal profiel wist geen gegevens op je Icinga-server.

## Vragen

Gebruik [GitHub Issues](https://github.com/basd82/Peil/issues) voor algemene vragen of een verzoek om contact. Issues zijn openbaar. Deel daar geen persoonsgegevens, wachtwoorden, interne adressen, logbestanden of schermafbeeldingen met vertrouwelijke gegevens.
