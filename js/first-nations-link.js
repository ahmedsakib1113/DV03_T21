// First Nations — cross-links Weelinton's two charts (Weelinton_Q5.js) through the population they share.
//
// Hover over or select any bar segment or slopegraph point: that population (First Nations or
// Non-Indigenous) is highlighted in BOTH charts, the other fades back, the slopegraph shows the
// highlighted population's percentages, and a one-line readout summarises it.
// Select a mark to keep the highlight; select anywhere else to clear it.
// It reads the values already bound to Weelinton's marks, so the numbers are exactly his.

const MARKS = ".q5-stack-segment, .q5-slope-point";

export function initFirstNationsLink() {
  const roadChart = document.getElementById("q5-road-chart");
  const slopeChart = document.getElementById("q5-remoteness-chart");
  const readout = document.getElementById("fn-link-title");
  if (!roadChart || !slopeChart || !readout) return;

  let pinned = null;
  let hovered = null;
  const hint = readout.innerHTML;

  // The population behind a road segment or a slopegraph point.
  // D3: __data__ is the data D3 bound to each of Weelinton's marks with .data(); reading it reuses his exact numbers.
  const populationOf = (mark) => {
    const d = mark.__data__;
    return d.data ? d.data.population : d.population;
  };
  const markFrom = (event) => (event.target instanceof Element ? event.target.closest(MARKS) : null);

  function apply() {
    const pop = hovered ?? pinned;
    const dim = (el, population) => el.classList.toggle("fn-dim", pop !== null && population !== pop);

    roadChart.querySelectorAll(".q5-stack-segment, .q5-segment-label").forEach((el) => dim(el, el.__data__.data.population));
    slopeChart.querySelectorAll(".q5-slope-point").forEach((el) => dim(el, el.__data__.population));
    [roadChart, slopeChart].forEach((chart) => chart.querySelectorAll(".tick text").forEach((el) => {
      el.classList.toggle("fn-axis-on", pop !== null && el.__data__ === pop);
      dim(el, el.__data__);
    }));

    // Percentages beside the highlighted population's points in the slopegraph.
    // They sit in their own layer (so the chart's own fading never hides them) and are nudged
    // apart when two shares are close.
    slopeChart.querySelectorAll(".fn-point-labels").forEach((el) => el.remove());
    const svg = slopeChart.querySelector("svg");
    if (pop !== null && svg) {
      const SVG_NS = "http://www.w3.org/2000/svg";
      const layer = svg.appendChild(document.createElementNS(SVG_NS, "g"));
      layer.setAttribute("class", "fn-point-labels");
      const items = [...slopeChart.querySelectorAll(".q5-slope-point")]
        .filter((point) => point.__data__.population === pop)
        .map((point) => ({ d: point.__data__, x: +point.getAttribute("cx"), y: +point.getAttribute("cy") }))
        .sort((a, b) => a.y - b.y);
      items.forEach((item, i) => { if (i > 0 && item.y - items[i - 1].y < 13) item.y = items[i - 1].y + 13; });
      items.forEach(({ d, x, y }) => {
        const left = d.population === "First Nations";
        const label = layer.appendChild(document.createElementNS(SVG_NS, "text"));
        label.setAttribute("class", "fn-point-label");
        label.setAttribute("x", x + (left ? 10 : -10));
        label.setAttribute("y", y);
        label.setAttribute("dy", "0.35em");
        label.setAttribute("text-anchor", left ? "start" : "end");
        label.setAttribute("fill", d.category.color);
        label.textContent = `${d.share.toFixed(1)}%`;
      });
    }

    updateReadout(pop);
  }

  // One line that reads the highlighted population across both charts.
  function updateReadout(pop) {
    if (pop === null) {
      readout.innerHTML = hint;
      return;
    }
    const segments = [...roadChart.querySelectorAll(".q5-stack-segment")]
      .map((el) => el.__data__)
      .filter((d) => d.data.population === pop)
      .sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));
    const points = [...slopeChart.querySelectorAll(".q5-slope-point")]
      .map((el) => el.__data__)
      .filter((d) => d.population === pop)
      .sort((a, b) => b.share - a.share);
    const year = segments.length ? segments[0].data.year : "";
    const road = segments.slice(0, 3).map((d) => `${d.category.label.toLowerCase()} ${(d[1] - d[0]).toFixed(1)}%`).join(", ");
    const place = points.map((d) => `${d.category.label.toLowerCase()} ${d.share.toFixed(1)}%`).join(", ");
    readout.innerHTML = `<strong>${pop}, ${year}:</strong> ${road} · ${place}.` +
      (pinned ? ' <span class="e4-note">Select anywhere else to clear.</span>' : "");
  }

  // Hover and keyboard focus highlight for as long as the pointer or focus stays on a mark.
  [roadChart, slopeChart].forEach((chart) => {
    chart.addEventListener("pointerover", (event) => {
      const mark = markFrom(event);
      if (mark) { hovered = populationOf(mark); apply(); }
    });
    chart.addEventListener("pointerout", (event) => {
      if (markFrom(event) && hovered !== null) { hovered = null; apply(); }
    });
    chart.addEventListener("focusin", (event) => {
      const mark = markFrom(event);
      if (mark) { hovered = populationOf(mark); apply(); }
    });
    chart.addEventListener("focusout", () => { hovered = null; apply(); });
  });

  // A click on a mark pins its population; a click anywhere else clears it.
  // The year buttons keep the pin, so one population can be followed from year to year.
  document.addEventListener("click", (event) => {
    const path = event.composedPath().filter((el) => el instanceof Element);
    if (path.some((el) => el.id === "q5-year-filter")) return;
    const mark = path.find((el) => el.matches(MARKS));
    pinned = mark ? populationOf(mark) : null;
    apply();
  });

  // Weelinton's charts redraw on every year change and selection, so reapply after each redraw.
  document.addEventListener("firstnations:change", apply);
}
