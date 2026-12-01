// E5 — First Nations hospitalisations: road-user mix and remoteness, 2011–2021.
// Multi-line chart of shares with direct line labels. Hovering or selecting a year
// shows every series for that year.

import { loadCsv, showError, makeToggle, interactiveMarks, responsive, svgFor, renderTable, setText, format } from "./utils.js";

const d3 = window.d3;

// Shorter display names for the BITRE road user categories.
const ROAD_NAMES = {
  "Car driver, passenger or unknown position": "Car occupants",
  Motorcyclist: "Motorcyclists",
  "Pedal cyclist": "Cyclists",
  Pedestrian: "Pedestrians"
};
// Okabe–Ito colours: distinguishable with common types of colour blindness.
const COLOURS = ["#0072B2", "#E69F00", "#009E73", "#CC79A7"];

const VIEWS = {
  road: {
    caption: "Share of First Nations hospitalisations by road user, 2011–2021 (four consistently published groups).",
    note: "Some smaller road user groups are suppressed (n.p.) in the source, so shares are calculated among these four groups only.",
    focus: "Motorcyclists"
  },
  remote: {
    caption: "Share of First Nations hospitalisations by remoteness of residence, 2011–2021.",
    note: "Remoteness is where the injured person lives, not where the crash happened.",
    focus: "Remote"
  }
};

export async function initE5() {
  const container = document.getElementById("e5-chart");
  let series;
  try {
    const [roadRows, remoteRows] = await Promise.all([
      loadCsv("data/E5a_first_nations_road_user_shares.csv", (d) => ({
        year: +d["Calendar year"], key: ROAD_NAMES[d["Road user"]] || d["Road user"], share: +d["Road user share (%)"], count: +d["Sum(Hospitalisations)"]
      })),
      loadCsv("data/E5b_first_nations_remoteness_shares.csv", (d) => ({
        year: +d["Calendar year"], key: d["ABS remoteness area"], share: +d["Remoteness share (%)"], count: +d["Sum(Hospitalisations)"]
      }))
    ]);
    // Group rows into one series per category, ordered by their 2021 share.
    const toSeries = (rows) => d3.groups(rows, (d) => d.key)
      .map(([key, values]) => ({ key, values: values.sort((a, b) => a.year - b.year) }))
      .sort((a, b) => b.values[b.values.length - 1].share - a.values[a.values.length - 1].share);
    series = { road: toSeries(roadRows), remote: toSeries(remoteRows) };
  } catch (error) {
    showError(container, error);
    return;
  }

  const years = series.road[0].values.map((d) => d.year);
  const state = { view: "road", year: years[years.length - 1] };
  const colour = () => d3.scaleOrdinal(series[state.view].map((s) => s.key), COLOURS);

  function updateTable() {
    const current = series[state.view];
    renderTable(document.getElementById("e5-table"), [
      { label: "Year", value: (year) => year },
      ...current.map((s) => ({ label: s.key, value: (year) => format.pct(s.values.find((v) => v.year === year).share) }))
    ], years);
  }

  function updateText() {
    const view = VIEWS[state.view];
    setText("e5-caption", view.caption);
    setText("e5-note", view.note);
    const focus = series[state.view].find((s) => s.key === view.focus);
    const start = focus.values[0];
    const now = focus.values.find((v) => v.year === state.year);
    setText("e5-figure", format.pct(now.share));
    const others = series[state.view]
      .filter((s) => s.key !== view.focus)
      .map((s) => `${s.key.toLowerCase()} ${format.pct(s.values.find((v) => v.year === state.year).share)}`)
      .join(", ");
    setText("e5-readout",
      `of First Nations hospitalisations in ${state.year} were ${state.view === "road" ? "motorcyclists" : "people living in remote areas"} ` +
      `(${format.pct(start.share)} in 2011). Other groups that year: ${others}.`);
  }

  const redraw = responsive(container, (width) => {
    const current = series[state.view];
    const colourOf = colour();
    const height = Math.max(280, Math.min(400, width * 0.5));
    const margin = { top: 16, right: width < 520 ? 92 : 118, bottom: 32, left: 44 };
    const svg = svgFor(container, width, height)
      .attr("aria-label", `Line chart of First Nations hospitalisation shares by ${state.view === "road" ? "road user" : "remoteness"}, 2011 to 2021`);

    const x = d3.scaleLinear().domain(d3.extent(years)).range([margin.left, width - margin.right]);
    const maxShare = d3.max(current, (s) => d3.max(s.values, (v) => v.share));
    const y = d3.scaleLinear().domain([0, maxShare * 1.1]).nice().range([height - margin.bottom, margin.top]);

    svg.selectAll("*").remove();

    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).ticks(5).tickSize(-(width - margin.left - margin.right)).tickFormat(""));
    svg.append("g").attr("class", "axis")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(width < 520 ? 5 : 11).tickFormat(d3.format("d")));
    svg.append("g").attr("class", "axis")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).ticks(5).tickFormat((v) => `${v}%`));

    // Selected-year rule sits behind the lines.
    svg.append("line").attr("class", "focus-rule")
      .attr("x1", x(state.year)).attr("x2", x(state.year))
      .attr("y1", margin.top).attr("y2", height - margin.bottom);

    const line = d3.line().x((d) => x(d.year)).y((d) => y(d.share));
    svg.append("g").selectAll("path").data(current).join("path")
      .attr("class", "series-line")
      .attr("stroke", (s) => colourOf(s.key))
      .attr("stroke-width", (s) => (s.key === VIEWS[state.view].focus ? 3.5 : 2.2))
      .attr("d", (s) => line(s.values));

    // Points for the selected year.
    svg.append("g").selectAll("circle").data(current).join("circle")
      .attr("cx", x(state.year))
      .attr("cy", (s) => y(s.values.find((v) => v.year === state.year).share))
      .attr("r", 5)
      .attr("fill", (s) => colourOf(s.key))
      .attr("stroke", "#fff").attr("stroke-width", 1.5);

    // Direct labels at the line ends; nudged apart so close lines do not overlap.
    const labels = current.map((s) => ({ key: s.key, y: y(s.values[s.values.length - 1].share) }))
      .sort((a, b) => a.y - b.y);
    for (let i = 1; i < labels.length; i += 1) {
      labels[i].y = Math.max(labels[i].y, labels[i - 1].y + 15);
    }
    svg.append("g").selectAll("text").data(labels).join("text")
      .attr("class", "category-label")
      .attr("x", width - margin.right + 8).attr("y", (d) => d.y).attr("dy", "0.35em")
      .style("fill", (d) => colourOf(d.key)).attr("font-weight", 700)
      .text((d) => d.key);

    // One invisible column per year handles hover, click and keyboard focus.
    const step = x(years[1]) - x(years[0]);
    const columns = svg.append("g").selectAll("rect").data(years).join("rect")
      .attr("x", (year) => x(year) - step / 2)
      .attr("y", margin.top)
      .attr("width", step)
      .attr("height", height - margin.top - margin.bottom)
      .attr("fill", "transparent");

    interactiveMarks(columns, {
      labelFn: (year) => `${year}: ${current.map((s) => `${s.key} ${format.pct(s.values.find((v) => v.year === year).share)}`).join(", ")}`,
      tipFn: (year) => `<strong>${year}</strong>${current
        .map((s) => `<span style="color:${colourOf(s.key)}">●</span> ${s.key}: ${format.pct(s.values.find((v) => v.year === year).share)}`)
        .join("<br>")}`,
      onSelect: (year) => { state.year = year; redraw(); updateText(); }
    });
  });

  makeToggle(document.getElementById("e5-toggle"), [
    { value: "road", label: "Road users" },
    { value: "remote", label: "Remoteness" }
  ], "road", (value) => { state.view = value; updateTable(); redraw(); updateText(); });

  updateTable();
  updateText();
}
