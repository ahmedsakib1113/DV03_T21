// Q5 — Road user groups, 2011–2021.
// Sorted horizontal bars of hospitalisations by road user group for the chosen year
// (or all of 2011–2021 combined). Each label shows the count and the share of that period.
//
// D3 draws this chart: d3.rollups/d3.sum aggregate the CSV, scaleLinear/scaleBand position the bars,
// axisBottom draws the axis and grid, and data joins (selectAll + data + join) create the bars and labels.

import { loadCsv, showError, makeYearFilter, interactiveMarks, responsive, svgFor, format, PERIOD, periodLabel, COLOURS } from "./utils.js";

const d3 = window.d3;

export async function initQ5() {
  const container = document.getElementById("q5-chart");
  let rows;
  try {
    rows = await loadCsv("data/road_user_hospitalisations_2011_2021.csv", (d) => ({
      year: +d.Year,
      group: d["Road user group"],
      count: +d.Hospitalisations
    }));
  } catch (error) {
    showError(container, error);
    return;
  }

  // Yibo's commentary describes 2021, so the chart opens on 2021.
  const state = { year: 2021, highlighted: null };

  // Counts for the selected period, largest first, with "Other or unknown" kept last.
  function currentData() {
    const subset = state.year === PERIOD ? rows : rows.filter((d) => d.year === state.year);
    // D3: d3.rollups groups rows by road user and d3.sum adds up each group's hospitalisations.
    const data = d3.rollups(subset, (v) => d3.sum(v, (d) => d.count), (d) => d.group)
      .map(([group, count]) => ({ group, count }));
    const total = d3.sum(data, (d) => d.count);
    data.forEach((d) => { d.share = (d.count / total) * 100; });
    return data.sort((a, b) => (a.group === "Other or unknown") - (b.group === "Other or unknown") || b.count - a.count);
  }

  const redraw = responsive(container, (width) => {
    const data = currentData();
    const rowHeight = 46;
    const margin = { top: 8, right: width < 520 ? 96 : 120, bottom: 30, left: width < 520 ? 118 : 140 };
    const height = margin.top + margin.bottom + rowHeight * data.length;
    const svg = svgFor(container, width, height)
      .attr("aria-label", `Bar chart of hospitalisations by road user group, ${periodLabel(state.year)}`);

    // D3: scales map values to pixels: linear for the counts (x), band for one row per road user (y).
    const x = d3.scaleLinear().domain([0, d3.max(data, (d) => d.count)]).nice().range([margin.left, width - margin.right]);
    const y = d3.scaleBand().domain(data.map((d) => d.group)).range([margin.top, height - margin.bottom]).padding(0.28);

    svg.selectAll("*").remove();

    // D3: axisBottom with long ticks draws the vertical grid lines; the second axis draws the labels.
    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(width < 520 ? 3 : 5).tickSize(-(height - margin.top - margin.bottom)).tickFormat(""));
    svg.append("g").attr("class", "axis")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(width < 520 ? 3 : 5).tickFormat(d3.format("~s")));

    // D3: data join: one text element per road user.
    svg.append("g").selectAll("text").data(data).join("text")
      .attr("class", "category-label")
      .attr("x", margin.left - 10)
      .attr("y", (d) => y(d.group) + y.bandwidth() / 2)
      .attr("dy", "0.35em")
      .attr("text-anchor", "end")
      .text((d) => d.group);

    // D3: data join: one bar per road user, its width set by the x scale.
    const bars = svg.append("g").selectAll("rect").data(data).join("rect")
      .attr("x", x(0))
      .attr("y", (d) => y(d.group))
      .attr("height", y.bandwidth())
      .attr("width", (d) => x(d.count) - x(0))
      .attr("rx", 3)
      .attr("fill", (d) => (d.group === state.highlighted ? COLOURS.accent : COLOURS.primary));

    interactiveMarks(bars, {
      labelFn: (d) => `${d.group}: ${format.count(d.count)} hospitalisations, ${format.pct(d.share)} of ${periodLabel(state.year)}`,
      tipFn: (d) => `<strong>${d.group}</strong>${format.count(d.count)} hospitalisations<br>${format.pct(d.share)} of ${periodLabel(state.year)} total`,
      onSelect: (d) => { state.highlighted = state.highlighted === d.group ? null : d.group; redraw(); }
    });

    // D3: data join: one text element per road user.
    svg.append("g").selectAll("text").data(data).join("text")
      .attr("class", "value-label")
      .attr("x", (d) => x(d.count) + 6)
      .attr("y", (d) => y(d.group) + y.bandwidth() / 2)
      .attr("dy", "0.35em")
      .text((d) => `${format.count(d.count)} · ${format.pct(d.share)}`);
  });

  makeYearFilter(document.getElementById("road-users-year-filter"), state.year, (value) => { state.year = value; redraw(); });
}
