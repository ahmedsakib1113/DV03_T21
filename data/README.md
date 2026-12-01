# Data notes

All chart data comes from the **BITRE Hospitalised Injury Data** (September 2023 release, 2011–2021), processed in the team's KNIME workflow (`Yibo data/Hospitalised_Road_Injuries_EDA.knwf`). Each CSV below is a KNIME **CSV Writer** output, copied here unchanged so the website and the workflow use the same numbers.

| File | Used by | KNIME output |
| --- | --- | --- |
| `Q1_national_annual_hospitalisations_2011_2021.csv` | Q1 national trend | Traffic injuries summed by calendar year |
| `Q5_road_user_group_hospitalisations_2021.csv` | Q5 road users | 2021 counts by consolidated road user group |
| `E3a_road_user_hospitalisation_bed_day_shares.csv` | E3 (road users) | Hospitalisation and bed-day shares, 2016–2021 |
| `E3b_age_hospitalisation_bed_day_shares.csv` | E3 (age groups) | Hospitalisation and bed-day shares, 2016–2021 |
| `E4_jurisdiction_road_user_share_change.csv` | E4 states | Start and end road-user shares and percentage-point change |
| `E5a_first_nations_road_user_shares.csv` | E5 (road users) | First Nations shares among four published road user groups |
| `E5b_first_nations_remoteness_shares.csv` | E5 (remoteness) | First Nations shares by ABS remoteness area |

Calculations done in the browser (not in KNIME):

- Q5 share = each group's count ÷ the sum of all five groups (the 2021 national total, 39,505).
- E3 ratio = bed-day share ÷ hospitalisation share.

Notes on interpretation:

- All values are admission counts or shares of counts. They are not adjusted for population or travel exposure.
- E4 comparison periods start in 2017 for NSW and 2012 for Victoria because of hospital admission rule changes; all other jurisdictions start in 2011. All end in 2021.
- Suppressed values (`n.p.`) were kept as missing in KNIME, never treated as zero.
