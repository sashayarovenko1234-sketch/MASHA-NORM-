"""Generate offline English credits from the destination photo catalogue."""
import json
from html import escape
from pathlib import Path
from urllib.parse import unquote, urlsplit

public = Path(__file__).resolve().parents[1] / "public"
places = json.loads((public / "data/destinations.json").read_text(encoding='utf-8'))


def link(url, label):
    return f'<a href="{escape(url, quote=True)}">{escape(label)}</a>'


def license_link(name):
    for prefix, code in (("CC BY-SA ", "by-sa"), ("CC BY ", "by")):
        if name.startswith(prefix):
            version = "/".join(name.removeprefix(prefix).split())
            return link(f"https://creativecommons.org/licenses/{code}/{version}/", name)
    if name == "CC0":
        return link("https://creativecommons.org/publicdomain/zero/1.0/", name)
    return escape(name)


rows = []
for place in places:
    # Each source is an English Wikipedia or Wikivoyage article for this place.
    article = urlsplit(place["source"]).path.rsplit("/", 1)[-1]
    name = unquote(article).replace("_", " ")
    for number, photo in enumerate([place, *place.get("gallery", [])], start=1):
        rows.append(
            f'<tr><td>{escape(name)} · {number}</td>'
            f'<td>{link(photo["photoSource"], photo["credit"])}</td>'
            f'<td>{license_link(photo["license"])}</td></tr>'
        )

voyage = [
    ("360° city panorama · uploaded in 2007", "Ns Gh", "CC BY-SA 3.0",
     "Владивосток._Панорама_города_360_-_panoramio.jpg"),
    ("Golden Bridge at night", "Svetlov Artem", "CC0",
     "Vladivostok_Golden_bridge_night.jpg"),
    ("Golden Bridge from above", "Otto Graf", "CC BY-SA 4.0",
     "Wladiwostok_bei_Nacht_mit_Blick_auf_die_goldene_Br%C3%BCcke.jpg"),
    ("Autumn on the Golden Horn", "Vyacheslav Bukharov", "CC BY-SA 4.0",
     "Zolotoy_Bridge_%28October_2024%29-0_19.jpg"),
    ("City lights", "Slavagallery", "CC BY-SA 4.0",
     "Vladivostok_September_Night._2022._Slava_Ivanov_02.jpg"),
    ("Admirala Fokina Street", "Quick and my", "CC0",
     "Admirala_Fokina_Street_in_Vladivostok.jpg"),
    ("Waterfront skyline", "Vyacheslav Bukharov", "CC BY-SA 4.0",
     "Views_of_Vladivostok_%28October_2024%29-0_3.jpg"),
    ("Shamora Beach", "Sergeisemenoff", "CC BY-SA 3.0",
     "Azure_Cove_%28Shamora%29_%28Summer%29.JPG"),
    ("Sunset by the sea", "Sonia Selivonchik", "CC BY-SA 4.0",
     "%D0%92%D0%BB%D0%B0%D0%B4%D0%B8%D0%B2%D0%BE%D1%81%D1%82%D0%BE%D0%BA%2C_%D0%B7%D0%B0%D0%BA%D0%B0%D1%82.jpg"),
    ("Spring skyline", "Msa251290", "CC BY-SA 4.0",
     "%D0%92%D0%BB%D0%B0%D0%B4%D0%B8%D0%B2%D0%BE%D1%81%D1%82%D0%BE%D0%BA%2C_2021_%D0%B3%D0%BE%D0%B4.jpg"),
    ("Golden Bridge and ships", "Qirille", "CC BY-SA 4.0",
     "Vladivostok_bay.jpg"),
    ("Tokarevsky Lighthouse", "Ted.ns", "CC BY-SA 4.0",
     "%D0%9C%D0%B0%D1%8F%D0%BA_%D0%A2%D0%BE%D0%BA%D0%B0%D1%80%D0%B5%D0%B2%D1%81%D0%BA%D0%B0%D1%8F_%D0%BA%D0%BE%D1%88%D0%BA%D0%B0.jpg"),
    ("Tokarevsky Lighthouse in ice", "Алексей Кондратюк", "CC BY-SA 3.0",
     "%D0%A2%D0%BE%D0%BA%D0%B0%D1%80%D0%B5%D0%B2%D1%81%D0%BA%D0%B8%D0%B9_%D0%BC%D0%B0%D1%8F%D0%BA_%D0%90%D0%BB%D0%B5%D0%BA%D1%81%D0%B5%D0%B9_%D0%9A%D0%BE%D0%BD%D0%B4%D1%80%D0%B0%D1%82%D1%8E%D0%BA_10.jpg"),
]
for label, author, licence, filename in voyage:
    source = "https://commons.wikimedia.org/wiki/File:" + filename
    rows.append(
        f'<tr><td>Vladivostok · {escape(label)}</td>'
        f'<td>{link(source, author)}</td>'
        f'<td>{license_link(licence)}</td></tr>'
    )

data = public.parent / "src/data"
stops = {place["id"]: place["name"] for place in json.loads((data / "vladivostok-places.json").read_text(encoding='utf-8'))}
for photo in json.loads((data / "port-photos.json").read_text(encoding='utf-8')):
    rows.append(
        f'<tr><td>Vladivostok · {escape(stops[photo["id"]])}</td>'
        f'<td>{link(photo["url"], photo["author"])}</td>'
        f'<td>{license_link(photo["license"])}</td></tr>'
    )

journal = json.loads((data / "journal.json").read_text(encoding="utf-8"))
for item in journal["panoramas"]:
    archive = item["file"] == "quay.jpg"
    author = "Oleg Krivolapov" if archive else "Vyacheslav Bukharov"
    licence = "CC BY-SA 3.0" if archive else "CC BY-SA 4.0"
    rows.append(f'<tr><td>Vladivostok · {escape(item["title"])} · panorama (display crop)</td>'
                f'<td>{link(item["url"], author)}</td><td>{license_link(licence)}</td></tr>')
for item in journal["films"]:
    rows.append(f'<tr><td>Vladivostok · {escape(item["file"])} · silent excerpt and poster</td>'
                f'<td>{link(item["url"], item["artist"])}</td><td>{link(item["licenseUrl"], item["license"])}</td></tr>')

page = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Photography and sources — ATLAS TRAVEL</title>
<link rel="icon" href="./favicon.svg" type="image/svg+xml">
<style>
body{max-width:980px;margin:5vh auto;padding:0 20px;font:16px/1.6 system-ui;color:#192e25;background:#f7f5ef}
h1{font:normal clamp(38px,6vw,72px)/1.1 Georgia,serif}h2{font:normal 30px Georgia,serif;margin-top:1.75em}
a{color:#86442f}td,th{padding:10px 6px;text-align:left;border-bottom:1px solid #ccc;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse}
</style></head><body><main>
<a href="../#home">← ATLAS TRAVEL</a><h1>Photography and sources</h1>
<p>Photos have been resized, converted to WebP and cropped for display. Adaptations of CC BY-SA originals are distributed under their respective original licences.</p>
<h2>Panoramas</h2>
<p>The view from Chureito Pagoda in Fujiyoshida comes from
<a href="https://commons.wikimedia.org/wiki/File:Chuurei-tou_Fujiyoshida_17025277650_c59733d6ba_o.jpg">reggiepen</a>
(<a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>).
</p>
<p>Silent films under the <a href="https://www.pexels.com/license/">Pexels License</a> ·
<a href="https://www.pexels.com/video/varenna-como-lake-italy-26799885/">Lake Como by Atlantic Ambience</a>,
<a href="https://www.pexels.com/video/scenic-view-of-chureito-pagoda-and-mount-fuji-36673464/">Chureito Pagoda by Gül Işık</a> and
<a href="https://www.pexels.com/video/majestic-norwegian-fjord-with-waterfall-scene-30443139/">Geirangerfjord by Dominik Gryzbon</a>.</p>
<p>The wide Vladivostok cover is a resized WebP of
<a href="https://commons.wikimedia.org/wiki/File:Zolotoy_Bridge_(October_2024)-0_19.jpg">Zolotoy Bridge by Vyacheslav Bukharov</a>,
shared under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>
<p>The wider covers use resized copies of <a href="https://commons.wikimedia.org/wiki/File:Fuji_Kawaguchi_357.JPG">Fuji Kawaguchi by Marion &amp; Christoph Aistleitner</a> (CC0)
and <a href="https://commons.wikimedia.org/wiki/File:Maafushi-Beach-Maldives.jpg">Maafushi Beach by Nicolai Edgar Andersen</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>).</p>
<h2>Maps and travel data</h2>
<ul>
<li>The Vladivostok coastline is clipped and simplified from the
<a href="https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-land/">Natural Earth 1:10m land polygons</a>.
The vector globe uses Natural Earth boundaries via world-atlas.</li>
<li id="earth">Globe textures · <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a>,
Earth Day, Clouds, Normal and Specular maps based on NASA imagery,
<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
Resized and converted to WebP. The material texture combines normal and reflectivity channels.
The clouds are a static composite. Lighting and atmospheric effects are artistic simulations, not live conditions.
Night imagery comes from <a href="https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg">NASA Earth Observatory, Black Marble 2016</a>, using Suomi NPP VIIRS data. Resampled to WebP and shaded for display. This historical composite does not show current conditions.
Both Natural Earth datasets are in the <a href="https://www.naturalearthdata.com/about/terms-of-use/">public domain</a>.</li>
<li>City names come from <a href="https://api.travelpayouts.com/data/en/cities.json">Travelpayouts</a>.
Airport locations come from the <a href="https://ourairports.com/data/">OurAirports public-domain dataset</a>.</li>
<li>Monthly climate data comes from <a href="https://power.larc.nasa.gov/">NASA POWER</a>.
Exchange rates come from the <a href="https://www.cbr.ru/currency_base/daily/">Bank of Russia</a>.</li>
<li>Entry information for Russian passport holders uses the <a href="https://en.wikipedia.org/wiki/Visa_requirements_for_Russian_citizens">visa requirements reference</a>, reviewed on 4 December 2026.
Confirm the rules for your dates with the destination’s consulate.</li>
<li>Each guide links to its destination reference. Vladivostok venue details link to the cited guide or local operator.</li>
<li>Inter and PT Serif are distributed under the SIL Open Font License.
<a href="./fonts/Inter-LICENSE.txt">Inter licence</a> · <a href="./fonts/PTSerif-LICENSE.txt">PT Serif licence</a>.</li>
</ul>
<h2 id="vladivostok">Vladivostok field guide</h2>
<p>Film · <a href="https://www.pexels.com/video/skyline-of-city-in-birds-eye-view-14006449/">Skyline of City in Birds Eye View</a> by Artur Apsitis · <a href="https://www.pexels.com/license/">Pexels licence</a>.</p>
<p>Vladivostok · <a href="media/vladivostok/blocks.bin" download>Simplified buildings and roads</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> via OpenFreeMap 20261214_190122_pt · <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>. Building heights, lights, boats and traffic are illustrative.</p>
<p>3D harbour relief derived from <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen Terrain Tiles</a> via AWS (SRTM, GMTED). Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> via OpenFreeMap, ODbL 1.0.</p>
<p>Wikivoyage contributors · <a href="https://en.wikivoyage.org/wiki/Vladivostok">English guide</a>, <a href="https://ru.wikivoyage.org/wiki/Владивосток">Russian guide</a> and linked heritage listings. Text adaptations under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. See each entry for its source. Locations from <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> via OpenFreeMap, ODbL 1.0.</p>
<p>City photographs from Wikimedia Commons. Resized WebP copies, displayed with responsive cropping, shared under <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.</p>
<ul>
<li><a href="https://commons.wikimedia.org/wiki/File:Vladstation.jpg">Vladivostok Railway Station</a> · Marc Heiden (Gorilla Jones)</li>
<li><a href="https://commons.wikimedia.org/wiki/File:Cars_of_the_Vladivostok_funicular.jpg">Funicular</a> · Chakat Rimm</li>
<li><a href="https://commons.wikimedia.org/wiki/File:RU_Vladivostok_Central_shop.JPG">Central department store</a> · Digr</li>
<li><a href="https://commons.wikimedia.org/wiki/File:RU_Vladivostok_Triumphal_Arch.JPG">Nicholas Triumphal Arch</a> · Digr</li>
<li><a href="https://commons.wikimedia.org/wiki/File:%D0%97%D0%BE%D0%BB%D0%BE%D1%82%D0%BE%D0%B9_%D0%BC%D0%BE%D1%81%D1%82%2C_%D0%B8%D1%8E%D0%BB%D1%8C_2013.jpg">Golden Bridge</a> · Daniil Ryzhkov</li>
<li><a href="https://commons.wikimedia.org/wiki/File:Vldv_millionka_fokina5.JPG">Millionka</a> · Dmitry Kiselev</li>
<li><a href="https://commons.wikimedia.org/wiki/File:Center_of_Vladivostok_and_Zolotoy_Rog.jpg">Golden Horn Bay</a> · Vladimir Kobzar</li>
</ul>
<h2>Gallery credits</h2>
<p>Photo atlas · Wikimedia Commons. WebP conversions and resized photographs retain each original licence. Season labels use available capture dates or explicit source descriptions.</p>
<table><thead><tr><th scope="col">Destination and photo</th><th scope="col">Creator and original file</th><th scope="col">Licence</th></tr></thead><tbody>
"""
(public / "credits.html").write_text(page + "\n".join(rows) + "\n</tbody></table></main></body></html>\n", encoding='utf-8')
