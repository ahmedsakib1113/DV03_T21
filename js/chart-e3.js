// E3 — Hospital burden: share of hospitalisations vs share of bed days.
// Dumbbell chart: a circle (cases) and a diamond (bed days) per group, joined by a line.
// Shape and colour both differ, so the two measures do not rely on colour alone.
//
// D3 draws this chart: d3.rollups/d3.sum aggregate the CSV, scaleLinear/scalePoint position the marks,
// axisBottom draws the axis, d3.symbol draws the diamonds, and data joins create one row per group.

import { loadCsv, showError, makeToggle, makeYearFilter, interactiveMarks, responsive, svgFor, format, PERIOD, periodLabel, COLOURS } from "./utils.js";

const d3 = window.d3;

const ORDER = {
  "Road users": ["Vehicle occupants", "Motorcyclists", "Cyclists", "Pedestrians", "Other or unknown"],
  "Age groups": ["0-7", "8-16", "17-25", "26-39", "40-64", "65-74", "75+"]
};
const CASE_COLOUR = COLOURS.primary;
const BED_COLOUR = COLOURS.accent;

export async function initE3() {
  const container = document.getElementById("e3-chart");
  let rows;
  try {
    rows = await loadCsv("data/hospitalisations_bed_days_2011_2021.csv", (d) => ({
      view: d.View,
      group: d.Group,
      year: +d.Year,
      cases: +d.Hospitalisations,
      bedDays: +d["Bed days"]
    }));
  } catch (error) {
    showError(container, error);
    return;
  }

  const state = { view: "Road users", year: PERIOD, highlighted: null };

  // Shares of cases and bed days within the selected view and period.
  // Ratio > 1 means a group's share of bed days is larger than its share of cases (longer stays).
  function currentData() {
    const subset = rows.filter((d) => d.view === state.view && (state.year === PERIOD || d.year === state.year));
    // D3: d3.rollups groups rows by road user or age group; d3.sum totals cases and bed days.
    const data = d3.rollups(subset, (v) => ({ cases: d3.sum(v, (d) => d.cases), bedDays: d3.sum(v, (d) => d.bedDays) }), (d) => d.group)
      .map(([group, v]) => ({ group, ...v }));
    const totalCases = d3.sum(data, (d) => d.cases);
    const totalBeds = d3.sum(data, (d) => d.bedDays);
    data.forEach((d) => {
      d.caseShare = (d.cases / totalCases) * 100;
      d.bedShare = (d.bedDays / totalBeds) * 100;
      d.ratio = d.bedShare / d.caseShare;
    });
    return data.sort((a, b) => ORDER[state.view].indexOf(a.group) - ORDER[state.view].indexOf(b.group));
  }

  // Legend drawn with the same shapes as the chart.
  const legend = d3.select("#e3-legend");
  legend.append("span").html(`<svg width="12" height="12"><circle cx="6" cy="6" r="5" fill="${CASE_COLOUR}"></circle></svg>Share of hospitalisations`);
  // D3: d3.symbol builds the diamond shape used for bed days.
  legend.append("span").html(`<svg width="12" height="12"><path d="${d3.symbol(d3.symbolDiamond, 70)()}" transform="translate(6,6)" fill="${BED_COLOUR}"></path></svg>Share of bed days`);

  // Show the commentary paragraph that matches the current view.
  function updateCommentary() {
    document.querySelectorAll("[data-e3-view]").forEach((p) => { p.hidden = p.dataset.e3View !== state.view; });
  }

  const redraw = responsive(container, (width) => {
    const data = currentData();
    const label = (d) => (state.view === "Age groups" ? `Age ${d.group}` : d.group);
    const rowHeight = 40;
    const margin = { top: 8, right: 52, bottom: 32, left: width < 520 ? 112 : 136 };
    const height = margin.top + margin.bottom + rowHeight * data.length;
    const svg = svgFor(container, width, height)
      .attr("aria-label", `Dumbbell chart comparing share of hospitalisations and bed days by ${state.view.toLowerCase()}, ${periodLabel(state.year)}`);

    // D3: scales: linear for the share in % (x), point for one row per group (y).
    const x = d3.scaleLinear()
      .domain([0, d3.max(data, (d) => Math.max(d.caseShare, d.bedShare))]).nice()
      .range([margin.left, width - margin.right]);
    const y = d3.scalePoint().domain(data.map((d) => d.group)).range([margin.top + rowHeight / 2, height - margin.bottom - rowHeight / 2]);

    svg.selectAll("*").remove();

    // D3: axisBottom draws the grid lines and the percentage axis.
    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(5).tickSize(-(height - margin.top - margin.bottom)).tickFormat(""));
    svg.append("g").attr("class", "axis")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(5).tickFormat((v) => `${v}%`));

    // D3: data join: one label per group.
    svg.append("g").selectAll("text").data(data).join("text")
      .attr("class", "category-label")
      .attr("x", margin.left - 10).attr("y", (d) => y(d.group)).attr("dy", "0.35em")
      .attr("text-anchor", "end")
      .attr("font-weight", (d) => (d.group === state.highlighted ? 700 : 400))
      .text(label);

    // D3: data join: one <g> per group holding its line, circle (cases) and diamond (bed days).
    const rowGroups = svg.append("g").selectAll("g").data(data).join("g")
      .attr("transform", (d) => `translate(0,${y(d.group)})`)
      .classed("is-dimmed", (d) => state.highlighted !== null && d.group !== state.highlighted);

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
      // D3: d3.symbol draws the bed-day diamond.
      .attr("d", d3.symbol(d3.symbolDiamond, 150))
      .attr("transform", (d) => `translate(${x(d.bedShare)},0)`)
      .attr("fill", BED_COLOUR);

    // Ratio label on the right edge.
    rowGroups.append("text")
      .attr("class", "value-label")
      .attr("x", width - margin.right + 10).attr("dy", "0.35em")
      .text((d) => `${d3.format(".1f")(d.ratio)}×`);

    interactiveMarks(hitAreas, {
      labelFn: (d) => `${label(d)}: ${format.pct(d.caseShare)} of hospitalisations, ${format.pct(d.bedShare)} of bed days, ${periodLabel(state.year)}`,
      tipFn: (d) => `<strong>${label(d)}</strong>Cases: ${format.pct(d.caseShare)}<br>Bed days: ${format.pct(d.bedShare)}<br>Ratio: ${d3.format(".1f")(d.ratio)}×`,
      onSelect: (d) => { state.highlighted = state.highlighted === d.group ? null : d.group; redraw(); }
    });
  });

  makeToggle(document.getElementById("e3-toggle"), [
    { value: "Road users", label: "Road users" },
    { value: "Age groups", label: "Age groups" }
  ], state.view, (value) => {
    state.view = value;
    state.highlighted = null;
    updateCommentary();
    redraw();
  });

  makeYearFilter(document.getElementById("e3-year-filter"), state.year, (value) => { state.year = value; redraw(); });

  updateCommentary();
}
