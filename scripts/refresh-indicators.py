"""Generate comparable country indicators from World Development Indicators."""
from pathlib import Path
from urllib.request import urlopen
import json, math

root = Path(__file__).resolve().parents[1]
places = json.loads((root / 'public/data/destinations-en.json').read_text())
countries = {p['iso']:p['country'] for p in places}
result = {'countries': dict(sorted(countries.items())), 'indicators': {}}
for key,code in [('forest','AG.LND.FRST.ZS'), ('urban','SP.URB.TOTL.IN.ZS'),
                 ('pm25','EN.ATM.PM25.MC.M3'), ('arrivals','ST.INT.ARVL')]:
    source = f'https://api.worldbank.org/v2/country/all/indicator/{code}?format=json&date=2019:2025&per_page=2000'
    with urlopen(source, timeout=30) as response:
        meta, rows = json.load(response)
    assert meta['pages']==1
    years = {}
    for row in rows:
        iso, value = row['country']['id'], row['value']
        if iso in countries and value is not None and math.isfinite(value):
            assert row['indicator']['id']==code and value>=0
            years.setdefault(row['date'], {})[iso]=value
    year = max(y for y, values in years.items() if values.keys()==countries.keys())
    result['indicators'][key] = dict(code=code, year=year, updated=meta['lastupdated'],
                                     values=dict(sorted(years[year].items())))
    print(code,year,len(years[year]))
(root / 'src/data/indicators.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n')
