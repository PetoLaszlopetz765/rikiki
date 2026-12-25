# Rikiki – digitális pontozó

## Projektkalauz

- **Cél:** az Excelben lévő rikiki-pontozó könnyen használható, többnyelvű,
  mobilon és számítógépen is működő webes változata.
- **Jelenlegi állapot:** az egy készüléken vezethető webes változat a
  felhasználó tájékoztatása szerint Vercelen fut.
- **GitHub:** [PetoLaszlopetz765/rikiki](https://github.com/PetoLaszlopetz765/rikiki)
- **Keret:** a felhasználó nem szeretne adatbázis-kezelést; a Supabase
  ingyenes projektjeinek szünetelése miatt nem tekinti azt megbízható
  megoldásnak.
- **Kiindulás:** `Ri-ki-ki.xlsm`. Ez a helyi eredeti fájl, ne írjuk
  felül. A Git-repóba nem kerül be, mert személyes metaadatokat tartalmazhat.
- **Munkamód:** projektfeladat kezdetén először ezt a README-t olvassuk el,
  majd csak az érintett fájlokat vizsgáljuk. Lényeges döntés, változtatás
  vagy új indítási parancs esetén frissítsük ezt a dokumentumot.
- A ténylegesen elkészült megoldást és a még nyitott kérdéseket mindig
  különítsük el a javaslatoktól.

## Mit tud a meglévő Excel?

Az elemzés a munkafüzet és VBA-forrásának statikus átvizsgálásán alapul;
a makrókat nem futtattuk. A `Munka1` munkalap kezdetben üres, a működés
az induló makróban és a `Rikiki`, illetve `CorrectBox` űrlapokban van.
A játék valódi kártyákkal zajlik; a program a vállalásokat, az ütéseket
és a pontokat kezeli, nem oszt lapokat.

1. A játékosok neve felvihető és indulás előtt javítható.
2. Osztásonként minden játékoshoz vállalást és tényleges ütésmennyiséget
   kell megadni. A kezdő játékost jelölés mutatja, amely körönként tovább
   lép a felviteli sorrendben.
3. A vállalás 0 és az osztott lapok száma közötti érték. Az ütések
   összegének egyeznie kell az osztott lapok számával. A VBA az egyedi
   ütésértékek alsó és felső határát nem ellenőrzi külön.
4. Pontozás:
   - pontos vállalás: **10 + 2 × ütések száma** pont, így a pontos
     nullás vállalás 10 pont;
   - eltérés esetén: **−2 × az eltérés abszolút értéke** pont.
5. A sorozat 1 laptól 13-ig növekszik, majd 1-ig csökken. A 13 lapos
   osztások száma az első ilyen osztáshoz érve választható ki: alapból
   1, legfeljebb 4. Egyetlen 13-as osztással ez 25 osztás.
6. A kiszámolt aktuális osztás javítható, mielőtt a következőre lépnénk.
   A végén a program pontszám szerint csökkenő sorrendet mutat, és
   időbélyeges `.xlsx` eredményfájlt készít az osztások adataival.

Az Excel nem írja elő a vállalások összegére vonatkozó tiltást, és a
játékosok számát sem korlátozza kifejezetten. A teljes kártyajátékszabály,
a pakli mérete és a holtverseny kezelése nem állapítható meg biztosan
ebből a forrásból. Az Excel a befejezés előtti kilépéskor adatvesztésre
figyelmeztet; automatikus folytatási lehetőség nem látható.

## Webalkalmazás

React + TypeScript + Vite alapú, reszponzív, egy készüléken vezethető
pontozó. Nem kell hozzá felhasználói fiók, adatbázis vagy saját szerver.
A GitHub-repó a Vercelre telepített alkalmazás forrása.

- Játékosok hozzáadása és névjavítás indulás előtt. Az azonos neveket
  a felület nem engedi.
- Szabályválasztás induláskor: alapjáték (13 lapos maximum) vagy
  egyéni maximális lapszám (1–52); a legnagyobb osztás 1–4 alkalommal
  játszható. Az osztások automatikusan 1-től a maximumig, majd vissza
  haladnak. Mindkét változat az alapjáték itt ismertetett pontozását követi.
- Aktuális osztás, kezdő játékos, vállalások, ütések, részpontok és
  folyamatos rangsor. Holtversenynél azonos helyezés jár; utána az
  érintett helyek száma kimarad (például 1., 1., 3.).
- Osztásonként először a vállalásokat kell rögzíteni, majd az ütések
  megadásával számolhatók ki a pontok. A vállalások szükség esetén
  javíthatók; a Tab mindkét lépésben játékosonként halad. A köztes
  állapot és a még be nem fejezett bevitel is mentődik.
- Az osztás paneljén elérhető az új parti indítása. Megerősítés után
  a jelenlegi mentés törlődik, az új parti űrlapjára pedig átkerülnek
  a játékosok és a szabálybeállítások, amelyek indítás előtt módosíthatók.
  Ez a még el nem indított űrlap frissítéskor nem marad meg.
- A parti végén kupa és rövid ünneplő animáció emeli ki a győztest;
  első helyen kialakult holtversenyben minden győztest megjelenít.
  A csökkentett mozgás rendszerbeállítás kikapcsolja az animációt.
- A fejlécben választható világos vagy sötét megjelenés; az alapértelmezett
  automatikus mód az eszköz aktuális beállítását követi. A választás a
  böngészőben tárolódik, és az új parti indítása nem törli.
- A felület és a szabályleírás magyar, angol, kínai, hindi, spanyol,
  francia, arab, bengáli, portugál, orosz, indonéz és német nyelven
  olvasható. A nyelv automatikusan a böngésző beállítását követi
  (egyébként angol), de kézzel is választható; az arab jobbról balra
  jelenik meg. A nyelvi beállítás külön tárolódik, a partit nem törli.
- A lábléc a külön fejlesztett mobilalkalmazás tizenkét nyelvű
  adatvédelmi tájékoztatójára mutat (`public/privacy-policy.html`).
  A tájékoztató a mobilalkalmazásra vonatkozik, amelynek többeszközös
  és Firebase-funkciói ebben a webalkalmazásban nincsenek jelen.
  A szöveget a mobilalkalmazás adatkezelésének változásakor frissíteni
  és közzététel előtt jogilag ellenőriztetni kell.
- A vállalás és az ütés egész szám, 0 és az osztott lapok száma között;
  az ütések összegének egyeznie kell az osztott lapok számával. Ez
  szigorúbb egyedi ellenőrzés, mint az Excelben.
- Az utoljára kiszámolt osztás a továbblépés előtt javítható. Korábbi
  osztások megtekinthetők, és az eredmény CSV-fájlba exportálható.
  `.xlsx` export még nincs.
- A parti és az aktuális bevitel a böngésző helyi tárhelyére mentődik.
  Ez ugyanabban a böngészőben segít a folytatásban, de böngészőadat-törlés,
  privát böngészés vagy eszközváltás esetén nem megbízható biztonsági
  mentés, és nem szinkronizál más játékosokkal. Sikertelen mentésről
  a felület figyelmeztet.

### Telepítés és offline használat

Az alkalmazás webalkalmazásként (PWA) telepíthető, nem külön APK vagy
App Store-alkalmazás. Az oldalon az **Alkalmazás telepítése** rész mutatja
a teendőket, és a támogató böngészőkben közvetlen telepítőgombot is kínál.
Androidon a támogatott böngésző menüjében keresd a
telepítés vagy a kezdőképernyőhöz adás lehetőségét. iPhone-on Safariban
a Megosztás menü **Főképernyőhöz adás** lehetősége használható; a menü
elnevezése és elérhetősége az eszköztől és böngészőtől függ. A telepítést
valódi iOS-készüléken még ellenőrizni kell.

Az első online megnyitás után várd meg az offline készenlétet jelző
üzenetet; ezután a betöltött alkalmazás kapcsolat nélkül is használható.
A böngésző később törölheti az offline gyorsítótárat vagy a helyi adatokat.
A Safari és a főképernyőről indított iOS-alkalmazás tárhelye elkülönülhet:
ne számíts arra, hogy a már megkezdett parti automatikusan átkerül közéjük.

Új verzió esetén a felület felajánlja a frissítést. Az újratöltés miatt
az el nem mentett, partiindítás előtti beállítások elvesznek; a sikeresen
elmentett parti megmarad. Mentési hiba esetén a frissítés gomb le van
tiltva, amíg a mentés nem rendeződik. A PWA és az offline mód HTTPS-en
vagy localhoston működik; a Vite fejlesztői módja helyett a production
builddel ellenőrizendő.

### Indítás és ellenőrzés

Node.js és npm szükséges; a tesztparancshoz Node.js 22.18 vagy újabb kell.

```powershell
npm install
npm run dev
npm run lint
npm run build
npm test
```

A Vite kiírja a helyi címet. A build kimenete `dist`; Vercelen a Vite
keretrendszer, az `npm run build` parancs és a `dist` kimenet használható.

Fő fájlok: `src/game.ts` – szabályok, rangsor és mentés ellenőrzése;
`src/App.tsx` – felület, PWA és helyi mentés; `src/i18n.ts` – fordítások;
`src/style.css` – megjelenés; `vite.config.js` – PWA-beállítás;
`src/game.test.mjs` és `src/i18n.test.mjs` – tesztek.

### A megismert szabályváltozatok

A források megegyeznek abban, hogy a cél az előre vállalt ütések
teljesítése, viszont több részletben eltérnek. Az
[egyik szabályleírás](https://www.kartya-jatek.hu/rikiki/) adu nélküli
alapváltozatot, négy játékosnál kétszer 13 osztást és az Exceltől eltérő
pontozást is ismertet. A
[másik leírás](https://jatek-szabalyok.hu/rikiki-kartyajatek/) adus
változatot és az Excel pontozásával egyező képletet mutat.
Az alkalmazás az eredeti Excel pontozását követi, de a sorozat maximuma
egyénileg beállítható. Nem próbálja eldönteni a pakli, az adu vagy a
lejátszás háziszabályait. Ha a kiosztáshoz 52-nél több lap szükséges,
figyelmeztet, de nem tiltja a játékot. A régi mentések automatikusan
13 lapos maximumot kapnak.

### Több eszköz adatbázis nélkül

- **Legegyszerűbb:** egy készüléken vezeti valaki az eredményt; nincs
  közös online állapot vagy csatlakozás.
- **Lehetséges későbbi bővítés:** böngészők közötti WebRTC-kapcsolat,
  ahol egy játékos készüléke tartja nyilván a partit. Tartós adatbázis
  nem szükséges, de a kapcsolatok létrehozásához jelzésközvetítés
  (signaling), egyes hálózatokon pedig adatforgalmi közvetítő (TURN)
  kellhet. Külső szolgáltatás elérhetőségére és esetleges korlátaira
  így továbbra is támaszkodhatunk. A házigazda távozásakor vagy
  kapcsolathibánál a parti megszakadhat; a megbízható visszaállítást
  külön meg kell tervezni.
- Statikus GitHub/Vercel-tárhely önmagában nem közvetít élő játékállapotot.
  Bejelentkezés egyik megközelítéshez sem feltétlenül szükséges, de
  csatlakozási és hozzáférés-védelmi megoldást ki kell dolgozni.

## Nyitott bővítések

- Korábbi osztások módosítása és `.xlsx` export.
- Esetleges további háziszabályok, játékosszám és pakliméret szerinti
  osztássorozat.

## Mobilalkalmazás

A Rikiki Android-alkalmazásként is elkészült (Capacitor alapon, online és Wi-Fi csatlakozással), és a PetzDroid fejlesztői fiókban zárt tesztben fut a Play Store-megjelenés előtt. A webes változat továbbra is ebből a repóból épül.
