# Data notes

All chart data comes from the **BITRE Hospitalised Injury Data** (September 2023 release, 2011–2021), which BITRE draws from the AIHW National Hospital Morbidity Database. The source workbooks are in `Yibo data/Dataset/`.

| File | Used by | How it was made |
| --- | --- | --- |
| `Q1_national_annual_hospitalisations_2011_2021.csv` | Download link (Data & sources) | KNIME output: traffic injuries summed by calendar year |
| `road_user_hospitalisations_2011_2021.csv` | 02 Road users | `scripts/build_chart_data.py`, national Table 2 |
| `hospitalisations_bed_days_2011_2021.csv` | 03 Hospital burden | `scripts/build_chart_data.py`, national raw sheet |
| `state_road_user_shares_2011_2021.csv` | 04 States | `scripts/build_chart_data.py`, state raw sheet (counts) and Table 2 (totals); matches KNIME E4 |
| `state_hospitalisations_2011_2021.csv` | Homepage map | `scripts/build_chart_data.py`, state Table 1 |

The National trend (01) and First Nations (05) charts are Weelinton's. Their numbers are written inside `Weelinton_Q1.js` and `Weelinton_Q5.js`.

The map shapes in `assets/australia-states.geojson` come from [rowanhogan/australian-states](https://github.com/rowanhogan/australian-states), simplified (coordinates rounded and small islands removed).

## Rebuilding the CSVs

```
pip install openpyxl
python scripts/build_chart_data.py
```

The script follows the rules of the team's KNIME workflow and reproduces its earlier outputs (for example 2021 road user counts and the 2016–2021 bed-day totals of 235,229 hospitalisations and 1,236,107 bed days):

- Vehicle occupants = car, heavy transport, pick-up/van and bus occupants.
- Bed days use the raw sheet with cause of injury "Traffic" and a known road user.
- State shares = group count ÷ jurisdiction total. Suppressed values (`n.p.`) stay missing, never zero.

Calculations done in the browser:

- Road users share = group count ÷ the sum of all five groups for the selected period.
- Hospital burden ratio = bed-day share ÷ hospitalisation share.
- States change = 2021 share − start share (2011; Victoria 2012; NSW 2017, because of hospital admission rule changes).

All values are admission counts or shares of counts. They are not adjusted for population or travel exposure.
