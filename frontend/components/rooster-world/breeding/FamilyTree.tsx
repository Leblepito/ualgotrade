"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import * as d3Force from "d3-force";
import * as d3Selection from "d3-selection";
import * as d3Zoom from "d3-zoom";

export interface FamilyNode {
  id: string;
  name: string;
  breed: string;
  breedColor: string;
  level: number;
  generation: number;
  traits: string[];
  owner?: string;
  parentIds: string[];
  isSelected?: boolean;
}

interface FamilyTreeProps {
  nodes: FamilyNode[];
  selectedId: string;
  onNodeClick: (nodeId: string) => void;
  onClose: () => void;
}

interface SimNode extends d3Force.SimulationNodeDatum {
  id: string;
  name: string;
  breed: string;
  breedColor: string;
  level: number;
  generation: number;
  traits: string[];
  owner?: string;
  isSelected: boolean;
}

interface SimLink extends d3Force.SimulationLinkDatum<SimNode> {
  source: string | SimNode;
  target: string | SimNode;
}

export function FamilyTree({ nodes, selectedId, onNodeClick, onClose }: FamilyTreeProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [detailNode, setDetailNode] = useState<FamilyNode | null>(null);

  const drawTree = useCallback(() => {
    if (!svgRef.current || !containerRef.current || nodes.length === 0) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    // Clear
    const svg = d3Selection.select(svgRef.current);
    svg.selectAll("*").remove();
    svg.attr("width", width).attr("height", height);

    // Defs: glow filter
    const defs = svg.append("defs");
    const glowFilter = defs.append("filter").attr("id", "glow");
    glowFilter.append("feGaussianBlur").attr("stdDeviation", "3").attr("result", "coloredBlur");
    const feMerge = glowFilter.append("feMerge");
    feMerge.append("feMergeNode").attr("in", "coloredBlur");
    feMerge.append("feMergeNode").attr("in", "SourceGraphic");

    // Selected node glow (cyan)
    const selectedGlow = defs.append("filter").attr("id", "selectedGlow");
    selectedGlow.append("feGaussianBlur").attr("stdDeviation", "6").attr("result", "coloredBlur");
    const sfeMerge = selectedGlow.append("feMerge");
    sfeMerge.append("feMergeNode").attr("in", "coloredBlur");
    sfeMerge.append("feMergeNode").attr("in", "SourceGraphic");

    // Build simulation nodes
    const simNodes: SimNode[] = nodes.map((n) => ({
      ...n,
      isSelected: n.id === selectedId,
      x: width / 2 + (Math.random() - 0.5) * 200,
      y: n.generation * 120 + 100,
    }));

    // Build simulation links (parent → child)
    const simLinks: SimLink[] = [];
    for (const node of nodes) {
      for (const parentId of node.parentIds) {
        if (nodes.find((n) => n.id === parentId)) {
          simLinks.push({ source: parentId, target: node.id });
        }
      }
    }

    // Zoomable group
    const g = svg.append("g");

    // Zoom behavior
    const zoomBehavior = d3Zoom.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 3])
      .on("zoom", (event) => {
        g.attr("transform", event.transform);
      });
    svg.call(zoomBehavior);

    // Initial view centered
    svg.call(
      zoomBehavior.transform,
      d3Zoom.zoomIdentity.translate(width / 4, 50).scale(0.8)
    );

    // Force simulation
    const simulation = d3Force
      .forceSimulation<SimNode>(simNodes)
      .force(
        "link",
        d3Force
          .forceLink<SimNode, SimLink>(simLinks)
          .id((d) => d.id)
          .distance(100)
          .strength(0.5)
      )
      .force("charge", d3Force.forceManyBody<SimNode>().strength(-300))
      .force(
        "y",
        d3Force.forceY<SimNode>((d) => d.generation * 150 + 100).strength(0.8)
      )
      .force("x", d3Force.forceX<SimNode>(width / 2).strength(0.05))
      .force("collision", d3Force.forceCollide<SimNode>(40));

    // Links (gold parent→child lines)
    const linkGroup = g.append("g").attr("class", "links");
    const links = linkGroup
      .selectAll<SVGLineElement, SimLink>("line")
      .data(simLinks)
      .enter()
      .append("line")
      .attr("stroke", "#DAA520")
      .attr("stroke-width", 2)
      .attr("stroke-opacity", 0.6);

    // Node groups
    const nodeGroup = g.append("g").attr("class", "nodes");
    const nodeGs = nodeGroup
      .selectAll<SVGGElement, SimNode>("g")
      .data(simNodes)
      .enter()
      .append("g")
      .style("cursor", "pointer")
      .on("click", (_, d) => {
        onNodeClick(d.id);
        const found = nodes.find((n) => n.id === d.id);
        if (found) setDetailNode(found);
      })
      .on("mouseenter", (_, d) => setHoveredNode(d.id))
      .on("mouseleave", () => setHoveredNode(null));

    // Breed-colored circles
    nodeGs
      .append("circle")
      .attr("r", (d) => (d.isSelected ? 24 : 18))
      .attr("fill", (d) => d.breedColor)
      .attr("stroke", (d) => (d.isSelected ? "#00f0ff" : "rgba(255,255,255,0.2)"))
      .attr("stroke-width", (d) => (d.isSelected ? 3 : 1))
      .attr("filter", (d) => {
        if (d.isSelected) return "url(#selectedGlow)";
        if (d.traits.length > 0) return "url(#glow)";
        return "";
      });

    // Rare trait star icon (above node)
    nodeGs
      .filter((d) => d.traits.length > 0)
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", -24)
      .attr("font-size", "14")
      .text("⭐");

    // Name label
    nodeGs
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", (d) => (d.isSelected ? 38 : 32))
      .attr("fill", "white")
      .attr("font-size", (d) => (d.isSelected ? "12" : "10"))
      .attr("font-weight", (d) => (d.isSelected ? "bold" : "normal"))
      .text((d) => d.name);

    // Level label
    nodeGs
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", (d) => (d.isSelected ? 50 : 44))
      .attr("fill", "#00f0ff")
      .attr("font-size", "8")
      .text((d) => `Lv.${d.level}`);

    // Generation badge background
    nodeGs
      .append("circle")
      .attr("cx", (d) => (d.isSelected ? 18 : 14))
      .attr("cy", -10)
      .attr("r", 8)
      .attr("fill", "#1e293b")
      .attr("stroke", "rgba(255,255,255,0.2)")
      .attr("stroke-width", 0.5);

    // Generation badge text
    nodeGs
      .append("text")
      .attr("text-anchor", "middle")
      .attr("x", (d) => (d.isSelected ? 18 : 14))
      .attr("y", -7)
      .attr("fill", "#94a3b8")
      .attr("font-size", "7")
      .text((d) => `G${d.generation}`);

    // Tick handler
    simulation.on("tick", () => {
      links
        .attr("x1", (d) => (d.source as SimNode).x ?? 0)
        .attr("y1", (d) => (d.source as SimNode).y ?? 0)
        .attr("x2", (d) => (d.target as SimNode).x ?? 0)
        .attr("y2", (d) => (d.target as SimNode).y ?? 0);

      nodeGs.attr("transform", (d) => `translate(${d.x ?? 0},${d.y ?? 0})`);
    });

    // Pre-warm: run 200 ticks synchronously to stabilize layout
    for (let i = 0; i < 200; i++) simulation.tick();
    simulation.stop();

    // Apply final positions
    links
      .attr("x1", (d) => (d.source as SimNode).x ?? 0)
      .attr("y1", (d) => (d.source as SimNode).y ?? 0)
      .attr("x2", (d) => (d.target as SimNode).x ?? 0)
      .attr("y2", (d) => (d.target as SimNode).y ?? 0);
    nodeGs.attr("transform", (d) => `translate(${d.x ?? 0},${d.y ?? 0})`);
  }, [nodes, selectedId, onNodeClick]);

  useEffect(() => {
    drawTree();
    const handleResize = () => drawTree();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [drawTree]);

  // ESC to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const maxGeneration = nodes.length > 0 ? Math.max(...nodes.map((n) => n.generation), 0) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
        <div>
          <h2 className="text-lg font-bold text-white">Family Tree</h2>
          <p className="text-xs text-slate-500">
            {nodes.length} roosters across {maxGeneration} generation{maxGeneration !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-[10px] text-slate-500">
            <span>Scroll to zoom</span>
            <span>|</span>
            <span>Drag to pan</span>
            <span>|</span>
            <span>Click node for details</span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-400 hover:bg-white/10 transition-colors"
          >
            Close [ESC]
          </button>
        </div>
      </div>

      {/* Graph area */}
      <div ref={containerRef} className="flex-1 relative overflow-hidden">
        <svg ref={svgRef} className="w-full h-full" />

        {/* Node detail popup */}
        {detailNode && (
          <div className="absolute top-4 right-4 w-64 rounded-xl border border-white/10 bg-slate-950/95 backdrop-blur-md p-4">
            <div className="flex items-center gap-3 mb-3">
              <div
                className="h-8 w-8 rounded-full flex-shrink-0 ring-2 ring-white/10"
                style={{ backgroundColor: detailNode.breedColor }}
              />
              <div>
                <div className="text-sm font-bold text-white">{detailNode.name}</div>
                <div className="text-[10px] text-slate-500">
                  Lv.{detailNode.level} &bull; {detailNode.breed} &bull; Gen {detailNode.generation}
                </div>
              </div>
            </div>

            {detailNode.traits.length > 0 && (
              <div className="space-y-1 mb-3">
                <div className="text-[9px] uppercase tracking-widest text-slate-500">Rare Traits</div>
                {detailNode.traits.map((t) => (
                  <div key={t} className="text-[10px] text-amber-400">
                    &#11088; {t}
                  </div>
                ))}
              </div>
            )}

            {detailNode.parentIds.length > 0 && (
              <div className="mb-3">
                <div className="text-[9px] uppercase tracking-widest text-slate-500 mb-1">Parents</div>
                {detailNode.parentIds.map((pid) => {
                  const parent = nodes.find((n) => n.id === pid);
                  return parent ? (
                    <button
                      key={pid}
                      onClick={() => {
                        onNodeClick(pid);
                        setDetailNode(parent);
                      }}
                      className="block text-[10px] text-[#00f0ff] hover:underline"
                    >
                      {parent.name}
                    </button>
                  ) : null;
                })}
              </div>
            )}

            {detailNode.owner && (
              <div className="text-[10px] text-slate-500 mb-3">
                Owner: <span className="text-[#00f0ff]">{detailNode.owner}</span>
              </div>
            )}

            <button
              onClick={() => setDetailNode(null)}
              className="w-full rounded-lg border border-white/10 bg-white/5 py-1 text-[10px] text-slate-400 hover:bg-white/10 transition-colors"
            >
              Close
            </button>
          </div>
        )}

        {/* Legend */}
        <div className="absolute bottom-4 left-4 rounded-xl border border-white/10 bg-black/60 backdrop-blur-sm p-3 space-y-1.5">
          <div className="text-[9px] uppercase tracking-widest text-slate-500">Legend</div>
          <div className="flex items-center gap-2 text-[10px]">
            <div className="h-2 w-2 rounded-full bg-[#00f0ff] ring-1 ring-[#00f0ff]/50" />
            <span className="text-slate-400">Selected</span>
          </div>
          <div className="flex items-center gap-2 text-[10px]">
            <span className="text-xs leading-none">&#11088;</span>
            <span className="text-slate-400">Rare Trait</span>
          </div>
          <div className="flex items-center gap-2 text-[10px]">
            <div className="h-0.5 w-4 bg-[#DAA520]" />
            <span className="text-slate-400">Parent &rarr; Child</span>
          </div>
          <div className="flex items-center gap-2 text-[10px]">
            <div className="h-3 w-3 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center">
              <span className="text-[6px] text-slate-400">G#</span>
            </div>
            <span className="text-slate-400">Generation</span>
          </div>
        </div>

        {/* Hover suppression — hoveredNode used for future tooltip extension */}
        {hoveredNode && null}
      </div>
    </div>
  );
}
