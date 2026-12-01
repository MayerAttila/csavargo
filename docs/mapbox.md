# Mapbox üzemeltetése

Korábbi integráció. Az aktuális beállítások a [Geoapify útmutatóban](geoapify.md) találhatók.

Éles Search Box bekapcsolás előtt dokumentáld a Mapbox tárolási jogosultságot, a már mentett helyekre és az új mentésekre is. Addig a backend `MAPBOX_SEARCH_ENABLED=false` beállítással induljon. Az éles backend csak `MAPBOX_STORAGE_CONFIRMED=true` mellett enged keresést. A migráció a keretszámlálókhoz ad táblákat, a mentett útiterveket megőrzi.

## Konfiguráció és bekapcsolás

1. Futtasd az API-migrációkat. Tesztkörnyezetben ellenőrizd a mockolt keresést, az API-sémát és a keretkezelést.
2. A Mapbox Console-ban nézd meg a Csavargóra jutó havi kereteket. A fejlesztői és éles tokenek forgalma ugyanahhoz a Mapbox-fiókhoz tartozhat, ezért a többi forgalomnak különíts el helyet. Hónap közbeni bekapcsoláskor a már felhasznált keretet is vond le. A számlálók UTC hónapváltáskor kezdenek új időszakot. A hónap közben csökkentett konfigurációt állítsd vissza a következő teljes időszakra.
3. A web build `NEXT_PUBLIC_MAPBOX_TOKEN` értéke külön, engedélyezett webcímekre korlátozott publikus token legyen. A backend `MAPBOX_SEARCH_TOKEN` értéke külön szerveroldali token. A böngésző keresőkérései csak az alkalmazás API-ját hívják.
4. A `trial` profilban a `MAPBOX_MONTHLY_REQUESTS` az összes Search Box-hívás kerete. A `standard` profilban ez a kérésalapú keret, a `MAPBOX_MONTHLY_SESSIONS` pedig a munkameneteké. Mindegyikre 80% alkalmazáskeret jut. A megerősített Mapbox-feltételek és kvóták szerint állítsd be a profilt. Az alkalmazás kerete a rajta átmenő keresési hívásokat korlátozza.
5. Csak staging ellenőrzés után állítsd be élesben a `MAPBOX_SEARCH_ENABLED=true` értéket. Keresés szüneteltetéséhez a backend `MAPBOX_SEARCH_ENABLED=false`, térkép szüneteltetéséhez a web szerver `MAPBOX_RENDER_ENABLED=false` értékkel induljon újra. Már megnyitott térképek következő teljes oldalbetöltéskor veszik át az új beállítást.

## Mérési forgatókönyv

Futtasd azonos viewporttal, mentett adatokkal és elkülönített tesztfiókkal a változtatás előtt és után.

| Felület | Művelet | Várt eredmény |
|---|---|---|
| Saját útiterv | Kategóriaválasztás, öt térképmozgatás, napváltás, terület frissítése | Egy keresés kategóriaváltáskor. Mozgás és napváltás közben nulla. Kézi frissítéskor egy logikai keresés. |
| Saját és megosztott útiterv | Panel megjelenítése, lista és térkép váltása | Első láthatóságig nulla térképpéldány. Utána egy példány. Váltáskor újrahasználat. |
| Térkép és útiterv | Öt hely kiválasztása, részletek megnyitása, ismételt megnyitás | Kiválasztáskor nulla háttérkeresés. Kézi megnyitásra egy munkamenet, ismétléskor nulla. |
| Keresési hiba | Szimulált `429`, területmozgatás, várakozás, kézi újrapróba | A mentett programok olvashatók. Nincs automatikus újrakérés. |

A böngésző Network paneljén számold a `/api/maps/*` kéréseket. A Mapbox Console-ban nézd meg külön a térképbetöltéseket, a keresési munkameneteket és a kérésalapú forgalmat. Az API a kimenő hívások műveletét, státuszát és válaszidejét naplózza. Az első héten naponta vesd össze a számlálókat a Console adataival.

Az alkalmazáskeret 70% és 90% elérésekor az API `map_budget_threshold` eseményt naplóz. Kiadás előtt irányítsd ezeket a telepítés meglévő riasztási csatornájára. Keresési keretnyomásnál először a Search Boxot szüneteltesd. A Console adatai alapján külön dönthető el, szükséges-e az új térképbetöltések szüneteltetése.
