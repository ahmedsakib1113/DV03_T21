// Shared helpers used by every chart module: data loading, number formats,
// the toggle buttons, the tooltip, keyboard-accessible marks, resizing and data tables.

const d3 = window.d3;

export const format = {
  count: d3.format(","),
  pct: (value) => `${d3.format(".1f")(value)}%`,
  // Percentage-point change with an explicit sign, e.g. "+6.4 pp" or "−1.2 pp".
  pp: (value) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${d3.format(".1f")(Math.abs(value))} pp`,
  signedPct: (value) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${d3.format(".1f")(Math.abs(value))}%`
};

// Load a KNIME CSV export and convert each row with rowFn.
export async function loadCsv(path, rowFn) {
  const rows = await d3.csv(path, rowFn);
  if (!rows.length) throw new Error(`No rows found in ${path}`);
  return rows;
}

// Replace a chart with a readable message if its data cannot be loaded.
export function showError(container, error) {
  console.error(error);
  d3.select(container).html("")
    .append("p")
    .attr("class", "chart-message")
    .text("This chart could not load its data. Open the site through a local web server (for example VS Code Live Server) or the deployed Vercel link.");
}

// Build a group of toggle buttons. options = [{ value, label }].
export function makeToggle(container, options, initialValue, onChange) {
  const buttons = d3.select(container)
    .selectAll("button")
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

export const tooltip = {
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
  return d3.select(container)
    .selectAll("svg")
    .data([null])
    .join("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("role", "group");
}

// Accessible data table for screen-reader users and anyone who prefers exact numbers.
// columns = [{ label, value: (row) => text }]
export function renderTable(container, columns, rows) {
  const table = d3.select(container).html("").append("table");
  table.append("thead").append("tr")
    .selectAll("th").data(columns).join("th")
    .attr("scope", "col").text((c) => c.label);
  table.append("tbody")
    .selectAll("tr").data(rows).join("tr")
    .selectAll("td").data((row) => columns.map((c) => c.value(row))).join("td")
    .text((v) => v);
}

// Write text into an element by id (used for the insight panels).
export function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}
