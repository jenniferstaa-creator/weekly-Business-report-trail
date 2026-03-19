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

  const missing = [];
  if (!mapping.dateHeader) missing.push("date/week");
  if (!mapping.regionHeader) missing.push("region/market");
  if (!mapping.revenueHeader) missing.push("revenue/sales");
  if (!mapping.costsHeader) missing.push("costs/expenses");
  if (missing.length) {
    throw new Error(
      [
        "Unsupported CSV format.",
        "This app expects weekly business data with columns for:",
        "date (week start or date), region (e.g., NA/EMEA/APAC), revenue, costs (notes optional).",
        `We couldn't map: ${missing.join(", ")}.`,
        "Please export your weekly business metrics (not a balance sheet or account list) and try again.",
      ].join(" ")
    );
  }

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

  const revenueLikeCount = cleanedRows.filter((r) => typeof r.revenue === "number").length;
  const costsLikeCount = cleanedRows.filter((r) => typeof r.costs === "number").length;
  const dateLikeCount = cleanedRows.filter((r) => r.date).length;

  const rowCount = cleanedRows.length || 0;
  if (rowCount < 2) {
    throw new Error("Your CSV needs at least 2 data rows (including headers).");
  }

  // If we mapped columns but the values don't look numeric/date-like, treat it as incompatible.
  const dateFillRate = rowCount ? dateLikeCount / rowCount : 0;
  if (dateFillRate < 0.5) {
    throw new Error(
      "Unsupported CSV format: the date column doesn't look like valid week dates. Use YYYY-MM-DD (or another format your system exports consistently)."
    );
  }

  if (revenueLikeCount < 1 && costsLikeCount < 1) {
    throw new Error(
      "Unsupported CSV format: revenue/costs values weren't recognized as numbers. Export revenue and costs as numeric fields (e.g., 12345 or 12,345)."
    );
  }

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

function fmtK(n) {
  if (n == null || !Number.isFinite(n)) return "n/a";
  if (n >= 1000) return `$${(n / 1000).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

function computeStructuredInsights(business) {
  const summary = business?.summary || null;
  const cleanedRows = Array.isArray(business?.cleanedRows) ? business.cleanedRows : [];
  const totals = summary?.totals || { revenue: 0, costs: 0, profit: 0, margin: null };
  const dateRange = summary?.dateRange || null;
  const regionRollup = summary?.regionRollupTop || [];

  const result = {
    totals: { ...totals },
    dateRange,
    confidence: "medium",
    wow: null,
    regions: [],
    bestRegion: null,
    worstRegion: null,
    keyFacts: [],
  };

  if (regionRollup.length > 0) {
    result.bestRegion = { region: regionRollup[0].region, revenue: regionRollup[0].revenue };
    result.worstRegion = {
      region: regionRollup[regionRollup.length - 1].region,
      revenue: regionRollup[regionRollup.length - 1].revenue,
    };
    result.keyFacts.push(`Best region: ${result.bestRegion.region} (${fmtK(result.bestRegion.revenue)})`);
    if (regionRollup.length > 1) {
      result.keyFacts.push(`Worst region: ${result.worstRegion.region} (${fmtK(result.worstRegion.revenue)})`);
    }
  }

  const byDateTotals = new Map();
  for (const r of cleanedRows) {
    if (!r.date) continue;
    const cur = byDateTotals.get(r.date) || { revenue: 0, costs: 0 };
    if (typeof r.revenue === "number") cur.revenue += r.revenue;
    if (typeof r.costs === "number") cur.costs += r.costs;
    byDateTotals.set(r.date, cur);
  }

  const dateKeys = Array.from(byDateTotals.keys()).sort();
  const hasWoW = dateKeys.length >= 2;
  if (hasWoW) {
    const latest = dateKeys[dateKeys.length - 1];
    const prior = dateKeys[dateKeys.length - 2];
    const latestTotals = byDateTotals.get(latest);
    const prevTotals = byDateTotals.get(prior);

    const deltaPct = (curr, prevVal) => {
      if (!prevVal || prevVal === 0 || !Number.isFinite(prevVal)) return null;
      return (curr - prevVal) / prevVal;
    };

    const revenuePct = deltaPct(latestTotals.revenue, prevTotals.revenue);
    const costPct = deltaPct(latestTotals.costs, prevTotals.costs);

    result.wow = {
      revenuePct,
      costPct,
      latestWeek: latest,
      priorWeek: prior,
      latestRevenue: latestTotals.revenue,
      priorRevenue: prevTotals.revenue,
      latestCosts: latestTotals.costs,
      priorCosts: prevTotals.costs,
    };

    const revLabel = revenuePct != null ? `${revenuePct >= 0 ? "+" : ""}${(revenuePct * 100).toFixed(1)}%` : "n/a";
    result.keyFacts.unshift(`Revenue ${revLabel} WoW (${fmtK(latestTotals.revenue)} vs ${fmtK(prevTotals.revenue)})`);
    if (costPct != null) {
      const costLabel = `${costPct >= 0 ? "+" : ""}${(costPct * 100).toFixed(1)}%`;
      result.keyFacts.push(`Costs ${costLabel} WoW (${fmtK(latestTotals.costs)} vs ${fmtK(prevTotals.costs)})`);
    }
  }

  const byRegionByDate = new Map();
  for (const r of cleanedRows) {
    if (!r.region && !r.date) continue;
    const key = r.region || "Unspecified";
    let regionMap = byRegionByDate.get(key);
    if (!regionMap) {
      regionMap = new Map();
      byRegionByDate.set(key, regionMap);
    }
    const d = r.date || "unknown";
    const cur = regionMap.get(d) || { revenue: 0, costs: 0 };
    if (typeof r.revenue === "number") cur.revenue += r.revenue;
    if (typeof r.costs === "number") cur.costs += r.costs;
    regionMap.set(d, cur);
  }

  const totalRev = totals.revenue || 0;
  const regionsToInclude = regionRollup.slice(0, 6);
  for (const rr of regionsToInclude) {
    const region = rr.region;
    const regionMap = byRegionByDate.get(region);
    let revenueWoWPct = null;
    let costWoWPct = null;
    if (regionMap && hasWoW && dateKeys.length >= 2) {
      const latest = dateKeys[dateKeys.length - 1];
      const prior = dateKeys[dateKeys.length - 2];
      const latestData = regionMap.get(latest);
      const priorData = regionMap.get(prior);
      if (latestData && priorData && priorData.revenue) {
        revenueWoWPct = (latestData.revenue - priorData.revenue) / priorData.revenue;
      }
      if (latestData && priorData && priorData.costs) {
        costWoWPct = (latestData.costs - priorData.costs) / priorData.costs;
      }
    }

    const pctOfTotal = totalRev > 0 ? (rr.revenue / totalRev) * 100 : null;
    let fact = `${region}: ${fmtK(rr.revenue)}`;
    if (revenueWoWPct != null) {
      fact += ` (${revenueWoWPct >= 0 ? "+" : ""}${(revenueWoWPct * 100).toFixed(1)}% WoW)`;
    }
    if (pctOfTotal != null) {
      fact += `, ${pctOfTotal.toFixed(0)}% of total`;
    }
    result.keyFacts.push(fact);
    result.regions.push({
      region: rr.region,
      revenue: rr.revenue,
      costs: rr.costs,
      profit: rr.profit,
      revenueWoWPct,
      costWoWPct,
    });
  }

  if (hasWoW && cleanedRows.length >= 6 && dateKeys.length >= 2) {
    result.confidence = "high";
  } else if (cleanedRows.length >= 2 && (totals.revenue > 0 || totals.costs > 0)) {
    result.confidence = "medium";
  } else {
    result.confidence = "low";
  }

  return result;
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

    const { headers, rows, business, meta } = req.body || {};
    let businessData = business;
    if (!businessData?.summary && headers && Array.isArray(rows) && rows.length > 0) {
      try {
        businessData = buildWeeklyBusinessDataset(headers, rows);
      } catch (e) {
        return res.status(400).json({
          error: "Could not build business view from data. " + (e.message || "Parse failed."),
        });
      }
    }
    if (!businessData?.summary) {
      return res.status(400).json({
        error: "Missing business data in request body. Upload or parse CSV first.",
      });
    }

    const insights = computeStructuredInsights(businessData);

    const prompt = [
      "You write executive weekly updates. Turn this structured summary into natural language. Use the exact numbers provided. Output valid JSON only.",
      "",
      "Input summary:",
      JSON.stringify(insights, null, 2),
      "",
      "Output shape:",
      "{",
      '  "keyTakeaway": "one sentence - headline decision or insight",',
      '  "executiveSummary": "3-5 short sentences",',
      '  "keyInsights": [{ "text": "quantified insight", "reason": "basis e.g. From WoW by region" }],',
      '  "recommendedActions": ["[ROLE] Action by [when] — outcome", "[ROLE] ...", "[ROLE] ..."],',
      '  "businessReport": "short memo: Headline, Key changes, Risks, Next steps"',
      "}",
      "",
      "Rules: Use numbers from input. Be concise. No filler. keyInsights: 3-5 items. recommendedActions: EXACTLY 3. Tone: confident, factual, executive.",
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

    parsed.confidence = insights.confidence;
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

