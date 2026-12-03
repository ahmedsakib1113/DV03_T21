"use strict";

// Build the Q5 population-branch charts, filters, and pinned tooltips.
(() => {
  const d3 = window.d3;
  const filter = document.querySelector("#q5-year-filter");
  const treeContainer = document.querySelector("#q5-dendrogram");
  const chartLeaves = document.querySelector("#q5-chart-leaves");
  const roadCharts = [...document.querySelectorAll(".q5-road-chart")];
  const remotenessCharts = [...document.querySelectorAll(".q5-remoteness-chart")];
  if (!filter || !treeContainer || !chartLeaves || roadCharts.length !== 2 || remotenessCharts.length !== 2) return;

  if (!d3) {
    [...roadCharts, ...remotenessCharts].forEach((chart) => {
      chart.textContent = "The D3 chart library could not be loaded. Check your internet connection and reload the page.";
    });
    treeContainer.textContent = "The dendrogram could not be drawn because D3 failed to load.";
    return;
  }

  const roadCategories = [
    { key: "car", label: "Car occupants", color: "#3c78a8" },
    { key: "motorcycle", label: "Motorcyclists", color: "#e38b45" },
    { key: "cyclist", label: "Pedal cyclists", color: "#44a276" },
    { key: "pedestrian", label: "Pedestrians", color: "#9d7bb5" },
  ];
  const remotenessCategories = [
    { key: "majorCities", label: "Major cities", color: "#004488" },
    { key: "regional", label: "Regional", color: "#DDAA33" },
    { key: "remote", label: "Remote Area", color: "#BB5566" }
  ];

  // Road rows store year, four included categories, and their total.
  const roadRows = {
    firstNations: [
      [2011, 617, 187, 121, 180, 1105],
      [2012, 758, 218, 152, 219, 1347],
      [2013, 755, 267, 173, 166, 1361],
      [2014, 759, 254, 177, 196, 1386],
      [2015, 883, 273, 177, 206, 1539],
      [2016, 928, 296, 190, 190, 1604],
      [2017, 938, 319, 201, 209, 1667],
      [2018, 1113, 333, 199, 209, 1854],
      [2019, 996, 353, 240, 211, 1800],
      [2020, 1208, 545, 230, 223, 2206],
      [2021, 1158, 520, 207, 235, 2120]
    ],
    nonIndigenous: [
      [2011, 15597, 7185, 5174, 2522, 30478],
      [2012, 15250, 7348, 5379, 2390, 30367],
      [2013, 15439, 7617, 5985, 2409, 31450],
      [2014, 15363, 7919, 6354, 2316, 31952],
      [2015, 16692, 7855, 6435, 2378, 33360],
      [2016, 17872, 8111, 6613, 2514, 35110],
      [2017, 17901, 8318, 6782, 2465, 35466],
      [2018, 18337, 8200, 6676, 2412, 35625],
      [2019, 18006, 8463, 6984, 2461, 35914],
      [2020, 15843, 8038, 8012, 1857, 33750],
      [2021, 17098, 8259, 7861, 2072, 35290]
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
    { key: "firstNations", label: "Indigenous (First Nations)" },
    { key: "nonIndigenous", label: "Non-Indigenous" }
  ];
  const roadChartsByPopulation = new Map(roadCharts.map((chart) => [chart.dataset.populationKey, chart]));
  const remotenessChartsByPopulation = new Map(remotenessCharts.map((chart) => [chart.dataset.populationKey, chart]));
  const aggregateValue = "2011-2021";
  // Use one display label for a selected year or for the full aggregated period.
  const periodLabel = () => selectedYear === aggregateValue ? "2011–2021" : String(selectedYear);
  const filterOptions = [
    { value: aggregateValue, label: "2011–2021" },
    ...years.map((year) => ({ value: year, label: String(year) }))
  ];
  const formatCount = d3.format(",.0f");
  const roadTooltips = new Map(roadCharts.map((chart) => [
    chart.dataset.populationKey,
    d3.select(chart).append("div")
      .attr("class", "q5-tooltip")
      .attr("role", "tooltip")
      .attr("aria-live", "polite")
      .property("hidden", true)
  ]));
  const remotenessTooltips = new Map(remotenessCharts.map((chart) => [
    chart.dataset.populationKey,
    d3.select(chart).append("div")
      .attr("class", "q5-tooltip")
      .attr("role", "tooltip")
      .attr("aria-live", "polite")
      .property("hidden", true)
  ]));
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
  function showRoadTooltip(segment, chart, target, pin = false, force = false) {
    if (pinnedRoadMark && !pin && !force) return;
    if (pin) pinnedRoadMark = {
      key: segment.key,
      population: segment.data.population,
      populationKey: chart.dataset.populationKey
    };
    const count = segment.data.raw[segment.key];
    const share = segment.share;
    const tooltip = roadTooltips.get(chart.dataset.populationKey);
    tooltip.html(`<strong>${segment.category.label}</strong><br>${segment.data.population} · ${formatCount(count)} · ${share.toFixed(1)}%`);
    placeTooltip(chart, tooltip, target, ".q5-stack-segment");
  }

  // Show remoteness details and remember the segment when the tooltip is clicked.
  function showRemotenessTooltip(segment, chart, target, pin = false, force = false) {
    if (pinnedRemotenessMark && !pin && !force) return;
    if (pin) pinnedRemotenessMark = {
      key: segment.key,
      population: segment.data.population,
      populationKey: chart.dataset.populationKey
    };
    const share = segment.share;
    const count = segment.data.raw[segment.key];
    const tooltip = remotenessTooltips.get(chart.dataset.populationKey);
    tooltip.html(`<strong>${segment.category.label}</strong><br>${segment.data.population} · ${share.toFixed(1)}% · ${formatCount(count)}`);
    placeTooltip(chart, tooltip, target, ".q5-remoteness-segment");
  }

  // Clear the road-user tooltip and its pinned mark.
  function hideRoadTooltip() {
    pinnedRoadMark = null;
    roadTooltips.forEach((tooltip) => tooltip.property("hidden", true));
  }

  // Clear the remoteness tooltip and its pinned mark.
  function hideRemotenessTooltip() {
    pinnedRemotenessMark = null;
    remotenessTooltips.forEach((tooltip) => tooltip.property("hidden", true));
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
    const total = d3.sum(rows, (row) => row[5]);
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
    const height = Math.max(64, Math.floor(element.clientHeight));
    const svg = d3.select(element).selectAll("svg")
      .data([null])
      .join("svg")
      .attr("viewBox", `0 0 ${width} ${height}`);
    svg.selectAll("*").remove();
    return { svg, width, height };
  }

  // Draw the population-to-chart hierarchy with the horizontal cluster style used in the reference.
  function drawDendrogram() {
    const width = Math.floor(treeContainer.clientWidth);
    const stackedLayout = window.matchMedia("(width <= 760px)").matches;
    const height = stackedLayout
      ? Math.floor(treeContainer.clientHeight)
      : Math.floor(chartLeaves.clientHeight);
    if (width < 1 || height < 1) return;

    const svg = d3.select(treeContainer).select("svg")
      .attr("viewBox", `0 0 ${width} ${height}`);
    svg.selectAll("*").remove();
    const root = d3.hierarchy({
      name: "Population group",
      children: populations.map((population) => ({
        name: population.label,
        children: [
          { name: "Road User", children: roadCategories.map((category) => ({ name: category.label })) },
          { name: "Residency Area", children: remotenessCategories.map((category) => ({ name: category.label })) }
        ]
      }))
    });
    const tree = d3.cluster()
      .separation((left, right) => stackedLayout
        ? left.parent === right.parent ? 0.7 : 2.4
        : 1)
      .size(stackedLayout ? [width - 32, height - 44] : [height, width - 34]);
    tree(root);

    if (stackedLayout) {
      root.descendants().forEach((node) => {
        node.x += 16;
        node.y += 26;
      });
    } else {
      const bounds = treeContainer.getBoundingClientRect();
      const barRows = [...chartLeaves.querySelectorAll(".q5-category-bar")];
      root.leaves().forEach((leaf, index) => {
        const row = barRows[index].getBoundingClientRect();
        leaf.x = row.top - bounds.top + row.height / 2;
      });
      root.descendants().reverse().forEach((node) => {
        if (node.children) node.x = d3.mean(node.children, (child) => child.x);
        node.y += 24;
      });
      root.leaves().forEach((leaf, index) => {
        const row = barRows[index].getBoundingClientRect();
        leaf.y = row.left - bounds.left - 4;
      });
    }

    const link = stackedLayout
      ? d3.linkVertical().x((point) => point.x).y((point) => point.y)
      : d3.linkHorizontal().x((point) => point.y).y((point) => point.x);
    svg.append("g")
      .selectAll(".q5-tree-link")
      .data(root.links())
      .join("path")
      .attr("class", "q5-tree-link")
      .attr("d", link);

    const nodes = svg.append("g")
      .selectAll(".q5-tree-node")
      .data(root.descendants())
      .join("g")
      .attr("class", (node) => `q5-tree-node${node.children ? " is-internal" : " is-leaf"}`)
      .attr("transform", (node) => stackedLayout
        ? `translate(${node.x},${node.y})`
        : `translate(${node.y},${node.x})`);
    nodes.append("circle").attr("r", 4);
    nodes.filter((node) => node.depth < 3).append("text")
      .attr("class", "q5-tree-label")
      .attr("text-anchor", (node) => {
        if (!stackedLayout && node.depth === 0) return "start";
        if (stackedLayout && node.depth === 2) {
          return node.data.name === "Road User" ? "end" : "start";
        }
        return "middle";
      })
      .attr("x", (node) => {
        if (!stackedLayout && node.depth === 0) return 8;
        if (stackedLayout && node.depth === 2) {
          return node.data.name === "Road User" ? -6 : 6;
        }
        return 0;
      })
      .attr("y", -10)
      .text((node) => node.data.name);
  }

  // Draw one bar for each category, switching orientation for narrow screens.
  function drawCompositionChart(chart, populationKey, categories, getComposition, totalKey, markClass, getSelected, showTooltip, isRoadChart) {
    const { svg, width, height } = chartCanvas(chart);
    const verticalLayout = window.matchMedia("(width <= 760px)").matches;
    chart.classList.toggle("q5-chart-vertical", verticalLayout);
    const margin = verticalLayout
      ? { top: 26, right: 8, bottom: 18, left: 40 }
      : { top: 2, right: 48, bottom: 18, left: 8 };
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;
    const value = getComposition(populationKey);
    const x = verticalLayout
      ? d3.scaleBand()
        .domain(categories.map((category) => category.key))
        .range([margin.left, width - margin.right])
        .padding(.12)
      : d3.scaleLinear()
        .domain([0, 100])
        .range([margin.left, width - margin.right]);
    const y = verticalLayout
      ? d3.scaleLinear()
        .domain([0, 100])
        .range([height - margin.bottom, margin.top])
      : d3.scaleBand()
        .domain(categories.map((category) => category.key))
        .range([margin.top, height - margin.bottom])
        .padding(.2);
    const bars = categories.map((category) => ({
      key: category.key,
      category,
      data: { ...value, raw: value },
      count: value[category.key],
      share: value[category.key] / value[totalKey] * 100
    }));
    const selectedCategory = getSelected();

    svg.append("g")
      .selectAll(".q5-bar-track")
      .data(bars)
      .join("rect")
      .attr("class", "q5-bar-track")
      .attr("x", (segment) => verticalLayout ? x(segment.key) : x(0))
      .attr("y", (segment) => verticalLayout ? y(100) : y(segment.key))
      .attr("width", verticalLayout ? x.bandwidth() : plotWidth)
      .attr("height", (segment) => verticalLayout ? y(0) - y(100) : y.bandwidth());
    const grid = svg.append("g").attr("class", "grid");
    if (verticalLayout) {
      grid.attr("transform", `translate(${margin.left},0)`)
        .call(d3.axisLeft(y).tickValues([0, 20, 40, 60, 80, 100])
          .tickSize(-plotWidth).tickFormat(""));
    } else {
      grid.attr("transform", `translate(0,${height - margin.bottom})`)
        .call(d3.axisBottom(x).tickValues([0, 20, 40, 60, 80, 100])
          .tickSize(-plotHeight).tickFormat(""));
    }
    svg.selectAll(".grid .domain").remove();
    if (verticalLayout) {
      svg.append("g").attr("class", "axis")
        .attr("transform", `translate(${margin.left},0)`)
        .call(d3.axisLeft(y).tickValues([0, 20, 40, 60, 80, 100]).tickFormat((amount) => `${amount}%`));
      svg.append("g").attr("class", "axis")
        .attr("transform", `translate(0,${height - margin.bottom})`)
        .call(d3.axisBottom(x).tickSize(0).tickFormat(""));
    } else {
      svg.append("g").attr("class", "axis")
        .attr("transform", `translate(0,${height - margin.bottom})`)
        .call(d3.axisBottom(x).tickValues([0, 20, 40, 60, 80, 100]).tickFormat((amount) => `${amount}%`));
    }
    svg.selectAll(".axis .domain").remove();

    svg.append("g")
      .selectAll(".q5-category-bar")
      .data(bars)
      .join("rect")
      .attr("class", (segment) => `q5-category-bar ${markClass}${selectedCategory !== null && segment.key !== selectedCategory ? " is-muted" : ""}${segment.key === selectedCategory ? " is-highlighted" : ""}`)
      .attr("fill", (segment) => segment.category.color)
      .attr("x", (segment) => verticalLayout ? x(segment.key) : x(0))
      .attr("y", (segment) => verticalLayout ? y(segment.share) : y(segment.key))
      .attr("width", (segment) => verticalLayout ? x.bandwidth() : Math.max(0, x(segment.share) - x(0)))
      .attr("height", (segment) => verticalLayout ? Math.max(0, y(0) - y(segment.share)) : y.bandwidth())
      .attr("tabindex", 0)
      .attr("role", "button")
      .attr("aria-pressed", (segment) => String(segment.key === selectedCategory))
      .attr("aria-label", (segment) => {
        const subject = isRoadChart ? "hospitalisations" : "known-area hospitalisations";
        return `${periodLabel()}, ${segment.data.population}, ${segment.category.label}: ${formatCount(segment.count)} ${subject}, ${segment.share.toFixed(1)}%`;
      })
      .on("click", (event, segment) => {
        showTooltip(segment, chart, event.currentTarget, true);
        if (isRoadChart) toggleRoadCategory(segment.key);
        else toggleRemotenessCategory(segment.key);
      })
      .on("keydown", (event, segment) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          showTooltip(segment, chart, event.currentTarget, true);
          if (isRoadChart) toggleRoadCategory(segment.key);
          else toggleRemotenessCategory(segment.key);
        }
      })
      .on("pointerenter pointermove", (event, segment) =>
        showTooltip(segment, chart, event.currentTarget))
      .on("pointerleave", () => {
        const pinned = isRoadChart ? pinnedRoadMark : pinnedRemotenessMark;
        if (!pinned) {
          const tooltips = isRoadChart ? roadTooltips : remotenessTooltips;
          tooltips.get(populationKey).property("hidden", true);
        }
      })
      .on("focus", (event, segment) => showTooltip(segment, chart, event.currentTarget))
      .on("blur", () => {
        const pinned = isRoadChart ? pinnedRoadMark : pinnedRemotenessMark;
        if (!pinned) {
          const tooltips = isRoadChart ? roadTooltips : remotenessTooltips;
          tooltips.get(populationKey).property("hidden", true);
        }
      });
    svg.append("g")
      .selectAll(".q5-bar-category")
      .data(bars)
      .join("text")
      .attr("class", (segment) => `q5-bar-category${selectedCategory !== null && segment.key !== selectedCategory ? " is-muted" : ""}`)
      .attr("x", (segment) => verticalLayout ? x(segment.key) + x.bandwidth() / 2 : x(0) + 5)
      .attr("y", (segment) => verticalLayout
        ? height - margin.bottom - 5
        : y(segment.key) + y.bandwidth() / 2 + 3)
      .attr("text-anchor", verticalLayout ? "middle" : "start")
      .text((segment) => segment.category.label)
      .attr("fill", function (segment) {
        const labelFits = verticalLayout
          ? y(0) - y(segment.share) >= 12
          : x(segment.share) - x(0) >= this.getComputedTextLength() + 10;
        return labelFits ? "#fff" : "#193e72";
      })
      .attr("stroke", "#000");
    svg.append("g")
      .selectAll(".q5-bar-value")
      .data(bars)
      .join("text")
      .attr("class", "q5-bar-value")
      .attr("x", (segment) => verticalLayout
        ? x(segment.key) + x.bandwidth() / 2
        : width - margin.right + 8)
      .attr("y", (segment) => verticalLayout
        ? Math.min(y(segment.share) - 5, y(0) - 22)
        : y(segment.key) + y.bandwidth() / 2 + 3)
      .attr("text-anchor", verticalLayout ? "middle" : "start")
      .text((segment) => `${segment.share.toFixed(1)}%`);
  }

  function drawRoadUserComposition(chart, populationKey) {
    drawCompositionChart(
      chart,
      populationKey,
      roadCategories,
      getRoadComposition,
      "total",
      "q5-stack-segment",
      () => selectedRoadCategory,
      showRoadTooltip,
      true
    );
  }

  function drawRemotenessComposition(chart, populationKey) {
    drawCompositionChart(
      chart,
      populationKey,
      remotenessCategories,
      getRemotenessComposition,
      "knownTotal",
      "q5-remoteness-segment",
      () => selectedRemotenessCategory,
      showRemotenessTooltip,
      false
    );
  }

  // Reposition pinned tooltips after chart marks are recreated or resized.
  function refreshPinnedTooltips() {
    if (pinnedRoadMark) {
      const chart = roadChartsByPopulation.get(pinnedRoadMark.populationKey);
      const mark = d3.select(chart).selectAll(".q5-stack-segment")
        .filter((segment) => segment.key === pinnedRoadMark.key
          && segment.data.population === pinnedRoadMark.population)
        .node();
      if (mark) showRoadTooltip(d3.select(mark).datum(), chart, mark, false, true);
    }
    if (pinnedRemotenessMark) {
      const chart = remotenessChartsByPopulation.get(pinnedRemotenessMark.populationKey);
      const mark = d3.select(chart).selectAll(".q5-remoteness-segment")
        .filter((segment) => segment.key === pinnedRemotenessMark.key
          && segment.data.population === pinnedRemotenessMark.population)
        .node();
      if (mark) showRemotenessTooltip(d3.select(mark).datum(), chart, mark, false, true);
    }
  }

  // Refresh all population-specific charts from the current filter.
  function render() {
    populations.forEach(({ key }) => {
      drawRoadUserComposition(roadChartsByPopulation.get(key), key);
      drawRemotenessComposition(remotenessChartsByPopulation.get(key), key);
    });
    drawDendrogram();
    refreshPinnedTooltips();
    document.dispatchEvent(new CustomEvent("firstnations:change", { detail: { year: selectedYear } }));
  }

  // Keep pinned tooltips open only while clicks remain on their associated marks.
  document.addEventListener("click", (event) => {
    const path = event.composedPath();
    const clickedRoadMark = path.some((target) =>
      target instanceof Element && target.matches(".q5-stack-segment")
    );
    const clickedRemotenessMark = path.some((target) =>
      target instanceof Element && target.matches(".q5-remoteness-segment")
    );
    if (!clickedRoadMark) hideRoadTooltip();
    if (!clickedRemotenessMark) hideRemotenessTooltip();
  });

  render();
  // Redraw the tree and charts when their containers change size.
  const resizeObserver = new ResizeObserver(() => {
    window.cancelAnimationFrame(resizeFrame);
    resizeFrame = window.requestAnimationFrame(render);
  });
  resizeObserver.observe(treeContainer);
  resizeObserver.observe(chartLeaves);
  [...roadCharts, ...remotenessCharts].forEach((chart) => resizeObserver.observe(chart));
})();