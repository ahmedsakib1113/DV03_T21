# DV03_T21 — RoadInsight

COS30045 Data Visualisation team project (Swinburne Sarawak, Semester 2 2026).
An interactive D3 data story about hospitalised road crash injuries in Australia, 2011–2021, using BITRE Hospitalised Injury Data.

**Website (Vercel):** _add link after deployment_

## Research questions

| Section | Question | Chart |
| --- | --- | --- |
| Q1 | How did hospitalised road traffic injuries change between 2011 and 2021? | Bars with trend line, average line and year filter (by Weelinton) |
| Q5 | Which road user groups were hospitalised in 2021? | Sorted horizontal bars (count / share toggle) |
| E3 | Do the groups with the most cases also use the most bed days? | Dumbbell chart (road users / age groups toggle) |
| E4 | Did the road-user mix change the same way in every jurisdiction? | Heatmap (change / 2021 share toggle) |
| E5 | How do First Nations road-user and remoteness patterns compare? | 100% stacked bars and remoteness slopegraph with year filter (by Weelinton) |

## Project structure

| Path | Purpose |
| --- | --- |
| `index.html` | Page content: intro, five story sections, conclusion and sources |
| `css/style.css` | Layout, colours, chart styles and responsive rules |
| `js/main.js` | Navigation menu, active-section highlighting, chart start-up |
| `js/utils.js` | Shared helpers: CSV loading, formats, toggles, tooltip, keyboard access, data tables |
| `js/chart-*.js` | One module per chart (Q5, E3, E4) |
| `Weelinton_Q1.js`, `Weelinton_Q5.js` | Weelinton's Q1 and First Nations (E5) charts, styled by `css/weelinton-charts.css` |
| `data/` | KNIME CSV exports used by the charts (see [data notes](data/README.md)) |
| `assets/vendor/` | Local copy of D3 v7 and its licence |
| `Yibo data/` | Original BITRE workbooks, KNIME workflow and exploratory outputs |

## Run locally

The charts load CSV files, so open the site through a local server, not by double-clicking `index.html`:

- VS Code: right-click `index.html` → **Open with Live Server**, or
- Terminal (Windows PowerShell): `python -m http.server 8000`, then open <http://localhost:8000>.

## Deploy

Import the GitHub repository into Vercel as a static site (Framework preset: **Other**, no build command, output directory: project root).
