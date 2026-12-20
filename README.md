# Yamie Pastabar – Praktijkopdracht



## Over het project



Voor deze praktijkopdracht heb ik gewerkt aan een website voor Yamie Pastabar. Het idee is om een online bestelsysteem te maken waar klanten het menu kunnen bekijken en medewerkers hun eigen omgeving hebben.



Ik heb hiervoor HTML, CSS, JavaScript en Node.js gebruikt.



## Functionaliteiten



### Menu

- Het menu wordt ingeladen vanuit een JSON-bestand.

- Gerechten worden getoond met hun naam, beschrijving, prijs en eventueel ook afbeelding.

- Het menu is verdeeld in categorieën.

- De eigenaar kan het menu aanpassen via een dashboard.



### Gebruikers en inloggen



Er zijn verschillende rollen:

- **Klant:** kan het menu bekijken een account aanmaken en inloggen.

- **Eigenaar:** kan het menu beheren en medewerkers toevoegen.

- **Keuken:** nog geen functionaliteit maar wel eigen pagina.

- **Bezorger:** nog geen functionaliteit maar wel eigen pagina.



Wachtwoorden worden beveiligd met bcrypt. Met sessies wordt bijgehouden wie er is ingelogd.



### Eigenaar dashboard



De eigenaar kan via het dashboard:

- Categorieën toevoegen, aanpassen en verwijderen.

- Gerechten toevoegen, aanpassen en verwijderen.

- Gerechten naar andere categorieën verplaatsen.

- Accounts aanmaken voor keukenmedewerkers en bezorgers.



## Installatie en starten



Om het project te starten heb je Node.js nodig.



1. Download of clone de repository.

2. Open de projectmap in je terminal.

3. Installeer de benodigde packages via de terminal:



```bash

npm install express express-session bcrypt

```



4. Start de server via de terminal:



```bash

npm start

```



5. Ga naar `http://localhost:3000` in je browser.



Bij het opstarten wordt automatisch een eigenaar-account aangemaakt met de email owner@yamie.nl. Het tijdelijke wachtwoord verschijnt in de terminal.



## Opslag van gegevens



Het menu wordt opgeslagen in `public/yamie.json`. Hierdoor blijven aanpassingen aan het menu bewaard.



Gebruikers en bestellingen worden op dit moment nog tijdelijk opgeslagen in `server.js`. Ook de inlogsessies worden tijdelijk bijgehouden.



Later kan dit worden uitgebreid met een database, zodat alle gegevens permanent bewaard blijven.