# Datamodel Yamie Pastabar

Dit diagram beschrijft de gegevens die de website op dit moment gebruikt. Het is een logisch datamodel: sommige onderdelen zijn geneste JSON-objecten of arrays, geen aparte databasetabellen.

```mermaid
erDiagram
    RESTAURANT ||--o{ MENU_CATEGORIE : bevat
    MENU_CATEGORIE ||--o{ GERECHT : groepeert
    GEBRUIKER ||--o{ SESSIE : heeft
    GEBRUIKER ||..o{ BESTELLING : "matcht via e-mailadres"

    RESTAURANT {
        string naam
        string straatnaam
        string postcode
        string stad
        number beoordeling
        string bezorgtijd
        string ophaaltijd
        string valuta
    }

    MENU_CATEGORIE {
        string naam
    }

    GERECHT {
        string naam
        number prijs
        string prijsWeergave
        string beschrijving
        string afbeeldingUrl
    }

    GEBRUIKER {
        string id PK
        string email UK
        enum rol
        string wachtwoordHash
        boolean moetWachtwoordWijzigen
    }

    SESSIE {
        string sessieId PK
        string gebruikerId
        string email
        enum rol
        datetime verloopt
    }

    BESTELLING {
        string id PK
        string klantEmail
        string adres
        json gerechten
        enum status
        datetime aangemaaktOp
    }
```

## Relaties en beperkingen

- Een restaurant heeft menu-categorieën; elke categorie groepeert gerechten. In de huidige implementatie zijn categorieën en gerechten geneste arrays in `public/yamie.json`. Ze hebben nog geen eigen ID.
- Klanten, eigenaren, keukenmedewerkers en bezorgers zijn allemaal gebruikers. Hun rol bepaalt welke functies ze mogen gebruiken.
- Een sessie bevat een momentopname van de ingelogde gebruiker en verloopt na zeven dagen. De sessies worden nu tijdelijk in het standaardgeheugen van Express opgeslagen.
- Een bestelling bewaart het e-mailadres van de klant en een `gerechten`-array. De relatie met de gebruiker wordt alleen op e-mailadres gelegd en niet door een foreign key afgedwongen. Bestelregels zijn momenteel ook niet gekoppeld aan gerechten uit het menu.
- Bestellingen en gebruikers staan nu in arrays in `server.js`. Daardoor verdwijnen ze bij het herstarten van de server. Het menu wordt wel blijvend opgeslagen in `public/yamie.json`.

## Opslag in de huidige website

| Gegevens | Opslag | Blijft bewaard na serverherstart? |
|---|---|---|
| Restaurant, categorieën en gerechten | `public/yamie.json` | Ja |
| Gebruikers | `users`-array in `server.js` | Nee |
| Inlogsessies | Express MemoryStore | Nee |
| Bestellingen | `orders`-array in `server.js` | Nee |
