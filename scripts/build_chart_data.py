"""Build the per-year CSV files used by the Road users, Hospital burden and States charts
and by the homepage map.

Reads the two BITRE workbooks in "Yibo data/Dataset" (read only) and writes CSVs to data/.
It follows the same rules as the team's KNIME workflow:
  - Road user groups: vehicle occupants = car, heavy transport, pick-up/van and bus occupants.
  - Bed days: raw sheet, cause of injury = Traffic, road user other than "Not applicable".
  - State shares: each group's count (half-yearly raw sheet) / the jurisdiction total (Table 2).
    n.p. cells count as missing, never zero. This reproduces the KNIME E4 output exactly.

Run from the project root:  python scripts/build_chart_data.py   (needs openpyxl)
"""

import csv
from collections import defaultdict
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
NATIONAL = ROOT / "Yibo data/Dataset/hospitalisation_injury_publication_sep2023.xlsx"
STATES = ROOT / "Yibo data/Dataset/state-and-territory-hospitalisation-injury-publication-2023.xlsx"
OUT = ROOT / "data"
YEARS = range(2011, 2022)

VEHICLE = {
    "Car driver", "Car passenger", "Car unknown position",
    "Heavy transport driver", "Heavy transport passenger", "Heavy transport unknown position",
    "Pick-up truck or van occupant", "Bus occupant",
    "Car driver, passenger or unknown position", "Heavy transport driver, passenger or unknown position",
}
GROUP = {"Motorcyclist": "Motorcyclists", "Pedal cyclist": "Cyclists", "Pedestrian": "Pedestrians", "Other or unknown": "Other or unknown"}
ROAD_GROUPS = ["Vehicle occupants", "Motorcyclists", "Cyclists", "Pedestrians", "Other or unknown"]
STATE_CODES = {
    "New South Wales": "NSW", "Victoria": "Vic", "Queensland": "Qld", "South Australia": "SA",
    "Western Australia": "WA", "Tasmania": "Tas", "Northern Territory": "NT", "Australian Capital Territory": "ACT",
}


def road_group(name):
    return "Vehicle occupants" if name in VEHICLE else GROUP[name]


def write(name, header, rows):
    with open(OUT / name, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(header)
        writer.writerows(rows)
    print(f"wrote data/{name} ({len(rows)} rows)")


def national_road_users(wb):
    """Table 2: hospitalisations by road user and year."""
    rows = list(wb["T2"].iter_rows(min_row=2, max_row=13, values_only=True))
    header, body = rows[0], rows[1:]
    out = []
    for row in body:
        totals = defaultdict(int)
        for name, value in zip(header[1:13], row[1:13]):
            totals[road_group(name)] += value
        assert sum(totals.values()) == row[13], f"road users do not add up for {row[0]}"
        out += [[row[0], g, totals[g]] for g in ROAD_GROUPS]
    write("road_user_hospitalisations_2011_2021.csv", ["Year", "Road user group", "Hospitalisations"], out)


def bed_days(wb):
    """Raw sheet: hospitalisations and bed days by year, for road user groups and age groups."""
    road = defaultdict(lambda: [0, 0])
    age = defaultdict(lambda: [0, 0])
    for r in wb["raw"].iter_rows(min_row=2, values_only=True):
        year, cause, age_group, user, bed, hosp = r[0], r[3], r[4], r[6], r[9], r[12]
        if cause != "Traffic" or user in (None, "Not applicable"):
            continue
        for table, key in ((road, (year, road_group(user))), (age, (year, age_group))):
            table[key][0] += hosp or 0
            table[key][1] += bed or 0
    out = [["Road users", g, y, *road[(y, g)]] for y in YEARS for g in ROAD_GROUPS]
    ages = ["0-7", "8-16", "17-25", "26-39", "40-64", "65-74", "75+"]
    out += [["Age groups", a, y, *age[(y, a)]] for y in YEARS for a in ages if age[(y, a)][0]]
    write("hospitalisations_bed_days_2011_2021.csv", ["View", "Group", "Year", "Hospitalisations", "Bed days"], out)


def state_tables(wb):
    """Table 1 (totals) and Table 2 (road users) for each state and territory."""
    totals = []
    t1 = list(wb["T1"].iter_rows(min_row=3, max_row=14, values_only=True))
    codes = [c.split(" (")[0] for c in t1[0][1:9]]
    for row in t1[1:]:
        totals += [[code, row[0], value] for code, value in zip(codes, row[1:9])]
    write("state_hospitalisations_2011_2021.csv", ["State", "Year", "Hospitalisations"], totals)

    # Road user counts come from the half-yearly raw sheet, as in the KNIME workflow (E4):
    # every published half-year value is kept, so a category suppressed (n.p.) in one half
    # still counts in the other. The jurisdiction total comes from Table 2.
    counts = defaultdict(int)
    for row in wb["raw"].iter_rows(min_row=3, values_only=True):
        year, name, value, state = row[7], row[10], row[11], row[13]
        if isinstance(year, int) and name and state and isinstance(value, (int, float)):  # n.p. stays missing
            counts[(str(state).strip(), year, road_group(name))] += value

    shares, state = [], None
    for row in wb["T2"].iter_rows(min_row=2, values_only=True):
        first = row[0]
        if isinstance(first, str) and first.split(" (")[0] in STATE_CODES:
            state = STATE_CODES[first.split(" (")[0]]
        elif isinstance(first, int) and state:
            total = row[8]
            for g in ROAD_GROUPS[:4]:
                value = counts[(state, first, g)]
                shares.append([state, first, g, value, total, round(value / total * 100, 4)])
    write("state_road_user_shares_2011_2021.csv",
          ["State", "Year", "Road user group", "Hospitalisations", "State total", "Share (%)"], shares)


if __name__ == "__main__":
    national = openpyxl.load_workbook(NATIONAL, read_only=True, data_only=True)
    national_road_users(national)
    bed_days(national)
    state_tables(openpyxl.load_workbook(STATES, read_only=True, data_only=True))
