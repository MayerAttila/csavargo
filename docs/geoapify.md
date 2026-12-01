# MapLibre és Geoapify

A Csavargó a Geoapify vektortérképét MapLibre GL JS-sel jeleníti meg. A cím- és helykeresés, a kategóriák és a részletek a hitelesített Fastify API-n át érhetők el. A térképen és a keresésnél látható forrásmegjelölés szükséges.

## Beállítás

- A frontend `csavargo-web/.env.local` fájljában add meg a `NEXT_PUBLIC_GEOAPIFY_MAP_KEY` értéket. Használj külön, fejlesztői és éles domainekre korlátozott böngészős kulcsot. A beállítás a web buildbe kerül.
- A backend `csavargo-api/.env` fájljában add meg a `GEOAPIFY_SEARCH_KEY` szerveroldali értéket. Indítsd újra a backendet. A keresést a `GEOAPIFY_SEARCH_ENABLED=false`, a térképbetöltést a web szerveren a `MAP_RENDER_ENABLED=false` kapcsoló szünetelteti.
- A `GEOAPIFY_DAILY_CREDITS` alapértéke 1500, ennek 80%-át foglalhatja le az alkalmazás keresése. A napi számláló UTC éjfélkor vált. A böngészős térképcsempék külön a Geoapify közös fiókkeretét fogyasztják, ezért hagyj nekik tartalékot.

## Átállás

A mentett útitervek helyazonosítói és koordinátái migráció nélkül betölthetők. Az új találatok Geoapify-azonosítóval menthetők. A régi Mapbox-adatok szolgáltatói tárolási feltételei továbbra is vonatkoznak rájuk. A Geoapify alaptérkép kontrasztos, világos és sötét stílust ad. A nyitvatartás és a kapcsolati adatok a forrástól függnek.

Élesítés előtt próbáld ki Budapest és Pécs körül a címeket, éttermeket, szállásokat és látnivalókat. Ellenőrizd a korábbi útitervek megnyitását, a számlálókat a Geoapify irányítópulton és a mentést mobilon.

[Geoapify térképcsempék](https://apidocs.geoapify.com/docs/maps/) · [Díjszabás](https://www.geoapify.com/pricing/) · [Geokódolási találatok tárolása](https://www.geoapify.com/geocoding-api/#faq)
