# zoo-navigace

Neoficiální osobní pomůcka: stránka pro mobil, která ukáže polohu z GPS na orientačním plánu Zoo Praha.

- Plán je dílo Zoo Praha. Tento repozitář ho neobsahuje, stránka si ho načítá z webu zoo.
- Převod GPS na místo v plánu, síť cest a seznam cílů jsou odvozené z dat © přispěvatelů OpenStreetMap (licence ODbL).
- Uzavírky v souboru data/uzavirky.json jsou ruční opis oznámení z webu zoo k uvedenému dni, bez záruky aktuálnosti.
- Sváča pointy (místa k sezení), toalety, pitná voda a hřiště jsou také z OpenStreetMap. Jestli je místo kryté, říkají značky v datech; na místě to ověřené není.
- Stránka si po prvním otevření uloží své soubory a obrázek plánu v prohlížeči, aby fungovala bez signálu.
- Poloha z GPS se zpracovává jen v prohlížeči a nikam se neodesílá. Výjimka: tlačítko Mapy.cz předá aplikaci Mapy.cz souřadnice cíle a aktuální polohu jako start trasy. Tlačítko Google Maps předá jen souřadnice cíle.
