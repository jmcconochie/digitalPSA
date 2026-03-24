# digitalPSA - Claude-to-Claude Context Transfer

## What This Is
Post-storm assessment (PSA) hurricane simulation tool. Single-page HTML app + Node.js server. User scrubs a time slider through a historical hurricane and sees only what forecasters knew at that moment: NHC forecast tracks, cone of uncertainty, NDBC buoy obs, and model wind/wave estimates.

## Architecture
```
hurricane_sim.html  - Everything: UI, data, all JS logic (1700 lines)
server.js           - Node.js static server + NDBC data proxy (port 3000)
hurricane_sim_technical.tex / .pdf - LaTeX technical documentation
```
Run: `node server.js` then open `http://localhost:3000`

## Data Model (all in hurricane_sim.html)

### Storm Database
`STORMS` object populated via `S(id, name, year, peak, obs, adv, buoys)`.
- `obs`: best track positions `[[datetime, lat, lon, wind_kt, pres_mb], ...]`
- `adv`: NHC advisories `[{n (number), t (issueTime), txt, fc:[[fhr, lat, lon, wind, coneRadius_nm], ...]}, ...]`
- `buoys`: auto-generated via `autoBuoys(obs)` using parametric model at 12 standard Gulf NDBC stations

45+ storms 1950-2024. Key storms (Ike, Katrina, Ian, Milton) have HURDAT2-verified tracks. Milton has all 20 real NHC advisories. Others have approximate tracks and sparse advisories.

### Parametric Wind Model (Holland simplified)
```
V(r) = Vmax * (Rmax/r)^0.5    for r > Rmax
V(r) = 0.9 * Vmax              for r <= Rmax
Rmax = max(15, 60 - 0.3*Vmax)  [nm]
r = 60 * sqrt(dlat^2 + (dlon*cos(lat))^2)  [nm]
Gust = 1.3 * V
Hs = 0.02 * V^1.5 * min(1, 300/max(r,30))  [m]
Tp = 3.5 + 0.077*V  [s]
```
Known limitation: azimuthally symmetric, no storm motion asymmetry. Badly underestimates large-windfield storms (Ike 2008).

### NDBC Real Observations
Fetched via local server proxy: `GET /ndbc?station=42036&year=2024` → proxies to NDBC historical stdmet archive. Parser handles both 10-min (modern) and hourly (pre-2007, :50 minute) reporting. Wind converted: NDBC 8-min avg × 1.11 = 1-min sustained equivalent (WMO Harper et al 2010). Displayed as white dots on time series charts.

### Open-Meteo Forecast/Reanalysis
Two APIs fetched client-side when buoy clicked:
- `historical-forecast-api.open-meteo.com` → GFS 10m wind (kt)
- `marine-api.open-meteo.com` → ERA5 wave reanalysis (Hs, Tp)
Displayed as green line on charts. Works for ~2016+ storms.

### NHC Advisory Parsing
Real advisories scraped from `nhc.noaa.gov/archive/YYYY/alNN/alNNYYYY.fstadv.NNN.shtml`. Format: `FORECAST VALID dd/hhmmZ lat lon` with `MAX SUSTAINED WINDS XX KT`. Milton has all 20 parsed. Other storms need same treatment.

## UI Structure
- Header: title + storm selector dropdown (grouped by decade)
- Map: Leaflet.js + CartoDB dark tiles
- Time control: slider + play/pause + step buttons + speed (1x/3x/6x/12x)
- Sidebar tabs: Status (storm info + buoy table) | Time Series (canvas charts)
- Map layers: `layersPast` (best track), `layersForecast` (forecast tracks), `layersBuoy`, `layerStorm`

## Key Functions
- `selectStorm(id)` - switch storm, reset time range, re-center map
- `drawPast(time)` - observed track up to simTime (subtle, thin)
- `drawForecasts(time)` - last 3 advisory forecast tracks with cone (latest=bold orange, older=faded)
- `drawBuoys(time)` - buoy markers + table with obs/max/forecast columns
- `drawCharts()` - canvas time series: parametric(blue), GFS/ERA5(green), advisory forecast(dashed), NDBC dots(white)
- `interpObs(obs, time)` - interpolate between best track positions
- `interpBuoy(buoy, time)` - interpolate buoy parametric obs
- `computeBuoyForecast(buoy, adv)` - parametric model on forecast track
- `fetchNDBCForBuoy(id, year)` - fetch+parse NDBC via server proxy
- `fetchOpenMeteo(buoy, startDate, endDate)` - fetch GFS wind + ERA5 waves

## Styling
Shell brand: Yellow #FBCE07, Red #DD1D21, charcoal backgrounds #2B2B2B/#333/#404040. Saffir-Simpson colors for categories.

## Known Issues / TODO
1. **Pre-2004 storm tracks are approximate** - need HURDAT2 verification (use `curl https://www.nhc.noaa.gov/data/hurdat/hurdat2-1851-2024-040425.txt | grep -A 200 "^ALNN####"`)
2. **Most storms have only 2-3 advisories** - need real NHC advisories parsed from archive (format shown above for Milton)
3. **Forecast track positions don't match best track** - advisory fc[0] was hand-written, doesn't align with HURDAT2 obs. Current fix: snap fc[0] to interpolated best track + shift all fc points by same delta. Better fix: use real NHC advisory positions.
4. **Parametric model limitations** - symmetric Holland, no wind radii from HURDAT2 used, no background flow
5. **Open-Meteo wave data** uses marine-api (ERA5 reanalysis) not actual forecasts - labeled as "ERA5-Wave"
6. **NDBC pre-loaded data** for Milton 42036 exists as backup but may conflict with live fetch (live fetch overwrites cache key)

## Git
17 commits. `.gitignore` excludes LaTeX build artifacts.

## Data Sources Summary
| Source | What | How |
|--------|------|-----|
| HURDAT2 | Best track positions | curl from nhc.noaa.gov, grep storm ID |
| NHC Archive | Real forecast advisories | Scrape fstadv.NNN.shtml, parse FORECAST VALID lines |
| NDBC | Real buoy wind/wave obs | server.js proxy → view_text_file.php?filename=STNhYYYY.txt.gz |
| Open-Meteo | GFS wind + ERA5 waves | Client-side fetch, JSON, free |
| Parametric | Holland wind/wave model | Computed from track positions, embedded in JS |
