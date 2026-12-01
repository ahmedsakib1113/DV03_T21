// Homepage map: Australian states and territories shaded by 2021 hospitalisations.
// Counts are not adjusted for population, so the larger states are darker partly because more people live there.
//
// D3 draws this map: d3.json loads the GeoJSON, d3.geoMercator + d3.geoPath project and draw the states,
// d3.scaleSequential colours them, and data joins create one path and one label per state.

import { loadCsv, showError, interactiveMarks, responsive, svgFor, format, COLOURS } from "./utils.js";

const d3 = window.d3;
const YEAR = 2021;
// Small states get their label placed beside the shape so it stays readable.
const LABEL_OFFSET = { ACT: [26, 8], Vic: [0, 4], Tas: [0, 0] };

export async function initHomepageMap() {
  const container = document.getElementById("hero-map");
  let geo;
  let counts;
  try {
    [geo, counts] = await Promise.all([
      // D3: d3.json loads the state boundaries (GeoJSON).
      d3.json("assets/australia-states.geojson"),
      loadCsv("data/state_hospitalisations_2011_2021.csv", (d) => ({ state: d.State, year: +d.Year, count: +d.Hospitalisations }))
    ]);
  } catch (error) {
    showError(container, error);
    return;
  }

  const byState = new Map(counts.filter((d) => d.year === YEAR).map((d) => [d.state, d.count]));
  // D3: scaleSequential + interpolateRgb turn a count into a shade of teal.
  const colour = d3.scaleSequential([0, d3.max(byState.values())], d3.interpolateRgb(COLOURS.light, COLOURS.primary));
  const countOf = (f) => byState.get(f.properties.code);

  responsive(container, (width) => {
    const height = Math.round(width * 0.86);
    const svg = svgFor(container, width, height).attr("aria-label", `Map of Australia shaded by ${YEAR} hospitalisations in each state and territory`);
    svg.selectAll("*").remove();

    // D3: geoMercator projects longitude/latitude to pixels; fitSize scales it to the container; geoPath turns each state into an SVG path.
    const projection = d3.geoMercator().fitSize([width, height], geo);
    const path = d3.geoPath(projection);

    // D3: data join: one <path> per state.
    const shapes = svg.append("g").selectAll("path").data(geo.features).join("path")
      .attr("d", path)
      .attr("fill", (f) => colour(countOf(f)))
      .attr("stroke", "#ffffff")
      .attr("stroke-width", 1.2);

    interactiveMarks(shapes, {
      labelFn: (f) => `${f.properties.name}: ${format.count(countOf(f))} hospitalisations in ${YEAR}`,
      tipFn: (f) => `<strong>${f.properties.name}</strong>${format.count(countOf(f))} hospitalisations in ${YEAR}`,
      onSelect: () => {}
    });

    // D3: data join: one label per state, placed at path.centroid (the state's centre).
    const labels = svg.append("g").attr("class", "map-labels").selectAll("text").data(geo.features).join("text")
      .attr("transform", (f) => {
        const [x, y] = path.centroid(f);
        const [dx, dy] = LABEL_OFFSET[f.properties.code] || [0, 0];
        return `translate(${x + dx},${y + dy})`;
      })
      .attr("text-anchor", (f) => (f.properties.code === "ACT" ? "start" : "middle"))
      .attr("fill", (f) => (d3.lab(colour(countOf(f))).l < 60 && f.properties.code !== "ACT" ? "#ffffff" : COLOURS.dark));
    labels.append("tspan").attr("x", 0).attr("class", "map-code").text((f) => f.properties.code);
    labels.append("tspan").attr("x", 0).attr("dy", "1.15em").attr("class", "map-count").text((f) => format.count(countOf(f)));
  });
}
