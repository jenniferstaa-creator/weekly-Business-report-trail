const path = require("path");
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const OpenAI = require("openai");

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

const PORT = process.env.PORT || 3000;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const openai = OPENAI_API_KEY
  ? new OpenAI({ apiKey: OPENAI_API_KEY })
  : null;

app.use(
  cors({
    origin: true,
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(express.static(__dirname));

function isNumeric(value) {
  if (value === null || value === undefined) return false;
  const trimmed = String(value).trim();
  if (!trimmed || trimmed.toLowerCase() === "nan") return false;
  return !isNaN(Number(trimmed));
}

function parseMoney(value) {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  if (!s) return null;
  const cleaned = s
    .replace(/\$/g, "")
    .replace(/,/g, "")
    .replace(/\s/g, "")
    .replace(/[()]/g, (m) => (m === "(" ? "-" : ""));
  if (!isNumeric(cleaned)) return null;
  return Number(cleaned);
}

function normalizeHeader(header) {
  return String(header || "")
    .trim()
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function looksLikeDate(value) {
  if (!value) return false;
  const s = String(value).trim();
  if (!s) return false;
  const t = Date.parse(s);
  return Number.isFinite(t);
}

function parseCSV(text) {
  const input = String(text ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");

  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (inQuotes) {
      if (ch === '"') {
        const next = input[i + 1];
        if (next === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      continue;
    }

    if (ch === ",") {
      row.push(cell);
      cell = "";
      continue;
    }

    if (ch === "\n") {
      row.push(cell);
      cell = "";
      const isAllEmpty = row.every((c) => String(c ?? "").trim() === "");
      if (!isAllEmpty) rows.push(row.map((c) => String(c ?? "").trim()));
      row = [];
      continue;
    }

    cell += ch;
  }

  row.push(cell);
  const isAllEmpty = row.every((c) => String(c ?? "").trim() === "");
  if (!isAllEmpty) rows.push(row.map((c) => String(c ?? "").trim()));

  if (rows.length === 0) {
    throw new Error("The CSV appears to be empty.");
  }

  const headers = rows[0].map((h, idx) => (h ? h : `col_${idx + 1}`));
  const dataRows = rows.slice(1);

  const objects = dataRows.map((r) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? "";
    });
    return obj;
  });

  return { headers, rows: objects };
}

function inferColumnTypes(headers, rows) {
  const stats = {};

  headers.forEach((h) => {
    const key = h || "untitled";
    stats[key] = {
      header: key,
      numeric: 0,
      nonEmpty: 0,
      total: 0,
      min: null,
      max: null,
    };
  });

  rows.forEach((row) => {
    headers.forEach((h, idx) => {
      const key = h || "untitled";
      const raw = row[h || `col_${idx + 1}`];
      const value = raw === undefined ? "" : raw;
      const col = stats[key];
      col.total += 1;
      if (value !== "" && value !== null && value !== undefined) {
        col.nonEmpty += 1;
      }
      if (isNumeric(value)) {
        col.numeric += 1;
        const n = Number(value);
        if (col.min === null || n < col.min) col.min = n;
        if (col.max === null || n > col.max) col.max = n;
      }
    });
  });

  return stats;
}

function mapBusinessColumns(headers, rows) {
  const normalized = headers.map((h) => ({ raw: h, norm: normalizeHeader(h) }));

  function findHeader(matchers) {
    for (const h of normalized) {
      if (!h.norm) continue;
      if (matchers.some((m) => (m instanceof RegExp ? m.test(h.norm) : h.norm === m))) {
        return h.raw;
      }
    }
    return null;
  }

  const dateHeader =
    findHeader([/^date$/, /^week$/, /week\s*start/, /week\s*ending/, /period/]) ||
    (() => {
      // fallback: pick a column where most values look like a date
      for (const h of headers) {
        let ok = 0;
        let seen = 0;
        for (const r of rows.slice(0, 30)) {
          const v = r[h];
          if (v === "" || v === null || v === undefined) continue;
          seen += 1;
          if (looksLikeDate(v)) ok += 1;
        }
        if (seen >= 3 && ok / seen >= 0.6) return h;
      }
      return null;
    })();

  const regionHeader = findHeader([/^region$/, /geo/, /country/, /market/, /territory/, /area/]);
  const revenueHeader = findHeader([/^revenue$/, /sales/, /income/, /gmv/, /bookings/]);
  const costsHeader = findHeader([/^cost$/, /^costs$/, /expense/, /spend/, /cogs/]);
  const notesHeader = findHeader([/^notes$/, /^note$/, /comment/, /remark/, /details/]);

  return {
    dateHeader,
    regionHeader,
    revenueHeader,
    costsHeader,
    notesHeader,
    mapped: {
      date: dateHeader,
      region: regionHeader,
      revenue: revenueHeader,
      costs: costsHeader,
      notes: notesHeader,
    },
  };
}

function buildWeeklyBusinessDataset(headers, rows) {
  const mapping = mapBusinessColumns(headers, rows);

  const cleanedRows = rows.map((r) => {
    const dateRaw = mapping.dateHeader ? r[mapping.dateHeader] : "";
    const regionRaw = mapping.regionHeader ? r[mapping.regionHeader] : "";
    const revenueRaw = mapping.revenueHeader ? r[mapping.revenueHeader] : "";
    const costsRaw = mapping.costsHeader ? r[mapping.costsHeader] : "";
    const notesRaw = mapping.notesHeader ? r[mapping.notesHeader] : "";

    const dateIso = looksLikeDate(dateRaw) ? new Date(Date.parse(dateRaw)).toISOString().slice(0, 10) : null;
    const region = String(regionRaw || "").trim() || null;
    const revenue = parseMoney(revenueRaw);
    const costs = parseMoney(costsRaw);
    const notes = String(notesRaw || "").trim() || null;

    const profit = revenue === null && costs === null ? null : (revenue ?? 0) - (costs ?? 0);
    const margin =
      revenue && Number.isFinite(revenue) && revenue !== 0 && profit !== null
        ? profit / revenue
        : null;

    return {
      date: dateIso,
      region,
      revenue,
      costs,
      profit: profit === null ? null : Number(profit.toFixed(2)),
      margin: margin === null ? null : Number(margin.toFixed(4)),
      notes,
    };
  });

  const usable = cleanedRows.filter((r) => r.date || r.region || r.revenue !== null || r.costs !== null || r.notes);

  const totals = usable.reduce(
    (acc, r) => {
      if (r.revenue !== null) acc.revenue += r.revenue;
      if (r.costs !== null) acc.costs += r.costs;
      return acc;
    },
    { revenue: 0, costs: 0 }
  );
  const profit = totals.revenue - totals.costs;
  const margin = totals.revenue !== 0 ? profit / totals.revenue : null;

  const byRegion = new Map();
  for (const r of usable) {
    const key = r.region || "Unspecified";
    const cur = byRegion.get(key) || { revenue: 0, costs: 0, rows: 0 };
    if (r.revenue !== null) cur.revenue += r.revenue;
    if (r.costs !== null) cur.costs += r.costs;
    cur.rows += 1;
    byRegion.set(key, cur);
  }
  const regionRollup = Array.from(byRegion.entries())
    .map(([region, v]) => ({
      region,
      revenue: Number(v.revenue.toFixed(2)),
      costs: Number(v.costs.toFixed(2)),
      profit: Number((v.revenue - v.costs).toFixed(2)),
      margin: v.revenue !== 0 ? Number(((v.revenue - v.costs) / v.revenue).toFixed(4)) : null,
      rows: v.rows,
    }))
    .sort((a, b) => (b.revenue - a.revenue) || (b.profit - a.profit));

  const dates = usable.map((r) => r.date).filter(Boolean).sort();
  const dateRange = dates.length ? { start: dates[0], end: dates[dates.length - 1] } : null;

  return {
    mapping,
    cleanedRows,
    summary: {
      dateRange,
      totals: {
        revenue: Number(totals.revenue.toFixed(2)),
        costs: Number(totals.costs.toFixed(2)),
        profit: Number(profit.toFixed(2)),
        margin: margin === null ? null : Number(margin.toFixed(4)),
      },
      regionRollupTop: regionRollup.slice(0, 8),
      rowCount: cleanedRows.length,
      usableRowCount: usable.length,
    },
  };
}

app.post("/api/parse-csv", upload.single("file"), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded." });
    }
    const text = req.file.buffer.toString("utf8");
    const { headers, rows } = parseCSV(text);
    const stats = inferColumnTypes(headers, rows);
    const business = buildWeeklyBusinessDataset(headers, rows);

    const meta = {
      fileName: req.file.originalname,
      sizeBytes: req.file.size,
      rowCount: rows.length,
      colCount: headers.length,
    };

    return res.json({
      headers,
      rows,
      stats,
      meta,
      business,
    });
  } catch (err) {
    console.error(err);
    return res
      .status(400)
      .json({ error: err instanceof Error ? err.message : "Parse failed." });
  }
});

app.post("/api/generate-report", async (req, res) => {
  try {
    if (!openai) {
      return res.status(500).json({
        error:
          "OPENAI_API_KEY is not set. Please configure it in your environment.",
      });
    }

    const { headers, rows, stats, meta, business } = req.body || {};
    if (!headers || !rows || !stats) {
      return res.status(400).json({
        error: "Missing headers, rows, or stats in request body.",
      });
    }

    const businessSummary = business?.summary || null;
    const businessMapping = business?.mapping?.mapped || null;
    const cleanedSample = Array.isArray(business?.cleanedRows)
      ? business.cleanedRows.slice(0, 40)
      : [];

    const prompt = [
      "You are an analyst generating an AI Weekly Business Report from a CSV upload.",
      "You receive raw tabular data plus a cleaned business view with mapped fields (date, region, revenue, costs, notes).",
      "Return STRICT JSON only (no markdown, no backticks, no extra text) with this shape:",
      "",
      "{",
      '  "executiveSummary": string,',
      '  "keyInsights": string[],',
      '  "recommendedActions": string[],',
      '  "businessReport": string',
      "}",
      "",
      "Requirements:",
      "- executiveSummary: 4–7 sentences, business-focused, plain language.",
      "- keyInsights: 3–5 bullets. Be specific: mention week/date range and regional differences when possible.",
      "- recommendedActions: EXACTLY 3 bullets, written as SMART actions (specific, measurable, actionable, time-bound) and each explicitly assigned to an owner role.",
      "- For each recommendedActions bullet, include: (1) the role in ALL CAPS in brackets at the start (e.g., '[OPS MANAGER]'), (2) a strong verb, (3) a clear metric/target or threshold, and (4) a time horizon (e.g., 'this week', 'by next Friday').",
      "- Example format: \"[SALES LEAD] Reallocate 10–15% of paid budget from Region B to Region A this week to preserve a minimum 35% margin while keeping revenue flat.\"",
      "- businessReport: a concise report (120–220 words) with headings embedded as plain text, suitable for pasting into Notion.",
      "- If key fields are missing, adapt (describe what is missing and proceed with best-effort insights).",
      "- Output must be valid JSON.",
      "",
      "Dataset metadata:",
      JSON.stringify(meta || {}, null, 2),
      "",
      "Headers:",
      JSON.stringify(headers, null, 2),
      "",
      "Column stats:",
      JSON.stringify(stats, null, 2),
      "",
      "Business field mapping (may contain nulls):",
      JSON.stringify(businessMapping, null, 2),
      "",
      "Business rollup summary (if available):",
      JSON.stringify(businessSummary, null, 2),
      "",
      "Cleaned business rows sample (first 40 max):",
      JSON.stringify(cleanedSample, null, 2),
    ].join("\n");

    const response = await openai.responses.create({
      model: "gpt-5",
      input: prompt,
    });

    const outputText =
      response.output_text ||
      (response.output &&
        response.output[0] &&
        response.output[0].content &&
        response.output[0].content[0] &&
        response.output[0].content[0].text &&
        (response.output[0].content[0].text.value ||
          response.output[0].content[0].text));

    if (!outputText) {
      return res
        .status(500)
        .json({ error: "OpenAI response did not contain text output." });
    }

    let parsed;
    try {
      parsed = JSON.parse(outputText);
    } catch (e) {
      console.error("Failed to parse JSON from OpenAI:", e, outputText);
      return res.status(500).json({
        error:
          "OpenAI returned a non-JSON response. Check server logs for details.",
      });
    }

    return res.json(parsed);
  } catch (err) {
    console.error("Error generating report:", err);
    return res.status(500).json({
      error:
        err instanceof Error ? err.message : "Failed to generate AI report.",
    });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, () => {
  console.log(`CSV Insight backend listening on http://localhost:${PORT}`);
});

