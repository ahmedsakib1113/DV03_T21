// E4 — Road-user mix by state and territory, as two cross-linked views.
// AI-assisted (Claude): the linked-view logic in this file (row/column selection,
// crosshair highlighting and the trend chart) was generated with Claude and reviewed by the team.
//
// View 1 — heatmap of jurisdiction × road user group. The "2011–2021" button shows the change in
// share over each jurisdiction's comparable period (diverging teal–orange, colour-blind safe);
// a single year shows that year's shares (sequential teal).
// View 2 — trend chart for the selected road user: one line per jurisdiction, the selected
// jurisdiction highlighted against the national share.
// Selecting a state (row label), a road user (column label) or a cell updates both views;
// selecting a line in the trend chart selects that state in the heatmap.
//
// D3 draws both linked views: scaleBand + data joins build the heatmap, scaleLinear + d3.line + axes
// build the trend chart, and d3.rollup / d3.greatest / d3.extent summarise the CSV data.

import { loadCsv, showError, makeYearFilter, interactiveMarks, responsive, svgFor, format, PERIOD, YEARS, COLOURS } from "./utils.js";

const d3 = window.d3;

const STATES = ["NSW", "Vic", "Qld", "SA", "WA", "Tas", "NT", "ACT"];
const ROAD_USERS = ["Vehicle occupants", "Motorcyclists", "Cyclists", "Pedestrians"];
// Comparable reporting periods differ because of admission-rule changes (BITRE data dictionary).
const START_YEAR = { NSW: 2017, Vic: 2012 };
const startYear = (state) => START_YEAR[state] || 2011;

// The ACT cyclist change (+17 pp) is far larger than the rest, so the colour scale
// is capped at ±8 pp; otherwise every other cell would look almost white.
const CHANGE_CAP = 8;
// D3: colour scales: diverging teal–orange for change, sequential teal for one year's shares.
const changeColour = d3.scaleLinear()
  .domain([-CHANGE_CAP, 0, CHANGE_CAP])
  .range([COLOURS.primary, COLOURS.neutral, COLOURS.accent])
  .clamp(true);
const shareColour = d3.scaleSequential([0, 60], d3.interpolateRgb(COLOURS.light, COLOURS.dark));

const OTHER_LINE = "#c3d2d5";
const NATIONAL_LINE = "#546a72";

export async function initE4() {
  const container = document.getElementById("e4-chart");
  const trendContainer = document.getElementById("e4-trend");
  let rows;
  let nationalRows;
  try {
    [rows, nationalRows] = await Promise.all([
      loadCsv("data/state_road_user_shares_2011_2021.csv", (d) => ({
        state: d.State,
        year: +d.Year,
        group: d["Road user group"],
        share: +d["Share (%)"]
      })),
      loadCsv("data/road_user_hospitalisations_2011_2021.csv", (d) => ({
        year: +d.Year,
        group: d["Road user group"],
        count: +d.Hospitalisations
      }))
    ]);
  } catch (error) {
    showError(container, error);
    return;
  }

  const shareOf = (st, group, year) => rows.find((r) => r.state === st && r.group === group && r.year === year).share;

  // National share of each road user per year = group count ÷ sum of the five national groups.
  // D3: d3.rollup totals the national road-user counts per year.
  const nationalTotals = d3.rollup(nationalRows, (v) => d3.sum(v, (d) => d.count), (d) => d.year);
  const nationalShare = (group, year) => {
    const row = nationalRows.find((r) => r.group === group && r.year === year);
    return (row.count / nationalTotals.get(year)) * 100;
  };

  // One cell per jurisdiction and road user: start share, 2021 share and the change between them.
  const changes = STATES.flatMap((st) => ROAD_USERS.map((group) => {
    const startShare = shareOf(st, group, startYear(st));
    const endShare = shareOf(st, group, 2021);
    return { state: st, group, startShare, endShare, change: endShare - startShare };
  }));

  // Start on the largest change so the first view carries the main message.
  // D3: d3.greatest finds the cell with the largest change.
  const biggest = d3.greatest(changes, (d) => Math.abs(d.change));
  const state = { year: PERIOD, selState: biggest.state, selGroup: biggest.group };
  const isChange = () => state.year === PERIOD;
  const currentData = () => (isChange() ? changes : rows.filter((r) => r.year === state.year));

  const colourOf = (d) => (isChange() ? changeColour(d.change) : shareColour(d.share));
  const labelOf = (d) => (isChange()
    ? `${d.change > 0 ? "+" : d.change < 0 ? "−" : ""}${d3.format(".1f")(Math.abs(d.change))}`
    : d3.format(".0f")(d.share));
  // Dark cells get white text so labels keep enough contrast.
  const textColour = (d) => (d3.lab(colourOf(d)).l < 55 ? "#ffffff" : "#152939");
  const inCrosshair = (d) => d.state === state.selState || d.group === state.selGroup;
  const isSelectedCell = (d) => d.state === state.selState && d.group === state.selGroup;

  // Every selection goes through here so both views always stay in step.
  function select({ st = state.selState, group = state.selGroup }) {
    state.selState = st;
    state.selGroup = group;
    redrawHeatmap();
    redrawTrend();
    updateReadout();
  }

  function drawLegend() {
    const legend = d3.select("#e4-legend").html("");
    const stops = isChange()
      ? [-CHANGE_CAP, -4, 0, 4, CHANGE_CAP].map((v) => ({ colour: changeColour(v), label: v === 0 ? "0" : `${Math.abs(v) === CHANGE_CAP ? (v > 0 ? "≥" : "≤") : ""}${v > 0 ? "+" : "−"}${Math.abs(v)}` }))
      : [0, 15, 30, 45, 60].map((v) => ({ colour: shareColour(v), label: `${v}%` }));
    legend.append("span").text(isChange() ? "Share fell" : "Lower share");
    stops.forEach((s) => legend.append("span")
      .html(`<svg width="14" height="14"><rect width="14" height="14" rx="2" fill="${s.colour}" stroke="#c9d6d8"></rect></svg>${s.label}`));
    legend.append("span").text(isChange() ? "Share rose (percentage points)" : `Higher share of ${state.year} cases`);
  }

  // One-line summary of the selected state × road user, compared with Australia.
  // 2011–2021 mode describes the change over the comparable period; a single year describes that year.
  function updateReadout() {
    const cell = changes.find((d) => d.state === state.selState && d.group === state.selGroup);
    const el = document.getElementById("e4-link-title");
    let text;
    if (isChange()) {
      const from = startYear(cell.state);
      const nationalChange = nationalShare(cell.group, 2021) - nationalShare(cell.group, from);
      text = `<strong>${cell.group} in ${cell.state}:</strong> ${format.pct(cell.startShare)} in ${from} → ${format.pct(cell.endShare)} in 2021 ` +
        `(${format.pp(cell.change)}). Australia over the same years: ${format.pp(nationalChange)}.`;
    } else {
      const share = shareOf(cell.state, cell.group, state.year);
      text = `<strong>${cell.group} in ${cell.state}, ${state.year}:</strong> ${format.pct(share)} of hospitalisations. ` +
        `Australia: ${format.pct(nationalShare(cell.group, state.year))}.` +
        (state.year < startYear(cell.state) ? ` <span class="e4-note">Before ${cell.state}'s ${startYear(cell.state)} admission rule change, so not directly comparable with later years.</span>` : "");
    }
    if (["ACT", "NT", "Tas"].includes(cell.state)) text += " <span class=\"e4-note\">Small jurisdiction: shares can move a lot from year to year.</span>";
    el.innerHTML = text;
  }

  // ---------- View 1: heatmap ----------
  const redrawHeatmap = responsive(container, (width) => {
    const narrow = width < 560;
    const margin = { top: narrow ? 40 : 32, right: 6, bottom: 6, left: narrow ? 88 : 128 };
    const cellHeight = 40;
    const height = margin.top + margin.bottom + cellHeight * STATES.length;
    const svg = svgFor(container, width, height)
      .attr("aria-label", `Heatmap of road user share ${isChange() ? "change in percentage points" : `in ${state.year}`} by jurisdiction. Selected: ${state.selGroup} in ${state.selState}.`);

    // D3: band scales give one column per road user and one row per jurisdiction.
    const x = d3.scaleBand().domain(ROAD_USERS).range([margin.left, width - margin.right]).padding(0.06);
    const y = d3.scaleBand().domain(STATES).range([margin.top, height - margin.bottom]).padding(0.06);

    svg.selectAll("*").remove();

    // Column headings are buttons: choosing one selects that road user in both views.
    const short = { "Vehicle occupants": ["Vehicle", "occ."], Motorcyclists: ["Motor-", "cyclists"], Cyclists: ["Cyclists"], Pedestrians: ["Pedes-", "trians"] };
    // D3: data join: clickable column headings, one per road user.
    const colHeads = svg.append("g").selectAll("g").data(ROAD_USERS).join("g").attr("class", "e4-head");
    colHeads.append("rect")
      .attr("x", (d) => x(d)).attr("y", 0)
      .attr("width", x.bandwidth()).attr("height", margin.top - 4)
      .attr("rx", 4)
      .attr("fill", (d) => (d === state.selGroup ? "#e3efed" : "transparent"));
    colHeads.append("text")
      .attr("class", "category-label")
      .attr("x", (d) => x(d) + x.bandwidth() / 2)
      .attr("y", narrow ? 12 : margin.top - 12)
      .attr("text-anchor", "middle")
      .attr("font-weight", (d) => (d === state.selGroup ? 800 : 600))
      .attr("font-size", narrow ? "11px" : null)
      .each(function (d) {
        const lines = narrow ? short[d] : [d];
        d3.select(this).selectAll("tspan").data(lines).join("tspan")
          .attr("x", x(d) + x.bandwidth() / 2)
          .attr("dy", (l, i) => (i === 0 ? 0 : "1.1em"))
          .text((l) => l);
      });
    interactiveMarks(colHeads, {
      labelFn: (d) => `Show ${d} in every state`,
      tipFn: (d) => `<strong>${d}</strong>Show this road user in every state`,
      onSelect: (d) => select({ group: d })
    });

    // Row headings are buttons too, and show each jurisdiction's comparison period.
    // D3: data join: clickable row headings, one per jurisdiction.
    const rowHeads = svg.append("g").selectAll("g").data(STATES).join("g").attr("class", "e4-head");
    rowHeads.append("rect")
      .attr("x", 2).attr("y", (d) => y(d))
      .attr("width", margin.left - 6).attr("height", y.bandwidth())
      .attr("rx", 4)
      .attr("fill", (d) => (d === state.selState ? "#e3efed" : "transparent"));
    const rowLabels = rowHeads.append("text")
      .attr("class", "category-label")
      .attr("x", margin.left - 8)
      .attr("y", (d) => y(d) + y.bandwidth() / 2)
      .attr("text-anchor", "end");
    rowLabels.append("tspan").attr("font-weight", (d) => (d === state.selState ? 800 : 600)).attr("dy", narrow ? "-0.2em" : "0.35em").text((d) => d);
    rowLabels.append("tspan")
      .attr("x", narrow ? margin.left - 8 : null)
      .attr("dy", narrow ? "1.15em" : null)
      .attr("dx", narrow ? null : "0.4em")
      .attr("fill", "#6a7f84").attr("font-size", "11px")
      .text((d) => (isChange() ? `${startYear(d)}–21` : ""));
    interactiveMarks(rowHeads, {
      labelFn: (d) => `Select ${d}`,
      tipFn: (d) => `<strong>${d}</strong>Highlight this jurisdiction in the trend`,
      onSelect: (d) => select({ st: d })
    });

    const data = currentData();
    // Crosshair: the selected row and column stay at full strength, the rest fade back.
    // D3: data join: one heatmap cell per jurisdiction × road user.
    const cells = svg.append("g").selectAll("rect").data(data).join("rect")
      .attr("x", (d) => x(d.group))
      .attr("y", (d) => y(d.state))
      .attr("width", x.bandwidth())
      .attr("height", y.bandwidth())
      .attr("rx", 4)
      .attr("fill", colourOf)
      .attr("opacity", (d) => (inCrosshair(d) ? 1 : 0.45))
      .attr("stroke", (d) => (isSelectedCell(d) ? "#152939" : "none"))
      .attr("stroke-width", 2.5);

    interactiveMarks(cells, {
      labelFn: (d) => (isChange()
        ? `${d.state}, ${d.group}: ${format.pct(d.startShare)} to ${format.pct(d.endShare)}, ${format.pp(d.change)}`
        : `${d.state}, ${d.group}: ${format.pct(d.share)} of ${d.year} hospitalisations`),
      tipFn: (d) => (isChange()
        ? `<strong>${d.state} · ${d.group}</strong>${startYear(d.state)}: ${format.pct(d.startShare)}<br>2021: ${format.pct(d.endShare)}<br>Change: ${format.pp(d.change)}`
        : `<strong>${d.state} · ${d.group}</strong>${d.year}: ${format.pct(d.share)} of hospitalisations`),
      onSelect: (d) => select({ st: d.state, group: d.group })
    });

    svg.append("g").selectAll("text").data(data).join("text")
      .attr("class", "cell-label")
      .attr("x", (d) => x(d.group) + x.bandwidth() / 2)
      .attr("y", (d) => y(d.state) + y.bandwidth() / 2)
      .attr("dy", "0.35em")
      .attr("text-anchor", "middle")
      // Faded cells are pale, so their labels switch to dark text to keep enough contrast.
      .attr("fill", (d) => (inCrosshair(d) ? textColour(d) : "#3f5560"))
      .text(labelOf);
  });

  // ---------- View 2: linked trend chart ----------
  const redrawTrend = responsive(trendContainer, (width) => {
    const narrow = width < 560;
    const height = narrow ? 230 : 260;
    const margin = { top: 14, right: narrow ? 74 : 96, bottom: 28, left: 40 };
    const svg = svgFor(trendContainer, width, height)
      .attr("aria-label", `Line chart of the ${state.selGroup} share of hospitalisations in each jurisdiction, 2011 to 2021, with ${state.selState} highlighted against Australia.`);

    const series = STATES.map((st) => ({
      state: st,
      values: YEARS.map((year) => ({ year, share: shareOf(st, state.selGroup, year) }))
    }));
    const national = YEARS.map((year) => ({ year, share: nationalShare(state.selGroup, year) }));
    const maxShare = d3.max([...series.flatMap((s) => s.values), ...national], (d) => d.share);

    // D3: trend chart scales (years → x, share → y) and d3.line, which turns a series into an SVG path.
    const x = d3.scaleLinear().domain(d3.extent(YEARS)).range([margin.left, width - margin.right]);
    const y = d3.scaleLinear().domain([0, maxShare * 1.08]).nice().range([height - margin.bottom, margin.top]);
    const line = d3.line().x((d) => x(d.year)).y((d) => y(d.share));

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
      .call(d3.axisLeft(y).ticks(4).tickFormat((v) => `${v}%`));

    // Linked year: a single year chosen in the year buttons is marked here as well.
    if (!isChange()) {
      svg.append("line").attr("class", "focus-rule")
        .attr("x1", x(state.year)).attr("x2", x(state.year))
        .attr("y1", margin.top).attr("y2", height - margin.bottom);
    }

    // Other jurisdictions in light grey for context.
    const others = series.filter((s) => s.state !== state.selState);
    // D3: data join: one grey line per other jurisdiction.
    svg.append("g").selectAll("path").data(others).join("path")
      .attr("fill", "none").attr("stroke", OTHER_LINE).attr("stroke-width", 1.5)
      .attr("d", (s) => line(s.values));

    // National reference line.
    svg.append("path")
      .attr("fill", "none").attr("stroke", NATIONAL_LINE).attr("stroke-width", 2).attr("stroke-dasharray", "6 4")
      .attr("d", line(national));

    // Selected jurisdiction: years before its comparable period are faded and dashed.
    const chosen = series.find((s) => s.state === state.selState);
    const from = startYear(state.selState);
    const before = chosen.values.filter((d) => d.year <= from);
    const after = chosen.values.filter((d) => d.year >= from);
    if (before.length > 1) {
      svg.append("path")
        .attr("fill", "none").attr("stroke", COLOURS.dark).attr("stroke-width", 2.5)
        .attr("stroke-dasharray", "2 4").attr("opacity", 0.45)
        .attr("d", line(before));
      svg.append("line")
        .attr("x1", x(from)).attr("x2", x(from))
        .attr("y1", margin.top).attr("y2", height - margin.bottom)
        .attr("stroke", COLOURS.accent).attr("stroke-dasharray", "3 3");
      svg.append("text").attr("class", "annotation-text")
        .attr("x", x(from) + 4).attr("y", margin.top + 10)
        .text(`${state.selState} rules change`);
    }
    svg.append("path")
      .attr("fill", "none").attr("stroke", COLOURS.dark).attr("stroke-width", 3.5)
      .attr("d", line(after));

    // Start and 2021 points match the two values behind the heatmap cell.
    const ends = [after[0], after[after.length - 1]];
    svg.append("g").selectAll("circle").data(ends).join("circle")
      .attr("cx", (d) => x(d.year)).attr("cy", (d) => y(d.share)).attr("r", 4.5)
      .attr("fill", COLOURS.dark).attr("stroke", "#fff").attr("stroke-width", 1.5);

    // Linked year: points on the selected state and the national line for the chosen year.
    if (!isChange()) {
      const marks = [
        { share: shareOf(state.selState, state.selGroup, state.year), colour: COLOURS.dark },
        { share: nationalShare(state.selGroup, state.year), colour: NATIONAL_LINE }
      ];
      svg.append("g").selectAll("circle").data(marks).join("circle")
        .attr("cx", x(state.year)).attr("cy", (d) => y(d.share)).attr("r", 5)
        .attr("fill", (d) => d.colour).attr("stroke", "#fff").attr("stroke-width", 1.5);
    }

    // Direct labels at the right end, nudged apart so they never overlap.
    const labels = [
      { text: state.selState, y: y(chosen.values[chosen.values.length - 1].share), colour: COLOURS.dark, weight: 800 },
      { text: "Australia", y: y(national[national.length - 1].share), colour: NATIONAL_LINE, weight: 600 }
    ].sort((a, b) => a.y - b.y);
    if (labels[1].y - labels[0].y < 14) labels[1].y = labels[0].y + 14;
    svg.append("g").selectAll("text").data(labels).join("text")
      .attr("class", "category-label")
      .attr("x", width - margin.right + 8).attr("y", (d) => d.y).attr("dy", "0.35em")
      .attr("font-weight", (d) => d.weight)
      .style("fill", (d) => d.colour)
      .text((d) => d.text);

    // Wide invisible strokes over every state line: hover to identify, click to select it in the heatmap.
    // D3: data join: wide invisible lines that make each state's line easy to hover and click.
    const hits = svg.append("g").selectAll("path").data(series).join("path")
      .attr("fill", "none").attr("stroke", "transparent").attr("stroke-width", 12)
      .attr("d", (s) => line(s.values));
    interactiveMarks(hits, {
      labelFn: (s) => `${s.state}: ${state.selGroup} share ${format.pct(s.values[0].share)} in 2011, ${format.pct(s.values[s.values.length - 1].share)} in 2021. Select to highlight.`,
      tipFn: (s) => `<strong>${s.state} · ${state.selGroup}</strong>2011: ${format.pct(s.values[0].share)}<br>2021: ${format.pct(s.values[s.values.length - 1].share)}`,
      onSelect: (s) => select({ st: s.state })
    });
  });

  makeYearFilter(document.getElementById("e4-year-filter"), state.year, (value) => {
    state.year = value;
    drawLegend();
    redrawHeatmap();
    redrawTrend();
    updateReadout();
  });

  drawLegend();
  updateReadout();
}
