// Q5 — Road user groups, 2011–2021, as two linked views.
// View 1: sorted horizontal bars of hospitalisations by road user group for the chosen year
// (or all of 2011–2021 combined). A thin mark on each bar shows that group's 2011 level,
// and the selected bar is annotated with its change since 2011.
// View 2: trend of every road user group from 2011 to 2021, with the selected group highlighted.
// Selecting a bar selects that group's line; selecting a line selects that group's bar.
//
// D3 draws both views: d3.rollups/d3.sum aggregate the CSV, scaleLinear/scaleBand position the bars,
// scaleLinear + d3.line build the trend, axes draw the grid, and data joins create the marks and labels.

import { loadCsv, showError, makeYearFilter, interactiveMarks, responsive, svgFor, format, PERIOD, YEARS, periodLabel, COLOURS } from "./utils.js";

const d3 = window.d3;

const OTHER = "Other or unknown";
const OTHER_LINE = "#c3d2d5";

export async function initQ5() {
  const container = document.getElementById("q5-chart");
  const trendContainer = document.getElementById("q5-trend");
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

  const countOf = (group, year) => rows.find((r) => r.group === group && r.year === year).count;
  // D3: d3.rollup totals all road user groups per year, used for each group's share.
  const yearTotals = d3.rollup(rows, (v) => d3.sum(v, (d) => d.count), (d) => d.year);
  const shareOf = (group, year) => (countOf(group, year) / yearTotals.get(year)) * 100;
  const growth = (group, year) => ((countOf(group, year) - countOf(group, 2011)) / countOf(group, 2011)) * 100;
  const groups = Array.from(new Set(rows.map((d) => d.group)));

  // Opens on 2021 (the year the commentary describes) with the fastest-growing group selected,
  // so the first view carries the main message.
  // D3: d3.greatest finds the road user group with the largest growth since 2011.
  const fastest = d3.greatest(groups.filter((g) => g !== OTHER), (g) => growth(g, 2021));
  const state = { year: 2021, selGroup: fastest };
  const showsChange = () => state.year !== PERIOD && state.year !== 2011;

  // Counts for the selected period, largest first, with "Other or unknown" kept last.
  function currentData() {
    const subset = state.year === PERIOD ? rows : rows.filter((d) => d.year === state.year);
    // D3: d3.rollups groups rows by road user and d3.sum adds up each group's hospitalisations.
    const data = d3.rollups(subset, (v) => d3.sum(v, (d) => d.count), (d) => d.group)
      .map(([group, count]) => ({ group, count, base: countOf(group, 2011) }));
    const total = d3.sum(data, (d) => d.count);
    data.forEach((d) => { d.share = (d.count / total) * 100; });
    return data.sort((a, b) => (a.group === OTHER) - (b.group === OTHER) || b.count - a.count);
  }

  // Every selection goes through here so both views stay in step.
  function select(group) {
    state.selGroup = group;
    redrawBars();
    redrawTrend();
    updateReadout();
  }

  // Legend for the 2011 marks, only shown when a later single year is selected.
  function drawLegend() {
    d3.select("#q5-legend").html(showsChange()
      ? `<span><svg width="14" height="14"><line x1="7" y1="0" x2="7" y2="14" stroke="${COLOURS.dark}" stroke-width="2.5"></line></svg>2011 level</span>`
      : "");
  }

  // One-line summary of the selected road user that follows the year buttons.
  function updateReadout() {
    const g = state.selGroup;
    const el = document.getElementById("q5-link-title");
    let text = `<strong>${g}:</strong> ${format.count(countOf(g, 2011))} in 2011 → ${format.count(countOf(g, 2021))} in 2021 ` +
      `(${format.signedPct(growth(g, 2021))}). Share of all cases: ${format.pct(shareOf(g, 2011))} → ${format.pct(shareOf(g, 2021))}.`;
    if (state.year !== PERIOD && state.year !== 2011 && state.year !== 2021) {
      text += ` In ${state.year}: ${format.count(countOf(g, state.year))} (${format.pct(shareOf(g, state.year))}).`;
    }
    el.innerHTML = text;
  }

  // ---------- View 1: bars ----------
  const redrawBars = responsive(container, (width) => {
    const data = currentData();
    const narrow = width < 520;
    const rowHeight = 46;
    const margin = { top: 8, right: narrow ? 104 : 128, bottom: 44, left: narrow ? 118 : 140 };
    const height = margin.top + margin.bottom + rowHeight * data.length;
    const svg = svgFor(container, width, height)
      .attr("aria-label", `Bar chart of hospitalisations by road user group, ${periodLabel(state.year)}. Selected: ${state.selGroup}.`);

    // D3: scales map values to pixels: linear for the counts (x), band for one row per road user (y).
    // The x domain also covers the 2011 marks so they always fit.
    const maxValue = d3.max(data, (d) => (showsChange() ? Math.max(d.count, d.base) : d.count));
    const x = d3.scaleLinear().domain([0, maxValue]).nice().range([margin.left, width - margin.right]);
    const y = d3.scaleBand().domain(data.map((d) => d.group)).range([margin.top, height - margin.bottom]).padding(0.28);

    svg.selectAll("*").remove();

    // D3: axisBottom with long ticks draws the vertical grid lines; the second axis draws the labels.
    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(narrow ? 2 : 5).tickSize(-(height - margin.top - margin.bottom)).tickFormat(""));
    svg.append("g").attr("class", "axis")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(narrow ? 2 : 5).tickFormat(d3.format("~s")));
    svg.append("text").attr("class", "axis-title")
      .attr("x", (margin.left + width - margin.right) / 2).attr("y", height - 6)
      .attr("text-anchor", "middle")
      .text(`Hospitalisations (${periodLabel(state.year)})`);

    // D3: data join: one text element per road user.
    svg.append("g").selectAll("text").data(data).join("text")
      .attr("class", "category-label")
      .attr("x", margin.left - 10)
      .attr("y", (d) => y(d.group) + y.bandwidth() / 2)
      .attr("dy", "0.35em")
      .attr("text-anchor", "end")
      .attr("font-weight", (d) => (d.group === state.selGroup ? 700 : 400))
      .text((d) => d.group);

    // D3: data join: one bar per road user, its width set by the x scale.
    const bars = svg.append("g").selectAll("rect").data(data).join("rect")
      .attr("x", x(0))
      .attr("y", (d) => y(d.group))
      .attr("height", y.bandwidth())
      .attr("width", (d) => x(d.count) - x(0))
      .attr("rx", 3)
      .attr("fill", (d) => (d.group === state.selGroup ? COLOURS.accent : COLOURS.primary));

    // 2011 reference marks: a thin dark line across each bar at that group's 2011 count.
    if (showsChange()) {
      svg.append("g").selectAll("line").data(data).join("line")
        .attr("x1", (d) => x(d.base)).attr("x2", (d) => x(d.base))
        .attr("y1", (d) => y(d.group) - 3).attr("y2", (d) => y(d.group) + y.bandwidth() + 3)
        .attr("stroke", COLOURS.dark).attr("stroke-width", 2.5)
        .attr("pointer-events", "none");
    }

    interactiveMarks(bars, {
      labelFn: (d) => `${d.group}: ${format.count(d.count)} hospitalisations, ${format.pct(d.share)} of ${periodLabel(state.year)}` +
        (showsChange() ? `, ${format.signedPct(growth(d.group, state.year))} since 2011` : "") + ". Select to show its trend.",
      tipFn: (d) => `<strong>${d.group}</strong>${format.count(d.count)} hospitalisations<br>${format.pct(d.share)} of ${periodLabel(state.year)} total` +
        (showsChange() ? `<br>2011: ${format.count(d.base)} (${format.signedPct(growth(d.group, state.year))})` : ""),
      onSelect: (d) => select(d.group)
    });

    // Value labels; the selected bar gets a second line with its change since 2011.
    const labels = svg.append("g").selectAll("text").data(data).join("text")
      .attr("class", "value-label")
      .attr("x", (d) => Math.max(x(d.count), showsChange() ? x(d.base) : 0) + 6)
      .attr("y", (d) => y(d.group) + y.bandwidth() / 2)
      .attr("dy", (d) => (showsChange() && d.group === state.selGroup ? "-0.25em" : "0.35em"));
    labels.append("tspan").text((d) => `${format.count(d.count)} · ${format.pct(d.share)}`);
    labels.filter((d) => showsChange() && d.group === state.selGroup)
      .append("tspan")
      .attr("class", "annotation-text")
      .attr("x", (d) => Math.max(x(d.count), x(d.base)) + 6)
      .attr("dy", "1.2em")
      .text((d) => `${format.signedPct(growth(d.group, state.year))} since 2011`);
  });

  // ---------- View 2: linked trend ----------
  const redrawTrend = responsive(trendContainer, (width) => {
    const narrow = width < 560;
    const height = narrow ? 220 : 250;
    const margin = { top: 14, right: narrow ? 92 : 118, bottom: 28, left: 44 };
    const svg = svgFor(trendContainer, width, height)
      .attr("aria-label", `Line chart of hospitalisations for each road user group, 2011 to 2021, with ${state.selGroup} highlighted.`);

    const series = groups.map((group) => ({ group, values: YEARS.map((year) => ({ year, count: countOf(group, year) })) }));

    // D3: trend scales (years → x, counts → y) and d3.line, which turns a series into an SVG path.
    const x = d3.scaleLinear().domain(d3.extent(YEARS)).range([margin.left, width - margin.right]);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (d) => d.count)]).nice().range([height - margin.bottom, margin.top]);
    const line = d3.line().x((d) => x(d.year)).y((d) => y(d.count));

    svg.selectAll("*").remove();

    // D3: axisLeft/axisBottom draw the grid and the axes.
    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).ticks(4).tickSize(-(width - margin.left - margin.right)).tickFormat(""));
    svg.append("g").attr("class", "axis")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(narrow ? 5 : 11).tickFormat(d3.format("d")));
    svg.append("g").attr("class", "axis")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).ticks(4).tickFormat(d3.format("~s")));

    // Linked year: a single year chosen in the year buttons is marked here as well.
    if (state.year !== PERIOD) {
      svg.append("line").attr("class", "focus-rule")
        .attr("x1", x(state.year)).attr("x2", x(state.year))
        .attr("y1", margin.top).attr("y2", height - margin.bottom);
    }

    // Other groups in light grey for context, the selected group on top in the accent colour.
    // D3: data join: one grey line per other road user group.
    svg.append("g").selectAll("path").data(series.filter((s) => s.group !== state.selGroup)).join("path")
      .attr("fill", "none").attr("stroke", OTHER_LINE).attr("stroke-width", 1.5)
      .attr("d", (s) => line(s.values));
    const chosen = series.find((s) => s.group === state.selGroup);
    svg.append("path")
      .attr("fill", "none").attr("stroke", COLOURS.accent).attr("stroke-width", 3.5)
      .attr("d", line(chosen.values));

    // Start, end and linked-year points with their values.
    const points = [chosen.values[0], chosen.values[chosen.values.length - 1]];
    if (state.year !== PERIOD && state.year !== 2011 && state.year !== 2021) points.push(chosen.values.find((d) => d.year === state.year));
    svg.append("g").selectAll("circle").data(points).join("circle")
      .attr("cx", (d) => x(d.year)).attr("cy", (d) => y(d.count)).attr("r", 4.5)
      .attr("fill", COLOURS.accent).attr("stroke", "#fff").attr("stroke-width", 1.5);
    svg.append("text").attr("class", "annotation-text")
      .attr("x", x(2011) + 6).attr("y", y(chosen.values[0].count) - 8)
      .text(format.count(chosen.values[0].count));

    // Direct label at the right end of the selected line: group name and change since 2011.
    const end = chosen.values[chosen.values.length - 1];
    const endLabel = svg.append("text").attr("class", "category-label")
      .attr("x", width - margin.right + 8).attr("y", y(end.count)).attr("dy", "-0.2em")
      .attr("font-weight", 700).style("fill", COLOURS.accent);
    endLabel.append("tspan").text(narrow ? state.selGroup.split(" ")[0] : state.selGroup);
    endLabel.append("tspan").attr("x", width - margin.right + 8).attr("dy", "1.15em")
      .attr("font-weight", 600).text(`${format.count(end.count)} (${format.signedPct(growth(state.selGroup, 2021))})`);

    // Wide invisible strokes over every line: hover to identify, click to select that group.
    // D3: data join: wide invisible lines that make each group's line easy to hover and click.
    const hits = svg.append("g").selectAll("path").data(series).join("path")
      .attr("fill", "none").attr("stroke", "transparent").attr("stroke-width", 12)
      .attr("d", (s) => line(s.values));
    interactiveMarks(hits, {
      labelFn: (s) => `${s.group}: ${format.count(s.values[0].count)} in 2011, ${format.count(s.values[s.values.length - 1].count)} in 2021. Select to highlight.`,
      tipFn: (s) => `<strong>${s.group}</strong>2011: ${format.count(s.values[0].count)}<br>2021: ${format.count(s.values[s.values.length - 1].count)} (${format.signedPct(growth(s.group, 2021))})`,
      onSelect: (s) => select(s.group)
    });
  });

  makeYearFilter(document.getElementById("road-users-year-filter"), state.year, (value) => {
    state.year = value;
    drawLegend();
    redrawBars();
    redrawTrend();
    updateReadout();
  });

  drawLegend();
  updateReadout();
}
