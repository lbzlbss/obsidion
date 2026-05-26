import { useEffect, useRef, useCallback, useState } from 'react';
import type { GraphData } from '@obsidion/core';
import { useAppStore } from '../store/app-store';
import styles from './GraphView.module.css';

interface SimNode {
  id: string;
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const NODE_R = 8;
const MIN_CANVAS = 32;
const MAX_SIM_NODES = 120;
const PHYSICS_CAP = 80;
const SETTLE_FRAMES = 180;

export function GraphView(): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<{ nodes: SimNode[]; edges: GraphData['edges'] } | null>(null);
  const frameRef = useRef<number>(0);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const tickCountRef = useRef(0);
  const settledRef = useRef(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'no-index'>('loading');
  const [nodeCount, setNodeCount] = useState(0);

  const vaultIndex = useAppStore((s) => s.vault?.index);
  const activeFilePath = useAppStore((s) => s.activeFilePath);
  const graphLocal = useAppStore((s) => s.graphLocal);
  const graphDepth = useAppStore((s) => s.graphDepth);
  const openFile = useAppStore((s) => s.openFile);
  const setCenterView = useAppStore((s) => s.setCenterView);
  const centerView = useAppStore((s) => s.centerView);
  const graphActive = centerView === 'graph';

  const syncCanvasSize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return false;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(rect.width, MIN_CANVAS);
    const h = Math.max(rect.height, MIN_CANVAS);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (sizeRef.current.w === w && sizeRef.current.h === h && sizeRef.current.dpr === dpr) {
      return true;
    }
    sizeRef.current = { w, h, dpr };
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }, []);

  const applyGraphData = useCallback((data: GraphData) => {
    const canvas = canvasRef.current;
    if (!canvas) return false;
    if (!syncCanvasSize()) return false;

    const { w, h } = sizeRef.current;
    const cx = w / 2;
    const cy = h / 2;
    const spread = Math.min(cx, cy) * 0.7;

    const slice = data.nodes.slice(0, MAX_SIM_NODES);
    const nodes: SimNode[] = slice.map((n, i) => {
      const angle = (i / Math.max(slice.length, 1)) * Math.PI * 2;
      const r = slice.length <= 1 ? 0 : spread * (0.4 + (i % 5) * 0.12);
      return {
        id: n.id,
        label: n.label,
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
        vx: 0,
        vy: 0,
      };
    });

    const nodeIds = new Set(nodes.map((n) => n.id));
    const edges = data.edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target));
    simRef.current = { nodes, edges };
    tickCountRef.current = 0;
    settledRef.current = false;
    setNodeCount(nodes.length);
    setStatus(nodes.length === 0 ? 'empty' : 'ready');
    return true;
  }, [syncCanvasSize]);

  const loadGraph = useCallback(async () => {
    if (!vaultIndex) {
      simRef.current = null;
      setStatus('no-index');
      setNodeCount(0);
      return;
    }

    setStatus('loading');
    const data = await window.vaultApi.getGraph({
      centerPath: graphLocal && activeFilePath ? activeFilePath : undefined,
      depth: graphLocal ? graphDepth : undefined,
      local: graphLocal,
    });

    if (!data || data.nodes.length === 0) {
      simRef.current = { nodes: [], edges: data?.edges ?? [] };
      setNodeCount(0);
      setStatus('empty');
      return;
    }

    if (applyGraphData(data)) return;

    let attempts = 0;
    const retry = () => {
      attempts++;
      if (applyGraphData(data)) return;
      if (attempts < 20) requestAnimationFrame(retry);
      else setStatus('empty');
    };
    requestAnimationFrame(retry);
  }, [vaultIndex, activeFilePath, graphLocal, graphDepth, applyGraphData]);

  useEffect(() => {
    void loadGraph();
  }, [loadGraph]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ro = new ResizeObserver(() => {
      syncCanvasSize();
      settledRef.current = false;
      tickCountRef.current = 0;
    });
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [syncCanvasSize]);

  const drawFrame = useCallback(
    (runPhysics: boolean) => {
      const canvas = canvasRef.current;
      const sim = simRef.current;
      if (!canvas || !sim) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { w, h } = sizeRef.current;
      const cx = w / 2;
      const cy = h / 2;
      const nodeMap = new Map(sim.nodes.map((n) => [n.id, n]));
      const n = sim.nodes.length;
      const usePhysics = runPhysics && n > 0 && n <= PHYSICS_CAP;

      if (usePhysics) {
        for (const node of sim.nodes) {
          node.vx += (cx - node.x) * 0.002;
          node.vy += (cy - node.y) * 0.002;
        }

        const step = n > 50 ? 2 : 1;
        for (let i = 0; i < n; i += step) {
          for (let j = i + step; j < n; j += step) {
            const a = sim.nodes[i];
            const b = sim.nodes[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            const force = 800 / (dist * dist);
            a.vx -= (dx / dist) * force;
            a.vy -= (dy / dist) * force;
            b.vx += (dx / dist) * force;
            b.vy += (dy / dist) * force;
          }
        }

        for (const e of sim.edges) {
          const a = nodeMap.get(e.source);
          const b = nodeMap.get(e.target);
          if (!a || !b) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const force = (dist - 90) * 0.025;
          a.vx += (dx / dist) * force;
          a.vy += (dy / dist) * force;
          b.vx -= (dx / dist) * force;
          b.vy -= (dy / dist) * force;
        }

        for (const node of sim.nodes) {
          node.vx *= 0.86;
          node.vy *= 0.86;
          node.x += node.vx;
          node.y += node.vy;
          node.x = Math.max(NODE_R, Math.min(w - NODE_R, node.x));
          node.y = Math.max(NODE_R, Math.min(h - NODE_R, node.y));
        }
      } else if (n > PHYSICS_CAP) {
        for (let i = 0; i < n; i++) {
          const angle = (i / n) * Math.PI * 2;
          const r = Math.min(cx, cy) * 0.75;
          sim.nodes[i].x = cx + Math.cos(angle) * r;
          sim.nodes[i].y = cy + Math.sin(angle) * r;
        }
      }

      ctx.fillStyle = '#1e1e1e';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = '#5a5a72';
      ctx.lineWidth = 1;
      for (const e of sim.edges) {
        const a = nodeMap.get(e.source);
        const b = nodeMap.get(e.target);
        if (!a || !b) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      for (const node of sim.nodes) {
        const isActive = node.id === activeFilePath;
        ctx.beginPath();
        ctx.arc(node.x, node.y, isActive ? NODE_R + 3 : NODE_R, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? '#7f6df2' : '#8b8ba8';
        ctx.fill();
        if (isActive) {
          ctx.strokeStyle = '#c4b8ff';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        if (n <= 35) {
          ctx.fillStyle = '#dcddde';
          ctx.font = '11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(node.label, node.x, node.y + NODE_R + 12);
        }
      }
    },
    [activeFilePath],
  );

  useEffect(() => {
    if (!graphActive) {
      cancelAnimationFrame(frameRef.current);
      return;
    }

    let lastTick = 0;
    const tick = (now: number) => {
      if (!graphActive) return;

      const sim = simRef.current;
      const n = sim?.nodes.length ?? 0;
      const shouldAnimate =
        !settledRef.current &&
        n > 0 &&
        n <= PHYSICS_CAP &&
        tickCountRef.current < SETTLE_FRAMES;

      if (shouldAnimate && now - lastTick < 24) {
        frameRef.current = requestAnimationFrame(tick);
        return;
      }
      lastTick = now;

      if (shouldAnimate) {
        tickCountRef.current++;
        if (tickCountRef.current >= SETTLE_FRAMES) settledRef.current = true;
      }

      drawFrame(shouldAnimate);
      frameRef.current = requestAnimationFrame(tick);
    };

    syncCanvasSize();
    frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
  }, [graphActive, drawFrame, syncCanvasSize]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    const canvas = canvasRef.current;
    if (!sim || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    for (const n of sim.nodes) {
      const dx = x - n.x;
      const dy = y - n.y;
      if (dx * dx + dy * dy < (NODE_R + 6) ** 2) {
        openFile(n.id);
        setCenterView('editor');
        return;
      }
    }
  };

  return (
    <div className={styles.root}>
      <div className={styles.toolbar}>
        <span className={styles.stat}>
          {status === 'loading' ? '加载中…' : `${nodeCount} 个节点`}
        </span>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={graphLocal}
            onChange={(e) => {
              useAppStore.getState().setGraphLocal(e.target.checked);
            }}
          />
          局部图谱
        </label>
        {graphLocal && (
          <select
            className={styles.select}
            value={graphDepth}
            onChange={(e) => useAppStore.setState({ graphDepth: Number(e.target.value) })}
          >
            <option value={1}>深度 1</option>
            <option value={2}>深度 2</option>
            <option value={3}>深度 3</option>
          </select>
        )}
        <button type="button" className={styles.btn} onClick={() => void loadGraph()}>
          刷新
        </button>
      </div>
      <div className={styles.canvasWrap}>
        <canvas ref={canvasRef} className={styles.canvas} onClick={handleClick} />
        {status === 'no-index' && (
          <div className={styles.overlay}>正在构建索引，请稍候…</div>
        )}
        {status === 'empty' && (
          <div className={styles.overlay}>暂无笔记或链接，请先创建带 [[链接]] 的笔记</div>
        )}
      </div>
    </div>
  );
}
