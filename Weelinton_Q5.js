"use strict";

// Build the paired Q5 composition charts, filters, legends, and pinned tooltips.
(() => {
  const d3 = window.d3;
  const filter = document.querySelector("#q5-year-filter");
  const roadChart = document.querySelector("#q5-road-chart");
  const remotenessChart = document.querySelector("#q5-remoteness-chart");
  const roadLegend = document.querySelector("#q5-road-legend");
  const remotenessLegend = document.querySelector("#q5-remoteness-legend");
  if (!filter || !roadChart || !remotenessChart || !roadLegend || !remotenessLegend) return;

  if (!d3) {
    roadChart.textContent = "The D3 chart library could not be loaded. Check your internet connection and reload the page.";
    remotenessChart.textContent = "The D3 chart library could not be loaded. Check your internet connection and reload the page.";
    return;
  }

  const roadCategories = [
    { key: "car", label: "Car occupants", color: "#3c78a8" },
    { key: "motorcycle", label: "Motorcyclists", color: "#e38b45" },
    { key: "cyclist", label: "Pedal cyclists", color: "#44a276" },
    { key: "pedestrian", label: "Pedestrians", color: "#9d7bb5" },
    { key: "other", label: "Other", color: "#aab4bf" }
  ];
  const remotenessCategories = [
    { key: "majorCities", label: "Major cities", color: "#000000" },
    { key: "regional", label: "Regional", color: "#9c3737" },
    { key: "remote", label: "Remote", color: "#9c21bb" }
  ];

  // Rows follow the published table order; null values are categories marked n.p.
  const roadRows = {
    firstNations: [
      [2011, 617, 187, 121, 180, null, null, null, 1105],
      [2012, 758, 218, 152, 219, null, null, null, 1347],
      [2013, 755, 267, 173, 166, null, null, null, 1361],
      [2014, 759, 254, 177, 196, null, null, null, 1386],
      [2015, 883, 273, 177, 206, null, null, null, 1539],
      [2016, 928, 296, 190, 190, null, null, null, 1604],
      [2017, 938, 319, 201, 209, null, null, null, 1667],
      [2018, 1113, 333, 199, 209, null, null, null, 1854],
      [2019, 996, 353, 240, 211, null, null, null, 1800],
      [2020, 1208, 545, 230, 223, null, null, null, 2206],
      [2021, 1158, 520, 207, 235, null, null, null, 2120]
    ],
    nonIndigenous: [
      [2011, 15597, 7185, 5174, 2522, null, null, null, 31441],
      [2012, 15250, 7348, 5379, 2390, null, null, null, 31347],
      [2013, 15439, 7617, 5985, 2409, null, null, null, 32310],
      [2014, 15363, 7919, 6354, 2316, 449, null, null, 32859],
      [2015, 16692, 7855, 6435, 2378, 479, null, null, 34539],
      [2016, 17872, 8111, 6613, 2514, 452, null, null, 36419],
      [2017, 17901, 8318, 6782, 2465, 500, null, null, 36520],
      [2018, 18337, 8200, 6676, 2412, 524, null, null, 36942],
      [2019, 18006, 8463, 6984, 2461, null, 244, null, 36671],
      [2020, 15843, 8038, 8012, 1857, 476, 275, 160, 35186],
      [2021, 17098, 8259, 7861, 2072, null, 312, null, 36450]
    ]
  };
  const remotenessRows = {
    firstNations: [
      [2011, 368, 455, 330], [2012, 429, 545, 426], [2013, 446, 540, 420],
      [2014, 486, 565, 392], [2015, 508, 613, 461], [2016, 551, 648, 454],
      [2017, 617, 704, 393], [2018, 642, 797, 466], [2019, 708, 669, 447],
      [2020, 810, 946, 504], [2021, 795, 885, 503]
    ],
    nonIndigenous: [
      [2011, 20985, 9717, 789], [2012, 20858, 9536, 802], [2013, 22224, 9218, 765],
      [2014, 22572, 9358, 737], [2015, 23597, 9684, 694], [2016, 25390, 9846, 678],
      [2017, 25288, 10163, 653], [2018, 25236, 10278, 720], [2019, 25502, 10232, 638],
      [2020, 23823, 9936, 660], [2021, 25254, 10332, 600]
    ]
  };

  const years = d3.range(2011, 2022);
  const populations = [
    { key: "firstNations", label: "First Nations" },
    { key: "nonIndigenous", label: "Non-Indigenous" }
  ];
  const aggregateValue = "2011-2021";
  // Use one display label for a selected year or for the full aggregated period.
  const periodLabel = () => selectedYear === aggregateValue ? "2011–2021" : String(selectedYear);
  const filterOptions = [
    { value: aggregateValue, label: "2011–2021" },
    ...years.map((year) => ({ value: year, label: String(year) }))
  ];
  const formatCount = d3.format(",.0f");
  const roadTooltip = d3.select(roadChart)
    .append("div")
    .attr("class", "q5-tooltip")
    .attr("role", "tooltip")
    .attr("aria-live", "polite")
    .property("hidden", true);
  const remotenessTooltip = d3.select(remotenessChart)
    .append("div")
    .attr("class", "q5-tooltip")
    .attr("role", "tooltip")
    .attr("aria-live", "polite")
    .property("hidden", true);
  let selectedYear = 2021;
  let selectedRoadCategory = null;
  let selectedRemotenessCategory = null;
  let pinnedRoadMark = null;
  let pinnedRemotenessMark = null;
  let resizeFrame = 0;

  // Place a tooltip near its mark, choosing a position that avoids chart marks.
  function placeTooltip(chart, tooltip, target, avoidSelector) {
    const bounds = chart.getBoundingClientRect();
    const markBounds = target.getBoundingClientRect();
    const anchor = [
      markBounds.left - bounds.left + markBounds.width / 2,
      markBounds.top - bounds.top + markBounds.height / 2
    ];
    const node = tooltip.node();
    tooltip.style("left", "0px").style("top", "0px").property("hidden", false);
    const tooltipBounds = node.getBoundingClientRect();
    const marks = [...chart.querySelectorAll(avoidSelector)]
      .map((mark) => mark.getBoundingClientRect());
    const candidates = [
      [anchor[0] - tooltipBounds.width - 12, anchor[1] - tooltipBounds.height - 12],
      [anchor[0] + 12, anchor[1] - tooltipBounds.height - 12],
      [anchor[0] - tooltipBounds.width - 12, anchor[1] + 12],
      [anchor[0] + 12, anchor[1] + 12],
      [8, 8],
      [bounds.width - tooltipBounds.width - 8, 8],
      [8, bounds.height - tooltipBounds.height - 8],
      [bounds.width - tooltipBounds.width - 8, bounds.height - tooltipBounds.height - 8]
    ].map(([left, top]) => [
      Math.max(4, Math.min(bounds.width - tooltipBounds.width - 4, left)),
      Math.max(4, Math.min(bounds.height - tooltipBounds.height - 4, top))
    ]);
    const position = candidates.reduce((best, candidate) => {
      const collisions = marks.filter((mark) =>
        candidate[0] < mark.right - bounds.left + 6
        && candidate[0] + tooltipBounds.width > mark.left - bounds.left - 6
        && candidate[1] < mark.bottom - bounds.top + 6
        && candidate[1] + tooltipBounds.height > mark.top - bounds.top - 6
      ).length;
      return collisions < best.collisions ? { candidate, collisions } : best;
    }, { candidate: candidates[0], collisions: Infinity }).candidate;
    tooltip.style("left", `${position[0]}px`).style("top", `${position[1]}px`);
  }

  // Show road-user details and remember the segment when the tooltip is clicked.
  function showRoadTooltip(segment, target, pin = false, force = false) {
    if (pinnedRoadMark && !pin && !force) return;
    if (pin) pinnedRoadMark = { key: segment.key, population: segment.data.population };
    const count = segment.data.raw[segment.key];
    const share = segment[1] - segment[0];
    roadTooltip.html(`<strong>${segment.category.label}</strong><br>${segment.data.population} · ${formatCount(count)} · ${share.toFixed(1)}%`);
    placeTooltip(roadChart, roadTooltip, target, ".q5-stack-segment");
  }

  // Show remoteness details and remember the point when the tooltip is clicked.
  function showRemotenessTooltip(point, target, pin = false, force = false) {
    if (pinnedRemotenessMark && !pin && !force) return;
    if (pin) pinnedRemotenessMark = {
      key: point.category.key,
      population: point.population
    };
    remotenessTooltip.html(`<strong>${point.category.label}</strong><br>${point.population} · ${point.share.toFixed(1)}% · ${formatCount(point.count)}`);
    placeTooltip(remotenessChart, remotenessTooltip, target, ".q5-slope-point");
  }

  // Clear the road-user tooltip and its pinned mark.
  function hideRoadTooltip() {
    pinnedRoadMark = null;
    roadTooltip.property("hidden", true);
  }

  // Clear the remoteness tooltip and its pinned mark.
  function hideRemotenessTooltip() {
    pinnedRemotenessMark = null;
    remotenessTooltip.property("hidden", true);
  }

  // Highlight a road-user category across both population bars.
  function toggleRoadCategory(categoryKey) {
    selectedRoadCategory = selectedRoadCategory === categoryKey ? null : categoryKey;
    render();
  }

  // Highlight a remoteness category across both population points and its line.
  function toggleRemotenessCategory(categoryKey) {
    selectedRemotenessCategory = selectedRemotenessCategory === categoryKey ? null : categoryKey;
    render();
  }

  // Render the swatch and label for each category in a chart legend.
  function addLegend(element, items) {
    d3.select(element).selectAll(".q5-legend-item")
      .data(items)
      .join("span")
      .attr("class", "q5-legend-item")
      .each(function (item) {
        // Recreate the current legend entry from its category data.
        const entry = d3.select(this);
        entry.selectAll("*").remove();
        entry.append("span")
          .attr("class", "q5-legend-swatch")
          .style("background-color", item.color)
          .attr("aria-hidden", "true");
        entry.append("span").text(item.label);
      });
  }

  // Build year buttons that refresh both charts together.
  const yearButtons = d3.select(filter)
    .selectAll("button")
    .data(filterOptions)
    .join("button")
    .attr("class", "q5-year-button")
    .attr("type", "button")
    .attr("aria-pressed", (option) => String(option.value === selectedYear))
    .text((option) => option.label)
    .on("click", (_event, option) => {
      selectedYear = option.value;
      yearButtons.attr("aria-pressed", (value) => String(value.value === selectedYear));
      render();
    });

  // Aggregate road-user counts for one population and the active year range.
  function getRoadComposition(populationKey) {
    const rows = roadRows[populationKey].filter((item) => selectedYear === aggregateValue || item[0] === selectedYear);
    const total = d3.sum(rows, (row) => row[8]);
    const car = d3.sum(rows, (row) => row[1] ?? 0);
    const motorcycle = d3.sum(rows, (row) => row[2] ?? 0);
    const cyclist = d3.sum(rows, (row) => row[3] ?? 0);
    const pedestrian = d3.sum(rows, (row) => row[4] ?? 0);
    const other = total - car - motorcycle - cyclist - pedestrian;
    return {
      year: periodLabel(),
      population: populations.find((population) => population.key === populationKey).label,
      total,
      car,
      motorcycle,
      cyclist,
      pedestrian,
      other
    };
  }

  // Aggregate known remoteness counts for one population and the active year range.
  function getRemotenessComposition(populationKey) {
    const rows = remotenessRows[populationKey].filter((item) => selectedYear === aggregateValue || item[0] === selectedYear);
    const majorCities = d3.sum(rows, (row) => row[1]);
    const regional = d3.sum(rows, (row) => row[2]);
    const remote = d3.sum(rows, (row) => row[3]);
    return {
      year: periodLabel(),
      population: populations.find((population) => population.key === populationKey).label,
      majorCities,
      regional,
      remote,
      knownTotal: majorCities + regional + remote
    };
  }

  // Create or resize an SVG canvas and clear its previous chart elements.
  function chartCanvas(element) {
    const width = Math.max(280, Math.floor(element.clientWidth));
    const height = Math.max(145, Math.floor(element.clientHeight));
    const svg = d3.select(element).selectAll("svg")
      .data([null])
      .join("svg")
      .attr("viewBox", `0 0 ${width} ${height}`);
    svg.selectAll("*").remove();
    return { svg, width, height };
  }

  // Draw the 100% stacked road-user bars with category selection and labels.
  function drawRoadUserComposition() {
    const { svg, width, height } = chartCanvas(roadChart);
    const margin = { top: 28, right: 12, bottom: 56, left: 42 };
    const plotWidth = width - margin.left - margin.right;
    const values = populations.map((population) => getRoadComposition(population.key));
    const x = d3.scaleBand()
      .domain(values.map((item) => item.population))
      .range([margin.left, width - margin.right])
      .padding(.48);
    const y = d3.scaleLinear()
      .domain([0, 100])
      .range([height - margin.bottom, margin.top]);
    const stack = d3.stack().keys(roadCategories.map((category) => category.key));
    const series = stack(values.map((item) => ({
      ...item,
      raw: item,
      ...Object.fromEntries(roadCategories.map((category) => [
        category.key,
        item[category.key] / item.total * 100
      ]))
    })));
    const color = d3.scaleOrdinal()
      .domain(roadCategories.map((category) => category.key))
      .range(roadCategories.map((category) => category.color));

    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).tickValues([0, 20, 40, 60, 80, 100])
        .tickSize(-plotWidth).tickFormat(""));
    svg.selectAll(".grid .domain").remove();
    svg.append("g").attr("class", "axis")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).tickValues([0, 20, 40, 60, 80, 100]).tickFormat((value) => `${value}%`));
    const xAxis = svg.append("g").attr("class", "axis")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).tickSizeOuter(0));
    xAxis.selectAll(".tick text")
      .each(function (populationName) {
        // Add the population name and its total as separate axis-label lines.
        const population = values.find((item) => item.population === populationName);
        const label = d3.select(this).text(null);
        label
          .append("tspan")
          .attr("x", 0)
          .text(populationName);
        label
          .append("tspan")
          .attr("x", 0)
          .attr("dy", "1.2em")
          .text(`n=${formatCount(population.total)}`);
      });
    svg.append("text").attr("class", "q5-axis-title")
      .attr("x", margin.left-40).attr("y", 12).text("Composition (%)");

    const groups = svg.append("g").selectAll("g")
      .data(series)
      .join("g")
      .attr("fill", (seriesItem) => color(seriesItem.key));
    groups.selectAll("rect")
      .data((seriesItem) => seriesItem.map((segment) => ({
        ...segment,
        key: seriesItem.key,
        category: roadCategories.find((category) => category.key === seriesItem.key)
      })))
      .join("rect")
      .attr("class", (segment) => `q5-stack-segment${selectedRoadCategory !== null && segment.key !== selectedRoadCategory ? " is-muted" : ""}${segment.key === selectedRoadCategory ? " is-highlighted" : ""}`)
      .attr("x", (segment) => x(segment.data.population))
      .attr("y", (segment) => y(segment[1]))
      .attr("width", x.bandwidth())
      .attr("height", (segment) => Math.max(0, y(segment[0]) - y(segment[1])))
      .attr("tabindex", 0)
      .attr("role", "button")
      .attr("aria-pressed", (segment) => String(segment.key === selectedRoadCategory))
      .attr("aria-label", (segment) => {
        const count = segment.data.raw[segment.key];
        const share = segment[1] - segment[0];
        const categoryLabel = segment.key === "other"
          ? "Other, including the n.p. and Other/Unknown residual"
          : segment.category.label;
        return `${periodLabel()}, ${segment.data.population}, ${categoryLabel}: ${formatCount(count)} hospitalisations, ${share.toFixed(1)}%`;
      })
      .on("click", (event, segment) => {
        showRoadTooltip(segment, event.currentTarget, true);
        toggleRoadCategory(segment.key);
      })
      .on("keydown", (event, segment) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          showRoadTooltip(segment, event.currentTarget, true);
          toggleRoadCategory(segment.key);
        }
      })
      .on("pointerenter pointermove", (event, segment) => showRoadTooltip(segment, event.currentTarget))
      .on("pointerleave", () => {
        if (!pinnedRoadMark) roadTooltip.property("hidden", true);
      })
      .on("focus", (event, segment) => showRoadTooltip(segment, event.currentTarget))
      .on("blur", () => {
        if (!pinnedRoadMark) roadTooltip.property("hidden", true);
      });
    groups.selectAll(".q5-segment-label")
      .data((seriesItem) => seriesItem.map((segment) => ({
        ...segment,
        key: seriesItem.key,
        category: roadCategories.find((category) => category.key === seriesItem.key)
      })))
      .join("text")
      .attr("class", (segment) => `q5-segment-label${selectedRoadCategory !== null && segment.key !== selectedRoadCategory ? " is-muted" : ""}`)
      .attr("x", (segment) => x(segment.data.population) + x.bandwidth() / 2)
      .attr("y", (segment) => y((segment[0] + segment[1]) / 2) + 3)
      .text((segment) => segment[1] - segment[0] >= 9 ? `${(segment[1] - segment[0]).toFixed(0)}%` : "");

  }

  // Draw the remoteness slopegraph and its selectable category points.
  function drawRemotenessSlope() {
    const { svg, width, height } = chartCanvas(remotenessChart);
    const margin = { top: 28, right: 28, bottom: 70, left: 42 };
    const plotWidth = width - margin.left - margin.right;
    const values = populations.map((population) => getRemotenessComposition(population.key));
    const x = d3.scalePoint()
      .domain(populations.map((population) => population.label))
      .range([margin.left + 12, width - margin.right - 12]);
    const y = d3.scaleLinear()
      .domain([0, 100])
      .range([height - margin.bottom, margin.top]);
    const lines = remotenessCategories.map((category) => ({
      ...category,
      points: values.map((value) => ({
        population: value.population,
        count: value[category.key],
        total: value.knownTotal,
        share: value[category.key] / value.knownTotal * 100
      }))
    }));

    svg.append("g").attr("class", "grid")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).tickValues([0, 20, 40, 60, 80, 100])
        .tickSize(-plotWidth).tickFormat(""));
    svg.selectAll(".grid .domain").remove();
    svg.append("g").attr("class", "axis")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y).tickValues([0, 20, 40, 60, 80, 100]).tickFormat((value) => `${value}%`));
    svg.append("text").attr("class", "q5-axis-title")
      .attr("x", margin.left-40).attr("y", 12).text("Composition (%)");
    const xAxis = svg.append("g").attr("class", "axis")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(x).tickSize(0).tickPadding(14));
    xAxis.selectAll(".tick text")
      .each(function (populationName) {
        // Add the population name and known-area total as separate axis-label lines.
        const population = values.find((item) => item.population === populationName);
        const label = d3.select(this).text(null);
        label
          .append("tspan")
          .attr("x", 0)
          .text(populationName);
        label
          .append("tspan")
          .attr("x", 0)
          .attr("dy", "1.2em")
          .text(`n=${formatCount(population.knownTotal)}`);
      });

    const line = d3.line()
      .x((point) => x(point.population))
      .y((point) => y(point.share));
    const series = svg.append("g").selectAll(".q5-slope-series")
      .data(lines)
      .join("g")
      .attr("class", (category) => `q5-slope-series${selectedRemotenessCategory !== null && category.key !== selectedRemotenessCategory ? " is-muted" : ""}${category.key === selectedRemotenessCategory ? " is-highlighted" : ""}`);
    series.append("path")
      .attr("class", "q5-slope-line")
      .attr("stroke", (category) => category.color)
      .attr("d", (category) => line(category.points))
      .attr("aria-label", (category) => {
        const [first, second] = category.points;
        return `${category.label}: ${first.population} ${first.share.toFixed(1)}%, ${second.population} ${second.share.toFixed(1)}%`;
      })
      .append("title")
      .text((category) => {
        const [first, second] = category.points;
        return `${category.label}: ${first.population} ${first.share.toFixed(1)}%, ${second.population} ${second.share.toFixed(1)}%`;
      });
    series.selectAll("circle")
      .data((category) => category.points.map((point) => ({ ...point, category })))
      .join("circle")
      .attr("class", "q5-slope-point")
      .attr("cx", (point) => x(point.population))
      .attr("cy", (point) => y(point.share))
      .attr("r", (point) => point.category.key === selectedRemotenessCategory ? 7 : 5)
      .attr("fill", (point) => point.category.color)
      .attr("tabindex", 0)
      .attr("role", "button")
      .attr("aria-pressed", (point) => String(point.category.key === selectedRemotenessCategory))
      .attr("aria-label", (point) => `${periodLabel()}, ${point.population}, ${point.category.label}: ${formatCount(point.count)}} known-area cases (${point.share.toFixed(1)}%)`)
      .on("click", (event, point) => {
        showRemotenessTooltip(point, event.currentTarget, true);
        toggleRemotenessCategory(point.category.key);
      })
      .on("keydown", (event, point) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          showRemotenessTooltip(point, event.currentTarget, true);
          toggleRemotenessCategory(point.category.key);
        }
      })
      .on("pointerenter pointermove", (event, point) => showRemotenessTooltip(point, event.currentTarget))
      .on("pointerleave", () => {
        if (!pinnedRemotenessMark) remotenessTooltip.property("hidden", true);
      })
      .on("focus", (event, point) => showRemotenessTooltip(point, event.currentTarget))
      .on("blur", () => {
        if (!pinnedRemotenessMark) remotenessTooltip.property("hidden", true);
      });
  }

  // Reposition pinned tooltips after chart marks are recreated or resized.
  function refreshPinnedTooltips() {
    if (pinnedRoadMark) {
      const mark = d3.select(roadChart).selectAll(".q5-stack-segment")
        .filter((segment) => segment.key === pinnedRoadMark.key
          && segment.data.population === pinnedRoadMark.population)
        .node();
      if (mark) showRoadTooltip(d3.select(mark).datum(), mark, false, true);
    }
    if (pinnedRemotenessMark) {
      const mark = d3.select(remotenessChart).selectAll(".q5-slope-point")
        .filter((point) => point.category.key === pinnedRemotenessMark.key
          && point.population === pinnedRemotenessMark.population)
        .node();
      if (mark) showRemotenessTooltip(d3.select(mark).datum(), mark, false, true);
    }
  }

  // Refresh both legends and charts from the current filter and selection state.
  function render() {
    addLegend(roadLegend, roadCategories);
    addLegend(remotenessLegend, remotenessCategories);
    drawRoadUserComposition();
    drawRemotenessSlope();
    refreshPinnedTooltips();
    // Cross-linking (added later): tell js/first-nations-link.js the charts were redrawn,
    // so it can reapply the population highlight shared by both charts.
    document.dispatchEvent(new CustomEvent("firstnations:change", { detail: { year: selectedYear } }));
  }

  // Keep pinned tooltips open only while clicks remain on their associated marks.
  document.addEventListener("click", (event) => {
    const path = event.composedPath();
    const clickedRoadMark = path.some((target) =>
      target instanceof Element && target.matches(".q5-stack-segment")
    );
    const clickedRemotenessMark = path.some((target) =>
      target instanceof Element && target.matches(".q5-slope-point")
    );
    if (!clickedRoadMark) hideRoadTooltip();
    if (!clickedRemotenessMark) hideRemotenessTooltip();
  });

  render();
  // Redraw both charts when either chart container changes size.
  const resizeObserver = new ResizeObserver(() => {
    window.cancelAnimationFrame(resizeFrame);
    resizeFrame = window.requestAnimationFrame(render);
  });
  resizeObserver.observe(roadChart);
  resizeObserver.observe(remotenessChart);
})();