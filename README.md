# DV03_T21 — RoadInsight

COS30045 Data Visualisation team project (Swinburne Sarawak, Semester 2 2026).
An interactive D3 data story about hospitalised road crash injuries in Australia, 2011–2021, using BITRE Hospitalised Injury Data.

**Website (Vercel):** <https://dataviz-g21.vercel.app/>  
**Mirror (GitHub Pages):** <https://ahmedsakib1113.github.io/DV03_T21/>

## Research questions

| Section | Question | Chart |
| --- | --- | --- |
| Q1 | How did hospitalised road traffic injuries change between 2011 and 2021? | Bars with trend line, average line and year filter (by Weelinton) |
| Q5 | Which road users were hospitalised between 2011 and 2021? | Sorted horizontal bars with year filter |
| E3 | Do the groups with the most cases also use the most bed days? | Dumbbell chart with year filter (road users / age groups toggle) |
| E4 | Did the road-user mix change the same way in every jurisdiction? | Heatmap with year filter (2011–2021 change, or one year's shares) |
| E5 | How do First Nations road-user and remoteness patterns compare? | 100% stacked bars and remoteness slopegraph with year filter (by Weelinton), cross-linked by population |

## Project structure

| Path | Purpose |
| --- | --- |
| `index.html` | Page content: intro with map, five story sections, conclusion, data & sources |
| `css/style.css` | Layout, colours, chart styles and responsive rules |
| `css/weelinton-charts.css` | Styles for Weelinton's two charts |
| `js/main.js` | Navigation menu, active-section highlighting, chart start-up |
| `js/utils.js` | Shared helpers: CSV loading, formats, toggle and year buttons, tooltip, keyboard access, chart colours |
| `js/chart-*.js` | One module per chart (Q5, E3, E4) |
| `js/homepage-map.js` | Homepage map of 2021 hospitalisations by state |
| `js/first-nations-link.js` | Cross-links Weelinton's two First Nations charts by population |
| `Weelinton_Q1.js`, `Weelinton_Q5.js` | Weelinton's Q1 and First Nations (E5) charts, styled by `css/weelinton-charts.css` |
| `data/` | CSV files used by the charts (see [data notes](data/README.md)) |
| `scripts/build_chart_data.py` | Builds the per-year CSVs from the BITRE workbooks |
| `assets/vendor/` | Local copy of D3 v7 and its licence |
| `assets/australia-states.geojson` | State shapes for the homepage map |
| `unused files/` | Earlier versions kept for reference, not loaded by the site |
| `Yibo data/` | Original BITRE workbooks, KNIME workflow and exploratory outputs |

## Run locally

The charts load CSV files, so open the site through a local server, not by double-clicking `index.html`:

- VS Code: right-click `index.html` → **Open with Live Server**, or
- Terminal (Windows PowerShell): `python -m http.server 8000`, then open <http://localhost:8000>.

## Deploy

The site is live at <https://dataviz-g21.vercel.app/>. Vercel imports this GitHub repository as a static site (Framework preset: **Other**, no build command, output directory: project root). Every push to `main` redeploys it automatically.
