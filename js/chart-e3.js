// E3 — Hospital burden: share of hospitalisations vs share of bed days (2016–2021).
// Dumbbell chart: a circle (cases) and a diamond (bed days) per group, joined by a line.
// Shape and colour both differ, so the two measures do not rely on colour alone.

import { loadCsv, showError, makeToggle, interactiveMarks, responsive, svgFor, renderTable, setText, format } from "./utils.js";

const d3 = window.d3;

const AGE_ORDER = ["0-7", "8-16", "17-25", "26-39", "40-64", "65-74", "75+"];
const CASE_COLOUR = "#16796c";
const BED_COLOUR = "#c2621d";

// KNIME exports for E3a (road users) and E3b (age groups) share the same columns.
const parseRow = (key) => (d) => ({
  group: d[key],
  cases: +d["Sum(Hospitalisations)"],
  bedDays: +d["Sum(Bed days)"],
  caseShare: +d["Hospitalisation share (%)"],
  bedShare: +d["Bed-day share (%)"]
});

export async function initE3() {
  const container = document.getElementById("e3-chart");
  let datasets;
  try {
    const [roadUsers, ages] = await Promise.all([
      loadCsv("data/E3a_road_user_hospitalisation_bed_day_shares.csv", parseRow("Road user group")),
      loadCsv("data/E3b_age_hospitalisation_bed_day_shares.csv", parseRow("Age group"))
    ]);
    roadUsers.sort((a, b) => (a.group === "Other or unknown") - (b.group === "Other or unknown") || b.caseShare - a.caseShare);
    ages.sort((a, b) => AGE_ORDER.indexOf(a.group) - AGE_ORDER.indexOf(b.group));
    datasets = { road: roadUsers, age: ages };
  } catch (error) {
    showError(container, error);
    return;
  }

  // Ratio > 1 means a group's share of bed days is larger than its share of cases (longer stays).
  Object.values(datasets).forEach((rows) => rows.forEach((d) => { d.ratio = d.bedShare / d.caseShare; }));

  // Start each view on the group with the largest gap, which carries the main message.
  const defaultSelection = (rows) => d3.greatest(rows, (d) => d.ratio).group;
  const state = { view: "road", selected: defaultSelection(datasets.road) };

  // Legend drawn with the same shapes as the chart.
  const legend = d3.select("#e3-legend");
  legend.append("span").html(`<svg width="12" height="12"><circle cx="6" cy="6" r="5" fill="${CASE_COLOUR}"></circle></svg>Share of hospitalisations`);
  legend.append("span").html(`<svg width="12" height="12"><path d="${d3.symbol(d3.symbolDiamond, 70)()}" transform="translate(6,6)" fill="${BED_COLOUR}"></path></svg>Share of bed days`);

  function updateTable() {
    renderTable(document.getElementById("e3-table"), [
      { label: state.view === "road" ? "Road user group" : "Age group", value: (d) => d.group },
      { label: "Hospitalisations", value: (d) => format.count(d.cases) },
      { label: "Share of cases", value: (d) => format.pct(d.caseShare) },
      { label: "Bed days", value: (d) => format.count(d.bedDays) },
      { label: "Share of bed days", value: (d) => format.pct(d.bedShare) }
    ], datasets[state.view]);
  }

  function updateReadout() {
    const d = datasets[state.view].find((r) => r.group === state.selected);
    const name = state.view === "road" ? d.group : `People aged ${d.group}`;
    setText("e3-figure", `${d3.format(".1f")(d.ratio)}×`);
    let meaning;
    if (d.ratio >= 1.15) meaning = "Their stays are longer than average.";
    else if (d.ratio <= 0.85) meaning = "Their stays are shorter than average.";
    else meaning = "Their stays are close to average.";
    setText("e3-readout",
      `${name}: ${format.pct(d.caseShare)} of hospitalisations but ${format.pct(d.bedShare)} of bed days. ${meaning}`);
  }

  const redraw = responsive(container, (width) => {
    const rows = datasets[state.view];
    const rowHeight = 40;
    const margin = { top: 8, right: 52, bottom: 32, left: width < 520 ? 112 : 136 };
    const height = margin.top + margin.bottom + rowHeight * rows.length;
    const svg = svgFor(container, width, height)
      .attr("aria-label", `Dumbbell chart comparing share of hospitalisations and bed days by ${state.view === "road" ? "road user group" : "age group"}`);

    const x = d3.scaleLinear()
      .domain([0, d3.max(rows, (d) => Math.max(d.caseShare, d.bedShare))]).nice()
      .range([margin.left, width - margin.right]);
    const y = d3.scalePoint().domain(rows.map((d) => d.group)).range([margin.top + rowHeight / 2, height - margin.bottom - rowHeight / 2]);

    svg.selectAll("*").remove();

    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(5).tickSize(-(height - margin.top - margin.bottom)).tickFormat(""));
    svg.append("g").attr("class", "axis")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(5).tickFormat((v) => `${v}%`));

    svg.append("g").selectAll("text").data(rows).join("text")
      .attr("class", "category-label")
      .attr("x", margin.left - 10).attr("y", (d) => y(d.group)).attr("dy", "0.35em")
      .attr("text-anchor", "end")
      .attr("font-weight", (d) => (d.group === state.selected ? 700 : 400))
      .text((d) => (state.view === "age" ? `Age ${d.group}` : d.group));

    const rowGroups = svg.append("g").selectAll("g").data(rows).join("g")
      .attr("transform", (d) => `translate(0,${y(d.group)})`)
      .classed("is-dimmed", (d) => d.group !== state.selected);

    // Invisible full-width band makes the whole row easy to hover, tap and focus.
    const hitAreas = rowGroups.append("rect")
      .attr("x", margin.left).attr("y", -rowHeight / 2)
      .attr("width", width - margin.left - margin.right).attr("height", rowHeight)
      .attr("fill", "transparent");

    rowGroups.append("line")
      .attr("x1", (d) => x(d.caseShare)).attr("x2", (d) => x(d.bedShare))
      .attr("stroke", "#9fb3b7").attr("stroke-width", 3);
    rowGroups.append("circle")
      .attr("cx", (d) => x(d.caseShare)).attr("r", 7).attr("fill", CASE_COLOUR);
    rowGroups.append("path")
      .attr("d", d3.symbol(d3.symbolDiamond, 150))
      .attr("transform", (d) => `translate(${x(d.bedShare)},0)`)
      .attr("fill", BED_COLOUR);

    // Ratio label on the right edge.
    rowGroups.append("text")
      .attr("class", "value-label")
      .attr("x", width - margin.right + 10).attr("dy", "0.35em")
      .text((d) => `${d3.format(".1f")(d.ratio)}×`);

    interactiveMarks(hitAreas, {
      labelFn: (d) => `${d.group}: ${format.pct(d.caseShare)} of hospitalisations, ${format.pct(d.bedShare)} of bed days`,
      tipFn: (d) => `<strong>${state.view === "age" ? `Age ${d.group}` : d.group}</strong>Cases: ${format.pct(d.caseShare)}<br>Bed days: ${format.pct(d.bedShare)}`,
      onSelect: (d) => { state.selected = d.group; redraw(); updateReadout(); }
    });
  });

  makeToggle(document.getElementById("e3-toggle"), [
    { value: "road", label: "Road users" },
    { value: "age", label: "Age groups" }
  ], "road", (value) => {
    state.view = value;
    state.selected = defaultSelection(datasets[value]);
    updateTable();
    redraw();
    updateReadout();
  });

  updateTable();
  updateReadout();
}
