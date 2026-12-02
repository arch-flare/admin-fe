"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";
import api from "@/utils/api";

const TrafficChart = dynamic(() => import("react-apexcharts"), { ssr: false });
const siteUrl = (process.env.NEXT_PUBLIC_API_URL || "https://archflaire.com/api/").replace(/\/api\/?$/, "");
const number = new Intl.NumberFormat("en-KE");
const date = new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeZone: "UTC" });

const panel = "min-w-0 rounded-sm border border-stroke bg-white p-5 shadow-default dark:border-strokedark dark:bg-boxdark";
const heading = "text-lg font-semibold text-black dark:text-white";
const input = "rounded border border-stroke bg-transparent px-3 py-2 text-sm text-black dark:border-strokedark dark:bg-boxdark dark:text-white";

type Metric = "sessions" | "views" | "clicks";
type Counts = Record<Metric, number>;
type Ranked<Key extends string> = Counts & Record<Key, string>;
type Range = { start: string; end: string };

interface Report {
  range: Range;
  totals: Counts & { orders: number; consultation_requests: number };
  trend: Ranked<"date">[];
  pages: Ranked<"path">[];
  pages_by_clicks: Ranked<"path">[];
  products: Ranked<"path">[];
  articles: Ranked<"path">[];
  click_targets: Ranked<"target">[];
  sources: Ranked<"source" | "medium">[];
  referrers: Ranked<"referrer">[];
  campaigns: Ranked<"campaign" | "source" | "medium">[];
  landing_pages: Ranked<"landing_page">[];
  devices: Ranked<"device">[];
}

const chartOptions: ApexOptions = {
  chart: { fontFamily: "Satoshi, sans-serif", toolbar: { show: false }, animations: { enabled: false } },
  colors: ["#3C50E0", "#0891b2", "#ca8a04"],
  stroke: { width: 2, curve: "straight" },
  dataLabels: { enabled: false },
  grid: { borderColor: "#8896ab30" },
  xaxis: { type: "datetime" },
  yaxis: { min: 0, decimalsInFloat: 0 },
  tooltip: { x: { format: "dd MMM yyyy" } },
  legend: { position: "top", horizontalAlign: "left" },
};

const trafficMetrics: { key: Metric; label: string }[] = [
  { key: "sessions", label: "Sessions" },
  { key: "views", label: "Page views" },
  { key: "clicks", label: "Clicks" },
];

const contentMetrics: typeof trafficMetrics = [
  { key: "views", label: "Views" },
  { key: "clicks", label: "Link clicks" },
];

const actionNames: Record<string, string> = {
  "add-to-cart": "Add to cart",
  "place-order": "Place order",
  "send-consultation-request": "Send consultation request",
  phone: "Phone link",
  email: "Email link",
  whatsapp: "WhatsApp link",
};

interface TableRow {
  label: string;
  detail?: string;
  path?: string;
  counts: Counts;
}

function Ranking({ title, rows, columns }: {
  title: string;
  rows: TableRow[];
  columns: typeof trafficMetrics;
}) {
  return (
    <section className={panel}>
      <h3 className={heading}>{title}</h3>
      {rows.length ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm" aria-label={title}>
            <thead>
              <tr className="border-b border-stroke dark:border-strokedark">
                <th scope="col" className="py-2 text-left font-medium">{title}</th>
                {columns.map(({ key, label }) => (
                  <th scope="col" key={key} className="whitespace-nowrap py-2 pl-3 text-right font-medium">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-stroke dark:divide-strokedark">
              {rows.map(({ label, detail, path, counts }) => (
                <tr key={`${label}:${detail || path || ""}`}>
                  <th scope="row" className="break-words py-2.5 pr-2 text-left font-medium text-black dark:text-white">
                    {path ? (
                      <a href={siteUrl + path} target="_blank" rel="noreferrer" className="hover:underline">{label}</a>
                    ) : label}
                    {detail && <span className="block text-xs font-normal text-body dark:text-bodydark">{detail}</span>}
                  </th>
                  {columns.map(({ key }) => (
                    <td key={key} className="py-2.5 pl-3 text-right tabular-nums">{number.format(Number(counts[key]))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="mt-3 text-sm">No data for this period.</p>}
    </section>
  );
}

function pathRow(path: string, counts: Counts, useSlug = false): TableRow {
  const label = useSlug ? path.split("/").pop()!.replace(/[-_]+/g, " ") : path === "/" ? "Home" : path;
  return { label, path, counts, detail: useSlug ? path : undefined };
}

export default function AnalyticsDashboard() {
  const [period, setPeriod] = useState("30");
  const [filter, setFilter] = useState<{ days: number } | Range>({ days: 30 });
  const [customRange, setCustomRange] = useState<Range>({ start: "", end: "" });
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [pagesBy, setPagesBy] = useState<"clicks" | "views">("clicks");

  useEffect(() => {
    const request = new AbortController();
    setReport(null);
    setError("");
    api.get<Report, Report>("analytics", { params: filter, signal: request.signal })
      .then((data) => { if (!request.signal.aborted) setReport(data); })
      .catch((failure) => {
        if (!request.signal.aborted) {
          setError(failure.response?.status === 422
            ? "Choose a date range up to 366 days long and ending today or earlier."
            : "Website analytics could not be loaded.");
        }
      });
    return () => request.abort();
  }, [filter]);

  const periodLabel = report && `${date.format(new Date(report.range.start))} – ${date.format(new Date(report.range.end))}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm" aria-live="polite">{periodLabel ? `${periodLabel} · East Africa Time` : "Public website traffic"}</p>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          if (period === "custom") setFilter({ ...customRange });
        }}>
          <label className="flex flex-col gap-1 text-xs">
            Date range
            <select className={input} value={period} onChange={(event) => {
              const value = event.target.value;
              setPeriod(value);
              if (value === "custom" && report) setCustomRange(report.range);
              if (value !== "custom") setFilter({ days: Number(value) });
            }}>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="custom">Custom range</option>
            </select>
          </label>
          {period === "custom" && (
            <>
              <label className="flex flex-col gap-1 text-xs">From
                <input className={input} type="date" required value={customRange.start} max={customRange.end || undefined}
                  onChange={(event) => setCustomRange({ ...customRange, start: event.target.value })} />
              </label>
              <label className="flex flex-col gap-1 text-xs">To
                <input className={input} type="date" required value={customRange.end} min={customRange.start || undefined}
                  onChange={(event) => setCustomRange({ ...customRange, end: event.target.value })} />
              </label>
              <button type="submit" className="rounded bg-primary px-4 py-2 text-sm font-medium text-white">Apply</button>
            </>
          )}
        </form>
      </div>

      {error && <div role="alert" className={`${panel} flex items-center justify-between gap-3`}>
        <p>{error}</p>
        <button type="button" className="text-sm font-semibold text-primary" onClick={() => setFilter({ ...filter })}>Retry</button>
      </div>}
      {!report && !error && <p className={panel} role="status">Loading analytics…</p>}

      {report && (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-5">
            {[
              ...trafficMetrics,
              { key: "orders", label: "Orders placed" },
              { key: "consultation_requests", label: "Consultation requests" },
            ].map(({ key, label }) => (
              <div key={key} className={panel}>
                <dt className="text-sm">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums text-black dark:text-white">
                  {number.format(report.totals[key as keyof Report["totals"]])}
                </dd>
              </div>
            ))}
          </dl>

          <section className={panel}>
            <h3 className={heading}>Traffic over time</h3>
            {report.totals.views || report.totals.clicks ? (
              <TrafficChart type="line" height={290} options={chartOptions}
                series={trafficMetrics.map(({ key, label }) => ({
                  name: label,
                  data: report.trend.map((point) => [Date.parse(point.date), Number(point[key])]),
                }))} />
            ) : <p className="mt-3 text-sm">Traffic appears here as tracked activity comes in.</p>}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className={heading}>Content and engagement</h3>
            <label className="flex items-center gap-2 text-sm">Rank pages by
              <select className={input} value={pagesBy} onChange={(event) => setPagesBy(event.target.value as "clicks" | "views")}>
                <option value="clicks">Link clicks</option>
                <option value="views">Views</option>
              </select>
            </label>
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <Ranking title="Top pages" columns={contentMetrics}
              rows={(pagesBy === "clicks" ? report.pages_by_clicks : report.pages).map((row) => pathRow(row.path, row))} />
            <Ranking title="Most clicked products" columns={contentMetrics}
              rows={report.products.map((row) => pathRow(row.path, row, true))} />
            <Ranking title="Most clicked journal posts" columns={contentMetrics}
              rows={report.articles.map((row) => pathRow(row.path, row, true))} />
            <Ranking title="Top click targets" columns={[{ key: "clicks", label: "Clicks" }]}
              rows={report.click_targets.map((row) => row.target.startsWith("/") ? pathRow(row.target, row) : ({
                label: actionNames[row.target] || row.target.replace(/^outbound:/, ""),
                counts: row,
              }))} />
          </div>

          <h3 className={heading}>Where visits came from</h3>
          <div className="grid gap-4 xl:grid-cols-2">
            <Ranking title="Traffic sources" columns={trafficMetrics} rows={report.sources.map((row) => ({
              label: row.source === "direct" ? "Direct / unknown" : row.source, detail: row.medium, counts: row,
            }))} />
            <Ranking title="Referring websites" columns={trafficMetrics} rows={report.referrers.map((row) => ({
              label: row.referrer, counts: row,
            }))} />
            <Ranking title="Tagged campaigns" columns={trafficMetrics} rows={report.campaigns.map((row) => ({
              label: row.campaign, detail: `${row.source} · ${row.medium}`, counts: row,
            }))} />
            <Ranking title="Landing pages" columns={trafficMetrics}
              rows={report.landing_pages.map((row) => pathRow(row.landing_page, row))} />
            <Ranking title="Devices" columns={trafficMetrics} rows={report.devices.map((row) => ({
              label: row.device.charAt(0).toUpperCase() + row.device.slice(1), counts: row,
            }))} />
          </div>
          <p className="text-sm">Link clicks count clicks to a page from within the site. Orders and consultation requests count saved submissions across all sources.</p>
        </>
      )}
    </div>
  );
}
