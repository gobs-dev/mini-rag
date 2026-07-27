"use client";

import { useState, useMemo } from "react";
import { projectTo2D, type Point2D } from "../lib/projection";
import { cosineSimilarity } from "../lib/similarity";

interface VectorMapProps {
  docs: { id: string; text: string; embedding: number[] }[];
  queryVector: number[] | null;
  queryString: string;
}

export default function VectorMap({
  docs,
  queryVector,
  queryString,
}: VectorMapProps) {
  const [hoveredPoint, setHoveredPoint] = useState<Point2D | null>(null);

  // Combine docs and query for projection
  const items = useMemo(() => {
    const arr = docs.map((d) => ({
      id: d.id,
      text: d.text,
      embedding: d.embedding,
      isQuery: false,
    }));

    if (queryVector && queryString) {
      arr.push({
        id: "query",
        text: queryString,
        embedding: queryVector,
        isQuery: true,
      });
    }

    return arr;
  }, [docs, queryVector, queryString]);

  // Project points to 2D using MDS
  const points = useMemo(() => {
    return projectTo2D(items);
  }, [items]);

  // Dimensions of SVG
  const width = 400;
  const height = 400;
  const padding = 50;

  // Helper to map normalized coordinate [-1, 1] to SVG space
  const getSVGCoords = (x: number, y: number) => {
    const cx = width / 2 + x * (width / 2 - padding);
    const cy = height / 2 + y * (height / 2 - padding);
    return { cx, cy };
  };

  // Find projected query position and calculate connections
  const queryPoint = useMemo(() => points.find((p) => p.isQuery), [points]);

  // Calculate connection lines (faint lines from query to similar documents)
  const connections = useMemo(() => {
    if (!queryPoint || !queryVector) return [];

    return points
      .filter((p) => !p.isQuery)
      .map((p) => {
        const doc = docs.find((d) => d.id === p.id);
        if (!doc) return null;

        const score = cosineSimilarity(queryVector, doc.embedding);
        // Only draw connection for positive similarity
        if (score <= 0.1) return null;

        const start = getSVGCoords(queryPoint.x, queryPoint.y);
        const end = getSVGCoords(p.x, p.y);

        return {
          id: `link-${p.id}`,
          x1: start.cx,
          y1: start.cy,
          x2: end.cx,
          y2: end.cy,
          opacity: score * 0.45,
          score,
        };
      })
      .filter(Boolean) as {
      id: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      opacity: number;
      score: number;
    }[];
  }, [points, queryPoint, queryVector, docs]);

  // Hovered tooltip coords
  const hoveredCoords = useMemo(() => {
    if (!hoveredPoint) return null;
    return getSVGCoords(hoveredPoint.x, hoveredPoint.y);
  }, [hoveredPoint]);

  return (
    <div
      className="relative rounded-lg p-5 flex flex-col items-center select-none"
      style={{
        background: "var(--panel)",
        border: "1px solid var(--rule)",
      }}
    >
      <div className="w-full flex justify-between items-baseline mb-4">
        <h3
          className="text-xs tracking-[0.15em] uppercase"
          style={{ color: "var(--ink-dim)", fontFamily: "var(--font-mono)" }}
        >
          2D Vector Map
        </h3>
        <span
          className="text-[10px]"
          style={{ color: "var(--ink-dim)", fontFamily: "var(--font-mono)" }}
        >
          {docs.length === 0
            ? "empty corpus"
            : `${docs.length} docs ${queryPoint ? "+ 1 query" : ""}`}
        </span>
      </div>

      <div className="relative w-full aspect-square max-w-[340px] sm:max-w-[380px]">
        {/* SVG Visualization */}
        <svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${width} ${height}`}
          className="overflow-visible"
        >
          {/* Grid/Radar Rings */}
          <circle
            cx={width / 2}
            cy={height / 2}
            r={width / 2 - padding}
            fill="none"
            stroke="var(--rule)"
            strokeWidth={1}
            strokeDasharray="4,4"
          />
          <circle
            cx={width / 2}
            cy={height / 2}
            r={(width / 2 - padding) * 0.6}
            fill="none"
            stroke="var(--rule)"
            strokeWidth={1}
            strokeDasharray="4,4"
          />
          <circle
            cx={width / 2}
            cy={height / 2}
            r={(width / 2 - padding) * 0.2}
            fill="none"
            stroke="var(--rule)"
            strokeWidth={1}
            strokeDasharray="4,4"
          />

          {/* Center Crosshairs */}
          <line
            x1={padding}
            y1={height / 2}
            x2={width - padding}
            y2={height / 2}
            stroke="var(--rule)"
            strokeWidth={0.5}
            opacity={0.5}
          />
          <line
            x1={width / 2}
            y1={padding}
            x2={width / 2}
            y2={height - padding}
            stroke="var(--rule)"
            strokeWidth={0.5}
            opacity={0.5}
          />

          {/* Connection Lines from Query to Docs */}
          {connections.map((link) => (
            <line
              key={link.id}
              x1={link.x1}
              y1={link.y1}
              x2={link.x2}
              y2={link.y2}
              stroke="var(--signal)"
              strokeWidth={1.5 + link.score * 1.5}
              strokeDasharray="2,2"
              opacity={link.opacity}
              style={{ transition: "all 0.5s ease" }}
            />
          ))}

          {/* Nodes */}
          {points.map((pt) => {
            const { cx, cy } = getSVGCoords(pt.x, pt.y);
            const isHovered = hoveredPoint?.id === pt.id;

            return (
              <g key={pt.id} className="cursor-pointer">
                {/* Glow ring on hover / pulse for query */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={pt.isQuery ? 14 : isHovered ? 12 : 8}
                  fill={pt.isQuery ? "var(--drift)" : "var(--signal)"}
                  opacity={pt.isQuery ? 0.15 : isHovered ? 0.2 : 0.05}
                  className={pt.isQuery ? "animate-pulse" : ""}
                  style={{
                    transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                  }}
                />
                {/* Main node dot */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={pt.isQuery ? 7 : isHovered ? 6 : 4}
                  fill={pt.isQuery ? "var(--drift)" : "var(--signal)"}
                  stroke={pt.isQuery ? "#1c1230" : "#04211d"}
                  strokeWidth={1.5}
                  onMouseEnter={() => setHoveredPoint(pt)}
                  onMouseLeave={() => setHoveredPoint(null)}
                  style={{
                    transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                  }}
                />
              </g>
            );
          })}
        </svg>

        {/* HTML Tooltip Overlay (Anchored to SVG coordinates) */}
        {hoveredPoint && hoveredCoords && (
          <div
            className="absolute z-10 p-2.5 rounded text-xs shadow-lg max-w-[220px] pointer-events-none transition-all duration-150 ease-out"
            style={{
              left: `${(hoveredCoords.cx / width) * 100}%`,
              top: `${(hoveredCoords.cy / height) * 100 - 10}%`,
              transform: "translate(-50%, -100%)",
              background: "var(--panel-raised)",
              border: "1px solid var(--rule)",
              color: "var(--ink)",
            }}
          >
            <div
              className="font-bold mb-1 uppercase tracking-wider text-[9px]"
              style={{
                color: hoveredPoint.isQuery ? "var(--drift)" : "var(--signal)",
              }}
            >
              {hoveredPoint.isQuery
                ? "Search Query"
                : `Document (${hoveredPoint.id})`}
            </div>
            <p className="leading-snug text-wrap break-words">
              {hoveredPoint.text}
            </p>
          </div>
        )}
      </div>

      <div
        className="mt-4 flex gap-4 text-[10px]"
        style={{ color: "var(--ink-dim)", fontFamily: "var(--font-mono)" }}
      >
        <div className="flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ background: "var(--signal)", border: "1px solid #04211d" }}
          />
          <span>Documents</span>
        </div>
        {queryPoint && (
          <div className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{
                background: "var(--drift)",
                border: "1px solid #1c1230",
              }}
            />
            <span>Active Query</span>
          </div>
        )}
      </div>
    </div>
  );
}
