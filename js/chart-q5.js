// Q5 — Road user group composition, 2021.
// Horizontal bars (sorted, common zero baseline) that switch between counts and
// each group's share of all 2021 hospitalisations.

import { loadCsv, showError, makeToggle, interactiveMarks, responsive, svgFor, renderTable, setText, format } from "./utils.js";

const d3 = window.d3;

const RANK_WORDS = ["largest", "second-largest", "third-largest", "fourth-largest", "fifth-largest"];

export async function initQ5() {
  const container = document.getElementById("q5-chart");
  let data;
  try {
    data = await loadCsv("data/Q5_road_user_group_hospitalisations_2021.csv", (d) => ({
      group: d["Road user group"],
      count: +d["Sum(Hospitalisations)"]
    }));
  } catch (error) {
    showError(container, error);
    return;
  }

  // Share is derived from the KNIME counts so both views use one source.
  const total = d3.sum(data, (d) => d.count);
  data.forEach((d) => { d.share = (d.count / total) * 100; });
  // Largest first, with "Other or unknown" kept at the bottom.
  data.sort((a, b) => (a.group === "Other or unknown") - (b.group === "Other or unknown") || b.count - a.count);

  const state = { measure: "count", selected: data[0].group };
  const valueOf = (d) => (state.measure === "count" ? d.count : d.share);
  const labelOf = (d) => (state.measure === "count" ? format.count(d.count) : format.pct(d.share));

  renderTable(document.getElementById("q5-table"), [
    { label: "Road user group", value: (d) => d.group },
    { label: "Hospitalisations", value: (d) => format.count(d.count) },
    { label: "Share of 2021 total", value: (d) => format.pct(d.share) }
  ], data);

  function updateReadout() {
    const d = data.find((r) => r.group === state.selected);
    const rank = data.indexOf(d) + 1;
    setText("q5-figure", format.pct(d.share));
    setText("q5-readout",
      `of 2021 hospitalisations were ${d.group.toLowerCase()} (${format.count(d.count)} of ${format.count(total)}). ` +
      (d.group === "Other or unknown" ? "This group covers other transport users and unrecorded road user types." : `This is the ${RANK_WORDS[rank - 1]} group.`));
  }

  const redraw = responsive(container, (width) => {
    const rowHeight = 46;
    const margin = { top: 8, right: 70, bottom: 30, left: width < 520 ? 118 : 140 };
    const height = margin.top + margin.bottom + rowHeight * data.length;
    const svg = svgFor(container, width, height)
      .attr("aria-label", `Bar chart of 2021 hospitalisations by road user group, showing ${state.measure === "count" ? "counts" : "shares"}`);

    const x = d3.scaleLinear().domain([0, d3.max(data, valueOf)]).nice().range([margin.left, width - margin.right]);
    const y = d3.scaleBand().domain(data.map((d) => d.group)).range([margin.top, height - margin.bottom]).padding(0.28);

    svg.selectAll("*").remove();

    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(width < 520 ? 3 : 5).tickSize(-(height - margin.top - margin.bottom)).tickFormat(""));

    svg.append("g").attr("class", "axis")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(width < 520 ? 3 : 5)
        .tickFormat(state.measure === "count" ? d3.format("~s") : (v) => `${v}%`));

    svg.append("g").selectAll("text").data(data).join("text")
      .attr("class", "category-label")
      .attr("x", margin.left - 10)
      .attr("y", (d) => y(d.group) + y.bandwidth() / 2)
      .attr("dy", "0.35em")
      .attr("text-anchor", "end")
      .text((d) => d.group);

    const bars = svg.append("g").selectAll("rect").data(data).join("rect")
      .attr("x", x(0))
      .attr("y", (d) => y(d.group))
      .attr("height", y.bandwidth())
      .attr("width", (d) => x(valueOf(d)) - x(0))
      .attr("rx", 3)
      .attr("fill", (d) => (d.group === state.selected ? "#103544" : "#56c6af"));

    interactiveMarks(bars, {
      labelFn: (d) => `${d.group}: ${format.count(d.count)} hospitalisations, ${format.pct(d.share)} of the total`,
      tipFn: (d) => `<strong>${d.group}</strong>${format.count(d.count)} hospitalisations<br>${format.pct(d.share)} of 2021 total`,
      onSelect: (d) => { state.selected = d.group; redraw(); updateReadout(); }
    });

    svg.append("g").selectAll("text").data(data).join("text")
      .attr("class", "value-label")
      .attr("x", (d) => x(valueOf(d)) + 6)
      .attr("y", (d) => y(d.group) + y.bandwidth() / 2)
      .attr("dy", "0.35em")
      .text(labelOf);
  });

  makeToggle(document.getElementById("q5-toggle"), [
    { value: "count", label: "Count" },
    { value: "share", label: "Share %" }
  ], "count", (value) => { state.measure = value; redraw(); });

  updateReadout();
}
