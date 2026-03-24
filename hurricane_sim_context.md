# Hurricane Forecast Track Simulator - Project Context

## What
Single-file HTML app simulating real-time hurricane forecasting experience. User scrubs a time slider and sees ONLY what forecasters knew at that moment: latest NHC advisory forecast track + cone of uncertainty, observed past positions, and NDBC buoy wind/wave obs. Goal: estimate max wind/wave at offshore sites during a hurricane.

## Stack
Single HTML file, no build. Leaflet.js (CDN) + CartoDB dark basemap. All data embedded in JS arrays. No server needed.

## File
`hurricane_sim.html` — everything is in this one file.

## Data Model
- `advisories[]`: 11 NHC advisory snapshots for Hurricane Ian (2022, AL092022). Each has `{number, issueTime, text, currentPos:[lat,lon,wind,pres,movDir,movSpd], forecast:[[fhr,lat,lon,wind_kt,coneRadius_nm],...]}`. Cone radius in nm from NHC avg track errors. Key story: track shifted east over time (Tampa→Fort Myers).
- `observedPositions[]`: 34 best-track positions [datetime,lat,lon,wind,pres,status]. Only shown up to simTime (past trail). Includes landfall at Cayo Costa 2022-09-28T20:10Z as Cat4.
- `buoys[]`: 8 NDBC stations (42001,42003,42036,42098,41009,KYWF1,42040,41114). Each has `obs:[[datetime,wind_kt,gust_kt,Hs_m,Tp_s],...]`. Interpolated between obs times.

## UI Layout
- Header bar (title + subtitle)
- Main area: Leaflet map (flex:1) + right sidebar (380px)
- Time control overlay at bottom-center of map: datetime display, range slider, step buttons (-6h/-3h/play/+3h/+6h/speed), speed label
- Sidebar sections: storm status, active advisory forecast text, buoy obs table (current + running max), Saffir-Simpson legend, map legend

## Core Logic
- `simTime` ranges from 2022-09-23T00Z to 2022-10-01T06Z
- `getLatestAdvisory(simTime)` returns most recent advisory issued before simTime
- `interpObsPos(simTime)` interpolates between observed positions for storm marker
- `interpBuoy(buoy, simTime)` interpolates buoy obs
- `drawForecast(adv)` draws forecast center line (dashed orange) + cone polygon (orange fill 12% opacity) + colored circle markers at each forecast hour
- `drawPastTrack(simTime)` draws observed positions up to simTime as colored segments+dots (faded)
- `drawStorm(simTime)` places pulsing radial-gradient marker at interpolated position
- `drawBuoys(simTime)` places colored circles on buoys, updates sidebar table with current obs + running max wind/Hs
- Running max: `buoyMaxWind{}`, `buoyMaxHs{}` — accumulate forward, recompute from scratch when stepping backward
- Cone geometry: perpendicular offset from track direction at each forecast point, radius = coneRadius_nm/60 degrees

## Playback
Play button advances simTime by `playSpeed` hours every 1sec. Speeds: 1x/3x/6x/12x. Step buttons ±3h/±6h. Slider is continuous.

## Color Scheme
Dark theme (#1a1a2e bg, #16213e panels, #e94560 accent). Saffir-Simpson: TD=#88ddaa, TS=#66ccff, H1=#ffff66, H2=#ffcc00, H3=#ff8800, H4=#ff3333, H5=#ff6ee2. Buoy markers: green(<20kt), blue(20-33), yellow(34-63), red(64+).

## Known Limitations
- Data is representative/approximate, not exact NHC advisories or NDBC records
- Cone geometry is simplified (perpendicular offset, not proper geodesic)
- No ensemble members yet (only cone)
- No forecast wave/wind at buoy sites (only observed)
- No wind radii circles on map
- 6-12hr gaps between advisories; could add more for smoother transitions

## Desired Enhancements (user goals)
- Add ensemble member tracks (individual model runs spread around consensus)
- Add forecast wind/wave at buoy locations (not just obs)
- Possibly use real NHC/ATCF data feeds
- Estimate max wind/wave at arbitrary offshore sites (not just buoys)
