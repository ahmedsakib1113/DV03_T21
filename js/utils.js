// Shared helpers used by every chart module: data loading, number formats,
// the toggle and year buttons, the tooltip, keyboard-accessible marks, resizing and colours.
//
// D3 (v7, assets/vendor/d3.v7.min.js) is used here for number formatting (d3.format), CSV loading (d3.csv),
// the year range (d3.range) and data joins that build buttons and SVGs (d3.select / selectAll / data / join).

const d3 = window.d3;

// D3: d3.format turns numbers into display text (thousands separators, one decimal place).
export const format = {
  count: d3.format(","),
  pct: (value) => `${d3.format(".1f")(value)}%`,
  // Percentage-point change with an explicit sign, e.g. "+6.4 pp" or "−1.2 pp".
  pp: (value) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${d3.format(".1f")(Math.abs(value))} pp`,
  signedPct: (value) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${d3.format(".1f")(Math.abs(value))}%`
};

// Load a KNIME CSV export and convert each row with rowFn.
export async function loadCsv(path, rowFn) {
  // D3: d3.csv fetches and parses a CSV file; rowFn converts each row's text into numbers.
  const rows = await d3.csv(path, rowFn);
  if (!rows.length) throw new Error(`No rows found in ${path}`);
  return rows;
}

// Replace a chart with a readable message if its data cannot be loaded.
export function showError(container, error) {
  console.error(error);
  // D3: d3.select picks the chart container so the error message replaces its contents.
  d3.select(container).html("")
    .append("p")
    .attr("class", "chart-message")
    .text("This chart could not load its data. Open the site through a local web server (for example VS Code Live Server) or the deployed Vercel link.");
}

// Build a group of toggle buttons. options = [{ value, label }].
export function makeToggle(container, options, initialValue, onChange) {
  // D3: data join: selectAll + data + join creates one <button> per option and keeps them in sync.
  const buttons = d3.select(container)
    .selectAll("button")
    // D3: data join: one <button> per option (selectAll + data + join creates, updates or removes buttons).
    .data(options)
    .join("button")
    .attr("type", "button")
    .text((d) => d.label)
    .attr("aria-pressed", (d) => String(d.value === initialValue))
    .on("click", (event, d) => {
      buttons.attr("aria-pressed", (o) => String(o.value === d.value));
      onChange(d.value);
    });
  return buttons;
}

// One tooltip element is shared by all charts.
const tooltipEl = document.getElementById("tooltip");

const tooltip = {
  show(html, event) {
    tooltipEl.innerHTML = html;
    tooltipEl.hidden = false;
    // Mouse events give a pointer position; keyboard focus uses the element's box.
    let x;
    let y;
    if (event && "clientX" in event && event.clientX) {
      x = event.clientX;
      y = event.clientY;
    } else {
      const box = event.target.getBoundingClientRect();
      x = box.left + box.width / 2;
      y = box.top;
    }
    const tipBox = tooltipEl.getBoundingClientRect();
    const left = Math.min(window.innerWidth - tipBox.width - 8, Math.max(8, x + 14));
    const top = y - tipBox.height - 12 < 8 ? y + 18 : y - tipBox.height - 12;
    tooltipEl.style.left = `${left}px`;
    tooltipEl.style.top = `${top}px`;
  },
  hide() {
    tooltipEl.hidden = true;
  }
};

// Make SVG marks reachable by keyboard and screen readers.
// labelFn returns the spoken label; onSelect runs on click, Enter or Space.
export function interactiveMarks(selection, { labelFn, tipFn, onSelect }) {
  selection
    .classed("mark", true)
    .attr("tabindex", 0)
    .attr("role", "button")
    .attr("aria-label", labelFn)
    // D3: selection.on attaches mouse, focus and keyboard handlers to every mark; d is the mark's bound data.
    .on("mouseenter mousemove focus", (event, d) => tooltip.show(tipFn(d), event))
    .on("mouseleave blur", () => tooltip.hide())
    .on("click", (event, d) => onSelect(d))
    .on("keydown", (event, d) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onSelect(d);
      }
    });
}

// Call draw(width) now and again whenever the container width changes.
export function responsive(container, draw) {
  let lastWidth = 0;
  const redraw = () => {
    const width = Math.round(container.getBoundingClientRect().width);
    if (width > 0 && width !== lastWidth) {
      lastWidth = width;
      draw(width);
    }
  };
  new ResizeObserver(redraw).observe(container);
  redraw();
  // Lets a chart force a redraw after its settings change.
  return () => { lastWidth = 0; redraw(); };
}

// Create (or reuse) a responsive SVG inside a container.
export function svgFor(container, width, height) {
  // D3: data([null]) + join makes exactly one <svg> per container: created the first time, reused after.
  return d3.select(container)
    .selectAll("svg")
    .data([null])
    .join("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("role", "group");
}

// Year buttons shared by the Road users, Hospital burden and States charts:
// one "2011–2021" button for the whole period, then one button per year.
export const PERIOD = "2011-2021";
// D3: d3.range builds the list of years 2011–2021.
export const YEARS = d3.range(2011, 2022);

// On narrow screens CSS swaps the twelve buttons for one dropdown; both stay in sync.
export function makeYearFilter(container, initialValue, onChange) {
  const options = [{ value: PERIOD, label: "2011–2021" }, ...YEARS.map((year) => ({ value: year, label: String(year) }))];
  let select;
  const choose = (value) => {
    buttons.attr("aria-pressed", (o) => String(o.value === value));
    select.property("value", String(value));
    onChange(value);
  };
  // D3: data join: selectAll + data + join creates one <button> per option and keeps them in sync.
  const buttons = d3.select(container)
    .selectAll("button")
    .data(options)
    .join("button")
    .attr("class", "year-button")
    .attr("type", "button")
    .text((d) => d.label)
    .attr("aria-pressed", (d) => String(d.value === initialValue))
    .on("click", (event, d) => choose(d.value));
  // D3: data([null]) + join makes exactly one <select>; a second join adds one <option> per year.
  select = d3.select(container)
    .selectAll("select")
    .data([null])
    .join("select")
    .attr("class", "year-select")
    .attr("aria-label", container.getAttribute("aria-label") || "Select a year")
    .on("change", (event) => choose(event.target.value === PERIOD ? PERIOD : +event.target.value));
  select.selectAll("option").data(options).join("option")
    .attr("value", (d) => String(d.value))
    .text((d) => d.label);
  select.property("value", String(initialValue));
  return buttons;
}

export const periodLabel = (value) => (value === PERIOD ? "2011–2021" : String(value));

// One colour set for every chart built in this folder.
export const COLOURS = {
  primary: "#16796c",   // main marks
  accent: "#c2621d",    // selected mark / second measure
  dark: "#103544",
  light: "#e6f2ef",
  neutral: "#f4f7f6"
};
