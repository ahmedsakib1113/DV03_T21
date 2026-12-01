// Q1 — National trend: annual hospitalisations, 2011–2021.
// Column chart on a zero baseline (so bar lengths are honest), a dashed
// average line, and optional notes marking reporting changes.

import { loadCsv, showError, makeToggle, interactiveMarks, responsive, svgFor, renderTable, setText, format } from "./utils.js";

const d3 = window.d3;

// Reporting notes from the BITRE data dictionary, shown above the matching years.
const NOTES = [
  { year: 2012, text: "Vic admission rules change", short: "Vic rules change" },
  { year: 2017, text: "NSW admission rules change", short: "NSW rules change" },
  { year: 2020, text: "2020 dip", short: "2020 dip" }
];

export async function initQ1() {
  const container = document.getElementById("q1-chart");
  let data;
  try {
    data = await loadCsv("data/Q1_national_annual_hospitalisations_2011_2021.csv", (d) => ({
      year: +d["Calendar year"],
      count: +d["Sum(Hospitalisations)"]
    }));
  } catch (error) {
    showError(container, error);
    return;
  }

  const first = data[0];
  const last = data[data.length - 1];
  const average = d3.mean(data, (d) => d.count);
  const state = { selected: last.year, showNotes: true };

  // Intro statistics are filled from the same file so they always match the chart.
  setText("stat-2021", format.count(last.count));
  setText("stat-change", format.signedPct(((last.count - first.count) / first.count) * 100));

  renderTable(document.getElementById("q1-table"), [
    { label: "Year", value: (d) => d.year },
    { label: "Hospitalisations", value: (d) => format.count(d.count) }
  ], data);

  function updateReadout() {
    const index = data.findIndex((d) => d.year === state.selected);
    const current = data[index];
    const sinceStart = ((current.count - first.count) / first.count) * 100;
    setText("q1-figure", format.count(current.count));
    if (index === 0) {
      setText("q1-readout", `hospitalisations in ${current.year}, the first year of the series. The 2011–2021 average was ${format.count(Math.round(average))}.`);
      return;
    }
    const previous = data[index - 1];
    const sincePrevious = ((current.count - previous.count) / previous.count) * 100;
    setText("q1-readout",
      `hospitalisations in ${current.year}: ${format.signedPct(sincePrevious)} on ${previous.year} and ${format.signedPct(sinceStart)} on 2011. ` +
      `The peak was ${format.count(d3.max(data, (d) => d.count))} in ${d3.greatest(data, (d) => d.count).year}.`);
  }

  const redraw = responsive(container, (width) => {
    const height = Math.max(280, Math.min(420, width * 0.52));
    const margin = { top: 42, right: width < 520 ? 16 : 84, bottom: 34, left: 58 };
    const svg = svgFor(container, width, height)
      .attr("aria-label", "Column chart of national hospitalisations per year, 2011 to 2021");

    const x = d3.scaleBand().domain(data.map((d) => d.year)).range([margin.left, width - margin.right]).padding(0.22);
    const y = d3.scaleLinear().domain([0, d3.max(data, (d) => d.count) * 1.08]).nice().range([height - margin.bottom, margin.top]);

    svg.selectAll("*").remove();

    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).ticks(5).tickSize(-(width - margin.left - margin.right)).tickFormat(""));

    svg.append("g").attr("class", "axis")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).tickValues(width < 520 ? data.filter((d, i) => i % 2 === 0).map((d) => d.year) : null));

    svg.append("g").attr("class", "axis")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).ticks(5).tickFormat(d3.format("~s")));

    const bars = svg.append("g").selectAll("rect").data(data).join("rect")
      .attr("x", (d) => x(d.year))
      .attr("width", x.bandwidth())
      .attr("y", (d) => y(d.count))
      .attr("height", (d) => y(0) - y(d.count))
      .attr("rx", 3)
      .attr("fill", (d) => (d.year === state.selected ? "#103544" : "#56c6af"));

    interactiveMarks(bars, {
      labelFn: (d) => `${d.year}: ${format.count(d.count)} hospitalisations`,
      tipFn: (d) => `<strong>${d.year}</strong>${format.count(d.count)} hospitalisations`,
      onSelect: (d) => { state.selected = d.year; redraw(); updateReadout(); }
    });

    // Value label on the selected bar only, to keep the chart uncluttered.
    const chosen = data.find((d) => d.year === state.selected);
    svg.append("text").attr("class", "value-label")
      .attr("x", x(chosen.year) + x.bandwidth() / 2)
      .attr("y", y(chosen.count) - 6)
      .attr("text-anchor", "middle")
      .text(format.count(chosen.count));

    // Average reference line.
    svg.append("line").attr("class", "average-line")
      .attr("x1", margin.left).attr("x2", width - margin.right)
      .attr("y1", y(average)).attr("y2", y(average));
    // Label sits outside the plot on the right (or above the line on small screens).
    const wide = width >= 520;
    svg.append("text").attr("class", "average-label")
      .attr("x", wide ? width - margin.right + 6 : margin.left + 4)
      .attr("y", wide ? y(average) : y(average) - 6)
      .attr("dy", wide ? "0.35em" : 0)
      .text(wide ? `Avg ${format.count(Math.round(average))}` : `Average ${format.count(Math.round(average))}`);

    if (state.showNotes) {
      const notes = svg.append("g").attr("class", "annotation")
        .selectAll("g").data(NOTES).join("g")
        .attr("transform", (d) => `translate(${x(d.year) + x.bandwidth() / 2},0)`);
      notes.append("line")
        .attr("y1", margin.top - 8)
        .attr("y2", (d) => y(data.find((r) => r.year === d.year).count) - 18);
      notes.append("text")
        .attr("y", (d, i) => margin.top - 14 - (i % 2) * 14)
        .attr("text-anchor", (d) => (d.year > 2019 ? "end" : "middle"))
        .text((d) => (width < 640 ? d.short : d.text));
    }
  });

  makeToggle(document.getElementById("q1-toggle"), [
    { value: true, label: "Notes on" },
    { value: false, label: "Notes off" }
  ], true, (value) => { state.showNotes = value; redraw(); });

  updateReadout();
}
