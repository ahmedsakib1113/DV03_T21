// E4 — Road-user mix by state and territory.
// Heatmap of jurisdiction × road user group. "Change" view uses a diverging
// teal–orange scale (colour-blind safe); "2021 share" view uses a sequential scale.

import { loadCsv, showError, makeToggle, interactiveMarks, responsive, svgFor, renderTable, setText, format } from "./utils.js";

const d3 = window.d3;

const STATES = ["NSW", "Vic", "Qld", "SA", "WA", "Tas", "NT", "ACT"];
const ROAD_USERS = ["Vehicle occupants", "Motorcyclists", "Cyclists", "Pedestrians"];
// Comparable reporting periods differ because of admission-rule changes (BITRE data dictionary).
const START_YEAR = { NSW: 2017, Vic: 2012 };
const startYear = (state) => START_YEAR[state] || 2011;

// The ACT cyclist change (+17 pp) is far larger than the rest, so the colour scale
// is capped at ±8 pp; otherwise every other cell would look almost white.
const CHANGE_CAP = 8;
const changeColour = d3.scaleLinear()
  .domain([-CHANGE_CAP, 0, CHANGE_CAP])
  .range(["#16796c", "#f4f7f6", "#c2621d"])
  .clamp(true);
const shareColour = d3.scaleSequential([0, 60], d3.interpolateRgb("#eef6f4", "#103544"));

export async function initE4() {
  const container = document.getElementById("e4-chart");
  let data;
  try {
    data = await loadCsv("data/E4_jurisdiction_road_user_share_change.csv", (d) => ({
      state: d["state or territory"],
      group: d["Road user group"],
      startShare: +d["Start+Sum(Road user share (%))"],
      endShare: +d["End+Sum(Road user share (%))"],
      change: +d["Share change (percentage points)"]
    }));
  } catch (error) {
    showError(container, error);
    return;
  }

  data.sort((a, b) => STATES.indexOf(a.state) - STATES.indexOf(b.state) || ROAD_USERS.indexOf(a.group) - ROAD_USERS.indexOf(b.group));
  const biggest = d3.greatest(data, (d) => Math.abs(d.change));
  const state = { measure: "change", selected: biggest };

  const colourOf = (d) => (state.measure === "change" ? changeColour(d.change) : shareColour(d.endShare));
  const labelOf = (d) => (state.measure === "change"
    ? `${d.change > 0 ? "+" : d.change < 0 ? "−" : ""}${d3.format(".1f")(Math.abs(d.change))}`
    : d3.format(".0f")(d.endShare));
  // Dark cells get white text so labels keep enough contrast.
  const textColour = (d) => (d3.lab(colourOf(d)).l < 55 ? "#ffffff" : "#152939");

  renderTable(document.getElementById("e4-table"), [
    { label: "Jurisdiction", value: (d) => d.state },
    { label: "Road user group", value: (d) => d.group },
    { label: "Period", value: (d) => `${startYear(d.state)}–2021` },
    { label: "Start share", value: (d) => format.pct(d.startShare) },
    { label: "2021 share", value: (d) => format.pct(d.endShare) },
    { label: "Change", value: (d) => format.pp(d.change) }
  ], data);

  function drawLegend() {
    const legend = d3.select("#e4-legend").html("");
    const stops = state.measure === "change"
      ? [-CHANGE_CAP, -4, 0, 4, CHANGE_CAP].map((v) => ({ colour: changeColour(v), label: v === 0 ? "0" : `${Math.abs(v) === CHANGE_CAP ? (v > 0 ? "≥" : "≤") : ""}${v > 0 ? "+" : "−"}${Math.abs(v)}` }))
      : [0, 15, 30, 45, 60].map((v) => ({ colour: shareColour(v), label: `${v}%` }));
    legend.append("span").text(state.measure === "change" ? "Share fell" : "Lower share");
    stops.forEach((s) => legend.append("span")
      .html(`<svg width="14" height="14"><rect width="14" height="14" rx="2" fill="${s.colour}" stroke="#c9d6d8"></rect></svg>${s.label}`));
    legend.append("span").text(state.measure === "change" ? "Share rose (percentage points)" : "Higher share");
  }

  function updateReadout() {
    const d = state.selected;
    setText("e4-figure", format.pp(d.change));
    setText("e4-readout",
      `${d.group} in ${d.state}: ${format.pct(d.startShare)} of hospitalisations in ${startYear(d.state)}, ${format.pct(d.endShare)} in 2021.` +
      (d.state === "ACT" || d.state === "NT" || d.state === "Tas" ? " Small jurisdiction, so shares can move a lot from year to year." : ""));
  }

  const redraw = responsive(container, (width) => {
    const narrow = width < 560;
    const margin = { top: narrow ? 40 : 32, right: 6, bottom: 6, left: narrow ? 88 : 128 };
    const cellHeight = 40;
    const height = margin.top + margin.bottom + cellHeight * STATES.length;
    const svg = svgFor(container, width, height)
      .attr("aria-label", `Heatmap of road user share ${state.measure === "change" ? "change in percentage points" : "in 2021"} by jurisdiction`);

    const x = d3.scaleBand().domain(ROAD_USERS).range([margin.left, width - margin.right]).padding(0.06);
    const y = d3.scaleBand().domain(STATES).range([margin.top, height - margin.bottom]).padding(0.06);

    svg.selectAll("*").remove();

    // Column headings (wrapped onto two lines on narrow screens).
    const short = { "Vehicle occupants": ["Vehicle", "occ."], Motorcyclists: ["Motor-", "cyclists"], Cyclists: ["Cyclists"], Pedestrians: ["Pedes-", "trians"] };
    svg.append("g").selectAll("text").data(ROAD_USERS).join("text")
      .attr("class", "category-label")
      .attr("x", (d) => x(d) + x.bandwidth() / 2)
      .attr("y", narrow ? 12 : margin.top - 10)
      .attr("text-anchor", "middle")
      .attr("font-weight", 600)
      .attr("font-size", narrow ? "11px" : null)
      .each(function (d) {
        const lines = narrow ? short[d] : [d];
        d3.select(this).selectAll("tspan").data(lines).join("tspan")
          .attr("x", x(d) + x.bandwidth() / 2)
          .attr("dy", (l, i) => (i === 0 ? 0 : "1.1em"))
          .text((l) => l);
      });

    // Row headings include each jurisdiction's comparison period.
    const rowLabels = svg.append("g").selectAll("text").data(STATES).join("text")
      .attr("class", "category-label")
      .attr("x", margin.left - 8)
      .attr("y", (d) => y(d) + y.bandwidth() / 2)
      .attr("text-anchor", "end");
    rowLabels.append("tspan").attr("font-weight", 600).attr("dy", narrow ? "-0.2em" : "0.35em").text((d) => d);
    rowLabels.append("tspan")
      .attr("x", narrow ? margin.left - 8 : null)
      .attr("dy", narrow ? "1.15em" : null)
      .attr("dx", narrow ? null : "0.4em")
      .attr("fill", "#6a7f84").attr("font-size", "11px")
      .text((d) => `${startYear(d)}–21`);

    const cells = svg.append("g").selectAll("rect").data(data).join("rect")
      .attr("x", (d) => x(d.group))
      .attr("y", (d) => y(d.state))
      .attr("width", x.bandwidth())
      .attr("height", y.bandwidth())
      .attr("rx", 4)
      .attr("fill", colourOf)
      .attr("stroke", (d) => (d === state.selected ? "#152939" : "none"))
      .attr("stroke-width", 2.5);

    interactiveMarks(cells, {
      labelFn: (d) => `${d.state}, ${d.group}: ${format.pct(d.startShare)} to ${format.pct(d.endShare)}, ${format.pp(d.change)}`,
      tipFn: (d) => `<strong>${d.state} · ${d.group}</strong>${startYear(d.state)}: ${format.pct(d.startShare)}<br>2021: ${format.pct(d.endShare)}<br>Change: ${format.pp(d.change)}`,
      onSelect: (d) => { state.selected = d; redraw(); updateReadout(); }
    });

    svg.append("g").selectAll("text").data(data).join("text")
      .attr("class", "cell-label")
      .attr("x", (d) => x(d.group) + x.bandwidth() / 2)
      .attr("y", (d) => y(d.state) + y.bandwidth() / 2)
      .attr("dy", "0.35em")
      .attr("text-anchor", "middle")
      .attr("fill", textColour)
      .text(labelOf);
  });

  makeToggle(document.getElementById("e4-toggle"), [
    { value: "change", label: "Change" },
    { value: "share", label: "2021 share" }
  ], "change", (value) => { state.measure = value; drawLegend(); redraw(); });

  drawLegend();
  updateReadout();
}
