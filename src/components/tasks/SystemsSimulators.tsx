"use client";

import { useCallback, useEffect, useState } from "react";
import { GameIcon } from "@/components/GameIcon";
import type { CheckSummary, TaskStageProps } from "./types";

/**
 * Interactive Systems Architecture & Systems Engineering simulators:
 *  - TSK-SYS-001-A: Live 10,000 req/s Horizontal Scaling Simulator
 *  - TSK-SYS-001-C: Resilient Topology Canvas + Live Server Crash Test
 *  - TSK-SYS-002-C: Idempotency Key (txn_991) 5-Retry Stress Tester
 *  - TSK-SYS-003-C: Offline-First Two-Device Sync Conflict Simulator
 *  - TSK-ENG-001-C: ₦50,000 Cloud Budget Allocator & Latency Curve
 *  - TSK-ENG-002-B: Async Alert Pipeline Architecture Builder
 *  - TSK-ENG-002-C: 100k Alert Backoff & Worker Concurrency Simulator
 */

export function SystemsSimulator(props: TaskStageProps) {
  switch (props.task.task_id) {
    case "TSK-SYS-001-A":
      return <TrafficSpikeSim {...props} />;
    case "TSK-SYS-001-C":
      return <ResilientTopologySim {...props} />;
    case "TSK-SYS-002-C":
      return <IdempotencyStressSim {...props} />;
    case "TSK-SYS-003-C":
      return <OfflineSyncSim {...props} />;
    case "TSK-ENG-001-C":
      return <BudgetAllocatorSim {...props} />;
    case "TSK-ENG-002-B":
      return <AsyncPipelineBuilder {...props} />;
    case "TSK-ENG-002-C":
      return <AlertBackoffSim {...props} />;
    default:
      return null;
  }
}

/* ---------- 1. TSK-SYS-001-A: Horizontal Scaling ---------- */
function TrafficSpikeSim({ task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const [hasLB, setHasLB] = useState(completed);
  const [servers, setServers] = useState(completed ? 4 : 1);
  const [ran, setRan] = useState(completed);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    completed ? { ok: true, text: task.success_feedback } : null
  );

  const load = 10000;
  const effectiveCapacity = hasLB ? servers * 2500 : 2500; // without LB, all traffic hits Server-1!
  const dropped = Math.max(0, load - effectiveCapacity);
  const cpuPerServer = hasLB ? Math.min(100, Math.round((load / (servers * 2500)) * 100)) : 100;

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    setRan(true);
    const results = [
      { label: "Load Balancer placed in front of servers", pass: hasLB },
      { label: "At least 4 active App Servers (10,000 req/s capacity)", pass: servers >= 4 },
      { label: "0 dropped requests during 10,000 req/s spike", pass: dropped === 0 },
    ];
    const pass = results.every((r) => r.pass);
    const summary: CheckSummary = {
      results,
      error: pass ? null : !hasLB ? "Without a Load Balancer, all 10,000 requests still pile onto Server-1!" : `Still dropping ${dropped.toLocaleString()} req/s — add more App Servers.`,
      logs: [`LB=${hasLB}, servers=${servers}, dropped=${dropped}`],
    };
    onSnapshot(`LoadBalancer=${hasLB}, AppServers=${servers}, Dropped=${dropped}`, summary);
    if (pass) {
      setFeedback({ ok: true, text: task.success_feedback });
      onComplete();
    } else {
      setFeedback({ ok: false, text: summary.error! });
    }
    return summary;
  }, [hasLB, servers, dropped, task.success_feedback, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`LoadBalancer=${hasLB}, AppServers=${servers}, Dropped=${dropped}`);
  }, [evaluate, registerChecker, onSnapshot, hasLB, servers, dropped]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="sim-panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div className="eyebrow">TRAFFIC SPIKE CANVAS · 10,000 REQ/SEC</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className={`btn sm ${hasLB ? "path" : "ghost"}`} onClick={() => setHasLB((v) => !v)}>
              {hasLB ? "✓ Load Balancer Added" : "+ Add Load Balancer"}
            </button>
            <button className="btn ghost sm" onClick={() => setServers((n) => Math.max(1, n - 1))} disabled={servers <= 1}>
              − Server
            </button>
            <button className="btn ghost sm" onClick={() => setServers((n) => Math.min(6, n + 1))} disabled={servers >= 6}>
              + Add App Server ({servers})
            </button>
          </div>
        </div>

        {/* Visual Topology */}
        <div className="topo-flow">
          <div className="topo-node hot">
            <small>TRAFFIC</small>
            <b>10,000 req/s</b>
          </div>
          <span className="topo-arrow"><GameIcon name="fa-arrow-right" /></span>
          <div className={`topo-node ${hasLB ? "active" : "empty"}`}>
            <small>ROUTING</small>
            <b>{hasLB ? "⚖️ Load Balancer" : "Direct (No LB)"}</b>
          </div>
          <span className="topo-arrow"><GameIcon name="fa-arrow-right" /></span>
          <div className="server-cluster">
            {Array.from({ length: servers }, (_, i) => {
              const cpu = i === 0 || hasLB ? cpuPerServer : 0;
              return (
                <div key={i} className={`server-pill ${cpu >= 100 && ran ? "overload" : "healthy"}`}>
                  <span>Server-{i + 1}</span>
                  <div className="mini-bar">
                    <i style={{ width: `${ran ? cpu : 15}%`, background: cpu >= 100 && ran ? "var(--rose)" : "var(--mint)" }} />
                  </div>
                  <small>{ran ? `${cpu}% CPU` : "ready"}</small>
                </div>
              );
            })}
          </div>
        </div>

        {ran && (
          <div className="telemetry-grid" style={{ marginTop: 14 }}>
            <div className="tele-box">
              <span>Effective Capacity</span>
              <b>{effectiveCapacity.toLocaleString()} /s</b>
            </div>
            <div className={`tele-box ${dropped === 0 ? "ok" : "bad"}`}>
              <span>Dropped Requests</span>
              <b>{dropped.toLocaleString()}</b>
            </div>
            <div className={`tele-box ${dropped === 0 ? "ok" : "bad"}`}>
              <span>Status</span>
              <b>{dropped === 0 ? "HEALTHY" : "CRASHING"}</b>
            </div>
          </div>
        )}
      </div>

      <button className="btn path sm" style={{ justifySelf: "start" }} onClick={() => void evaluate()}>
        ⚡ Run 10,000 req/s Traffic Spike
      </button>

      {feedback && (
        <div className={`feedback ${feedback.ok ? "ok" : "bad"}`}>
          <b>{feedback.ok ? "✓ " : "✕ "}</b>
          {feedback.text}
        </div>
      )}
    </div>
  );
}

/* ---------- 2. TSK-SYS-001-C: Resilient Topology + Node Kill ---------- */
function ResilientTopologySim({ mission, task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const [cdn, setCdn] = useState(completed);
  const [lb, setLb] = useState(completed);
  const [servers, setServers] = useState(completed ? 4 : 2);
  const [cache, setCache] = useState(completed);
  const [replica, setReplica] = useState(completed);
  const [ran, setRan] = useState(completed);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    completed ? { ok: true, text: task.success_feedback } : null
  );

  const survivesKill = lb && servers >= 4;
  // Latency math based on architecture choices
  const latency =
    (cdn ? 18 : 110) +
    (lb && servers >= 4 ? 22 : 160) +
    (cache ? 16 : 190) +
    (replica ? 26 : 95);

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    setRan(true);
    const results = [
      { label: "CDN enabled for static assets", pass: cdn },
      { label: "Load Balancer + 4 App Servers survive a live server crash", pass: survivesKill },
      { label: "Cache (Redis) + Read Replica keep p99 latency < 150ms", pass: cache && replica && latency < 150 },
    ];
    const pass = results.every((r) => r.pass);
    const summary: CheckSummary = {
      results,
      error: pass ? null : `p99 latency is ${latency}ms (target < 150ms)${!survivesKill ? " and node crash dropped traffic" : ""}.`,
      logs: [`CDN=${cdn}, LB=${lb}, servers=${servers}, cache=${cache}, replica=${replica}, p99=${latency}ms`],
    };
    onSnapshot(`Topology: CDN=${cdn}, LB=${lb}, AppServers=${servers}, Cache=${cache}, ReadReplica=${replica}, p99=${latency}ms`, summary);
    if (pass) {
      setFeedback({ ok: true, text: task.success_feedback });
      onComplete({
        id: mission.project_unlock_id,
        missionId: mission.mission_id,
        title: "Resilient High-Scale Architecture Blueprint",
        track: mission.track,
        badge: mission.badge_unlocked,
        kind: "blueprint",
        summary: `Client → CDN → Load Balancer → ${servers} App Servers → Redis Cache → Primary DB + Read Replica`,
        specs: [`p99 latency: ${latency}ms`, "Survived live server crash with 0% downtime", "Zero single points of failure"],
      });
    } else {
      setFeedback({ ok: false, text: summary.error! });
    }
    return summary;
  }, [cdn, lb, servers, cache, replica, survivesKill, latency, mission, task.success_feedback, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`Topology: CDN=${cdn}, LB=${lb}, AppServers=${servers}, Cache=${cache}, ReadReplica=${replica}`);
  }, [evaluate, registerChecker, onSnapshot, cdn, lb, servers, cache, replica]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="sim-panel">
        <div className="eyebrow">RESILIENT TOPOLOGY CANVAS · CHAOS TEST</div>
        <div className="toggle-grid" style={{ marginTop: 12 }}>
          <button className={`toggle-card ${cdn ? "on" : ""}`} onClick={() => setCdn((v) => !v)}>
            <b>🌍 CDN Edge</b>
            <small>Caches images &amp; static files</small>
          </button>
          <button className={`toggle-card ${lb ? "on" : ""}`} onClick={() => setLb((v) => !v)}>
            <b>⚖️ Load Balancer</b>
            <small>Auto-reroutes around dead nodes</small>
          </button>
          <div className={`toggle-card ${servers >= 4 ? "on" : ""}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <b>🖥️ App Servers: {servers}</b>
              <small>Need ≥ 4 for failover headroom</small>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="btn ghost sm" onClick={() => setServers((n) => Math.max(1, n - 1))}>−</button>
              <button className="btn ghost sm" onClick={() => setServers((n) => Math.min(6, n + 1))}>+</button>
            </div>
          </div>
          <button className={`toggle-card ${cache ? "on" : ""}`} onClick={() => setCache((v) => !v)}>
            <b>⚡ Redis Cache</b>
            <small>Serves hot reads in ~16ms</small>
          </button>
          <button className={`toggle-card ${replica ? "on" : ""}`} onClick={() => setReplica((v) => !v)}>
            <b>🗄️ Primary + Read Replica</b>
            <small>Splits read &amp; write DB load</small>
          </button>
        </div>

        {ran && (
          <div className="telemetry-grid" style={{ marginTop: 14 }}>
            <div className={`tele-box ${survivesKill ? "ok" : "bad"}`}>
              <span>Kill Server-2 Test</span>
              <b>{survivesKill ? "SURVIVED" : "OUTAGE"}</b>
            </div>
            <div className={`tele-box ${latency < 150 ? "ok" : "bad"}`}>
              <span>p99 Latency</span>
              <b>{latency} ms</b>
              <small>target &lt; 150ms</small>
            </div>
          </div>
        )}
      </div>

      <button className="btn path sm" style={{ justifySelf: "start" }} onClick={() => void evaluate()}>
        💥 Kill App Server #2 &amp; Run Chaos Test
      </button>

      {feedback && (
        <div className={`feedback ${feedback.ok ? "ok" : "bad"}`}>
          <b>{feedback.ok ? "✓ " : "✕ "}</b>
          {feedback.text}
        </div>
      )}
    </div>
  );
}

/* ---------- 3. TSK-SYS-002-C: Idempotency Stress Tester ---------- */
function IdempotencyStressSim({ mission, task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const [checkKey, setCheckKey] = useState(completed);
  const [cacheReceipt, setCacheReceipt] = useState(completed);
  const [ran, setRan] = useState(completed);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    completed ? { ok: true, text: task.success_feedback } : null
  );

  const ledgerEntries = checkKey ? 1 : 5;
  const walletAfter = 10000 - ledgerEntries * 1500;
  const responsesReturned = checkKey ? (cacheReceipt ? 5 : 1) : 5;

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    setRan(true);
    const results = [
      { label: "Ledger debited exactly once across 5 retries (ledger_entries == 1)", pass: ledgerEntries === 1 },
      { label: "All 5 retries return the cached receipt cleanly (responses_returned == 5)", pass: responsesReturned === 5 },
    ];
    const pass = results.every((r) => r.pass);
    const summary: CheckSummary = {
      results,
      error: pass ? null : !checkKey ? "Wallet was debited 5 times (₦7,500 lost)! Enable Idempotency Key deduplication." : "Retries were rejected instead of returning the saved receipt — enable Cached Receipt Replay.",
      logs: [`ledger_entries=${ledgerEntries}, responses=${responsesReturned}, wallet=₦${walletAfter}`],
    };
    onSnapshot(`IdempotencyCheck=${checkKey}, CachedReceipt=${cacheReceipt}, LedgerEntries=${ledgerEntries}`, summary);
    if (pass) {
      setFeedback({ ok: true, text: task.success_feedback });
      onComplete({
        id: mission.project_unlock_id,
        missionId: mission.mission_id,
        title: "Idempotent Payment API Blueprint",
        track: mission.track,
        badge: mission.badge_unlocked,
        kind: "blueprint",
        summary: "Zero double-debit payment flow using atomic ledger locks and cached receipts for `idempotency_key`.",
        specs: ["Key: txn_991", "5 retries → 1 ledger entry, 5 consistent 200 OK receipts", "₦10,000 → ₦8,500 verified"],
      });
    } else {
      setFeedback({ ok: false, text: summary.error! });
    }
    return summary;
  }, [checkKey, cacheReceipt, ledgerEntries, responsesReturned, walletAfter, mission, task.success_feedback, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`IdempotencyCheck=${checkKey}, CachedReceipt=${cacheReceipt}`);
  }, [evaluate, registerChecker, onSnapshot, checkKey, cacheReceipt]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="sim-panel">
        <div className="eyebrow">PAYMENT STRESS TESTER · idempotency_key = &apos;txn_991&apos;</div>
        <div className="toggle-grid" style={{ marginTop: 12 }}>
          <button className={`toggle-card ${checkKey ? "on" : ""}`} onClick={() => setCheckKey((v) => !v)}>
            <b>🔑 Deduplicate on Idempotency Key</b>
            <small>Lock &amp; record `txn_991` atomically before debiting</small>
          </button>
          <button className={`toggle-card ${cacheReceipt ? "on" : ""}`} onClick={() => setCacheReceipt((v) => !v)}>
            <b>🧾 Replay Cached Receipt</b>
            <small>Return original 200 OK receipt on duplicate retries</small>
          </button>
        </div>

        {ran && (
          <>
            <div className="telemetry-grid" style={{ marginTop: 14 }}>
              <div className={`tele-box ${walletAfter === 8500 ? "ok" : "bad"}`}>
                <span>Wallet Balance</span>
                <b>₦{walletAfter.toLocaleString()}</b>
                <small>started at ₦10,000</small>
              </div>
              <div className={`tele-box ${ledgerEntries === 1 ? "ok" : "bad"}`}>
                <span>Ledger Entries</span>
                <b>{ledgerEntries}</b>
                <small>target: 1</small>
              </div>
              <div className={`tele-box ${responsesReturned === 5 ? "ok" : "bad"}`}>
                <span>Valid Receipts</span>
                <b>{responsesReturned} / 5</b>
              </div>
            </div>
            <div className="terminal" style={{ marginTop: 12 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n}>
                  <span>Retry #{n}: POST /pay ₦1,500 [key=txn_991]</span>
                  {n === 1 ? (
                    <span className="denied">200 OK · Debited ₦1,500</span>
                  ) : !checkKey ? (
                    <span className="granted">⚠ DOUBLE DEBIT −₦1,500</span>
                  ) : cacheReceipt ? (
                    <span className="denied">200 OK · Cached Receipt (₦0 debited)</span>
                  ) : (
                    <span className="granted">409 Conflict (client stuck)</span>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <button className="btn path sm" style={{ justifySelf: "start" }} onClick={() => void evaluate()}>
        🚀 Fire 5 Duplicate Requests
      </button>

      {feedback && (
        <div className={`feedback ${feedback.ok ? "ok" : "bad"}`}>
          <b>{feedback.ok ? "✓ " : "✕ "}</b>
          {feedback.text}
        </div>
      )}
    </div>
  );
}

/* ---------- 4. TSK-SYS-003-C: Offline Sync Conflict Simulator ---------- */
function OfflineSyncSim({ mission, task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const [policy, setPolicy] = useState<"lww" | "server_wins" | "crdt">(completed ? "crdt" : "lww");
  const [ran, setRan] = useState(completed);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    completed ? { ok: true, text: task.success_feedback } : null
  );

  const dataLoss = policy === "crdt" ? 0 : 1;
  const converged = policy === "crdt";

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    setRan(true);
    const results = [
      { label: "Zero field edits lost across both offline devices (data_loss == 0)", pass: dataLoss === 0 },
      { label: "Both devices converge to identical state (sync_converged == True)", pass: converged },
    ];
    const pass = results.every((r) => r.pass);
    const summary: CheckSummary = {
      results,
      error: pass ? null : policy === "lww" ? "Blind Last-Write-Wins overwrote Device A's `water_ph: 7.2` edit!" : "Server-Wins discarded both field researchers' offline observations!",
      logs: [`policy=${policy}, data_loss=${dataLoss}, converged=${converged}`],
    };
    onSnapshot(`SyncPolicy=${policy}, DataLoss=${dataLoss}, Converged=${converged}`, summary);
    if (pass) {
      setFeedback({ ok: true, text: task.success_feedback });
      onComplete({
        id: mission.project_unlock_id,
        missionId: mission.mission_id,
        title: "Offline-First Sync Engine Spec",
        track: mission.track,
        badge: mission.badge_unlocked,
        kind: "blueprint",
        summary: "Local SQLite + Outbox Queue + Field-Level Merge (CRDT) guaranteeing zero data loss offline.",
        specs: ["Device A (`water_ph: 7.2`) + Device B (`turbidity: low`) merged cleanly", "0% field observation loss"],
      });
    } else {
      setFeedback({ ok: false, text: summary.error! });
    }
    return summary;
  }, [policy, dataLoss, converged, mission, task.success_feedback, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`SyncPolicy=${policy}`);
  }, [evaluate, registerChecker, onSnapshot, policy]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="sim-panel">
        <div className="eyebrow">OFFLINE CONFLICT SIMULATOR · SITE #14</div>
        <div className="grid-2" style={{ gap: 10, marginTop: 10 }}>
          <div className="tele-box">
            <span>📱 Device A (Offline 10:02)</span>
            <b style={{ fontSize: 16 }}>water_ph = 7.2</b>
            <small>turbidity unchanged (&quot;unknown&quot;)</small>
          </div>
          <div className="tele-box">
            <span>📱 Device B (Offline 10:05)</span>
            <b style={{ fontSize: 16 }}>turbidity = &quot;low&quot;</b>
            <small>water_ph unchanged (6.5)</small>
          </div>
        </div>

        <div className="eyebrow" style={{ marginTop: 16, marginBottom: 8 }}>
          CHOOSE CONFLICT RESOLUTION POLICY
        </div>
        <div className="options">
          {[
            { id: "lww" as const, label: "Blind Last-Write-Wins (whole document)", sub: "Device B's 10:05 upload overwrites the entire record" },
            { id: "server_wins" as const, label: "Always Keep Cloud Copy", sub: "Reject offline mutations when version mismatches" },
            { id: "crdt" as const, label: "Field-Level Merge (CRDT / per-field timestamps)", sub: "Merge `water_ph` from A and `turbidity` from B independently" },
          ].map((o) => (
            <button key={o.id} type="button" className={`option ${policy === o.id ? "selected" : ""}`} onClick={() => setPolicy(o.id)}>
              <kbd>{policy === o.id ? "●" : "○"}</kbd>
              <div>
                <div>{o.label}</div>
                <div className="muted" style={{ fontSize: 12 }}>{o.sub}</div>
              </div>
            </button>
          ))}
        </div>

        {ran && (
          <div className={`tele-box ${converged ? "ok" : "bad"}`} style={{ marginTop: 12 }}>
            <span>MERGED RECORD AFTER RECONNECT</span>
            <b style={{ fontSize: 15 }}>
              {policy === "crdt"
                ? `{ water_ph: 7.2, turbidity: "low" }  ✓ 0 data lost`
                : policy === "lww"
                ? `{ water_ph: 6.5 (LOST!), turbidity: "low" }`
                : `{ water_ph: 6.5 (LOST!), turbidity: "unknown" (LOST!) }`}
            </b>
          </div>
        )}
      </div>

      <button className="btn path sm" style={{ justifySelf: "start" }} onClick={() => void evaluate()}>
        🔄 Reconnect Both Devices &amp; Sync
      </button>

      {feedback && (
        <div className={`feedback ${feedback.ok ? "ok" : "bad"}`}>
          <b>{feedback.ok ? "✓ " : "✕ "}</b>
          {feedback.text}
        </div>
      )}
    </div>
  );
}

/* ---------- 5. TSK-ENG-001-C: ₦50,000 Cloud Budget Allocator ---------- */
function BudgetAllocatorSim({ mission, task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const [compute, setCompute] = useState(completed ? 12000 : 45000);
  const [db, setDb] = useState(completed ? 18000 : 5000);
  const [cache, setCache] = useState(completed ? 8000 : 0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    completed ? { ok: true, text: task.success_feedback } : null
  );

  const totalCost = compute + db + cache;
  // Realistic latency model: need modest compute (>= 8k), indexed DB (>= 14k), and cache (>= 6k)
  const computeMs = compute < 6000 ? 180 : compute < 10000 ? 35 : 14;
  const dbMs = db < 12000 ? 640 : db < 16000 ? 95 : 22;
  const cacheHitFactor = cache === 0 ? 1 : cache < 5000 ? 0.55 : 0.12;
  const avgLatency = Math.round(computeMs + dbMs * cacheHitFactor + (cache > 0 ? 6 : 0));

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    const results = [
      { label: `Total cost ≤ ₦50,000 (currently ₦${totalCost.toLocaleString()})`, pass: totalCost <= 50000 },
      { label: `Average latency < 80ms (currently ${avgLatency}ms)`, pass: avgLatency < 80 },
    ];
    const pass = results.every((r) => r.pass);
    const summary: CheckSummary = {
      results,
      error: pass ? null : totalCost > 50000 ? "Over the ₦50,000 budget — trim oversized compute!" : `Latency is ${avgLatency}ms (need < 80ms). Invest in Indexed DB + In-Memory Cache!`,
      logs: [`compute=₦${compute}, db=₦${db}, cache=₦${cache}, total=₦${totalCost}, latency=${avgLatency}ms`],
    };
    onSnapshot(`Budget: Compute=₦${compute}, IndexedDB=₦${db}, Cache=₦${cache}, Total=₦${totalCost}, AvgLatency=${avgLatency}ms`, summary);
    if (pass) {
      setFeedback({ ok: true, text: `${avgLatency}ms average latency at ₦${totalCost.toLocaleString()}/month — ${task.success_feedback}` });
      onComplete({
        id: mission.project_unlock_id,
        missionId: mission.mission_id,
        title: "₦50k Cloud Optimization Plan",
        track: mission.track,
        badge: mission.badge_unlocked,
        kind: "blueprint",
        summary: `Achieved ${avgLatency}ms average latency at ₦${totalCost.toLocaleString()}/mo (₦${(50000 - totalCost).toLocaleString()} under budget).`,
        specs: [`App Compute: ₦${compute.toLocaleString()}`, `Indexed DB: ₦${db.toLocaleString()}`, `In-Memory Cache: ₦${cache.toLocaleString()}`],
      });
    } else {
      setFeedback({ ok: false, text: summary.error! });
    }
    return summary;
  }, [compute, db, cache, totalCost, avgLatency, mission, task.success_feedback, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`Budget: Compute=₦${compute}, IndexedDB=₦${db}, Cache=₦${cache}, Total=₦${totalCost}, Latency=${avgLatency}ms`);
  }, [evaluate, registerChecker, onSnapshot, compute, db, cache, totalCost, avgLatency]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="sim-panel">
        <div className="eyebrow">MONTHLY CLOUD BUDGET ALLOCATOR · CAP ₦50,000</div>

        <div className="slider-group">
          <label>
            <span>🖥️ App Compute</span>
            <b className="mono">₦{compute.toLocaleString()}</b>
          </label>
          <input type="range" min={4000} max={45000} step={1000} value={compute} onChange={(e) => setCompute(Number(e.target.value))} />

          <label>
            <span>🗄️ Indexed Database</span>
            <b className="mono">₦{db.toLocaleString()}</b>
          </label>
          <input type="range" min={5000} max={35000} step={1000} value={db} onChange={(e) => setDb(Number(e.target.value))} />

          <label>
            <span>⚡ In-Memory Cache (Redis TTL)</span>
            <b className="mono">₦{cache.toLocaleString()}</b>
          </label>
          <input type="range" min={0} max={20000} step={1000} value={cache} onChange={(e) => setCache(Number(e.target.value))} />
        </div>

        <div className="telemetry-grid" style={{ marginTop: 14 }}>
          <div className={`tele-box ${totalCost <= 50000 ? "ok" : "bad"}`}>
            <span>Monthly Spend</span>
            <b>₦{totalCost.toLocaleString()}</b>
            <small>limit ₦50,000</small>
          </div>
          <div className={`tele-box ${avgLatency < 80 ? "ok" : "bad"}`}>
            <span>Avg Latency</span>
            <b>{avgLatency} ms</b>
            <small>target &lt; 80ms</small>
          </div>
          <div className="tele-box">
            <span>Cache Hit Rate</span>
            <b>{cache === 0 ? "0%" : cache < 5000 ? "45%" : "88%"}</b>
          </div>
        </div>
      </div>

      <button className="btn path sm" style={{ justifySelf: "start" }} onClick={() => void evaluate()}>
        📊 Run Budget Benchmark
      </button>

      {feedback && (
        <div className={`feedback ${feedback.ok ? "ok" : "bad"}`}>
          <b>{feedback.ok ? "✓ " : "✕ "}</b>
          {feedback.text}
        </div>
      )}
    </div>
  );
}

/* ---------- 6. TSK-ENG-002-B: Async Alert Pipeline Builder ---------- */
function AsyncPipelineBuilder({ task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const [hasQueue, setHasQueue] = useState(completed);
  const [hasWorker, setHasWorker] = useState(completed);
  const [hasDlq, setHasDlq] = useState(completed);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    completed ? { ok: true, text: task.success_feedback } : null
  );

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    const results = [
      { label: "Message Queue buffers 100k alert jobs", pass: hasQueue },
      { label: "Rate-Limited Workers drain batches safely", pass: hasWorker },
      { label: "Dead-Letter Queue (DLQ) captures failed messages", pass: hasDlq },
    ];
    const pass = results.every((r) => r.pass);
    const summary: CheckSummary = {
      results,
      error: pass ? null : "Add all three decoupled components (Message Queue, Rate-Limited Workers, Dead-Letter Queue).",
      logs: [`queue=${hasQueue}, worker=${hasWorker}, dlq=${hasDlq}`],
    };
    onSnapshot(`Pipeline: Queue=${hasQueue}, Workers=${hasWorker}, DLQ=${hasDlq}`, summary);
    if (pass) {
      setFeedback({ ok: true, text: task.success_feedback });
      onComplete();
    } else {
      setFeedback({ ok: false, text: summary.error! });
    }
    return summary;
  }, [hasQueue, hasWorker, hasDlq, task.success_feedback, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`Pipeline: Queue=${hasQueue}, Workers=${hasWorker}, DLQ=${hasDlq}`);
  }, [evaluate, registerChecker, onSnapshot, hasQueue, hasWorker, hasDlq]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="sim-panel">
        <div className="eyebrow">DECOUPLED BROADCAST PIPELINE</div>
        <div className="topo-flow" style={{ marginTop: 12 }}>
          <div className="topo-node active">
            <small>ENDPOINT</small>
            <b>Admin API</b>
          </div>
          <span className="topo-arrow"><GameIcon name="fa-arrow-right" /></span>
          <button className={`topo-node btn-node ${hasQueue ? "active" : "empty"}`} onClick={() => setHasQueue((v) => !v)}>
            <small>BUFFER</small>
            <b>{hasQueue ? "✓ Message Queue" : "+ Message Queue"}</b>
          </button>
          <span className="topo-arrow"><GameIcon name="fa-arrow-right" /></span>
          <button className={`topo-node btn-node ${hasWorker ? "active" : "empty"}`} onClick={() => setHasWorker((v) => !v)}>
            <small>CONSUMERS</small>
            <b>{hasWorker ? "✓ Rate-Limited Workers" : "+ Workers"}</b>
          </button>
          <span className="topo-arrow"><GameIcon name="fa-arrow-turn-down" /></span>
          <button className={`topo-node btn-node ${hasDlq ? "active" : "empty"}`} onClick={() => setHasDlq((v) => !v)}>
            <small>FAILURES</small>
            <b>{hasDlq ? "✓ Dead-Letter Queue" : "+ DLQ"}</b>
          </button>
        </div>
        <p className="muted" style={{ fontSize: 12, margin: "12px 0 0" }}>
          Click each dashed block to wire it into the asynchronous pipeline.
        </p>
      </div>

      <button className="btn path sm" style={{ justifySelf: "start" }} onClick={() => void evaluate()}>
        Verify Pipeline Architecture
      </button>

      {feedback && (
        <div className={`feedback ${feedback.ok ? "ok" : "bad"}`}>
          <b>{feedback.ok ? "✓ " : "✕ "}</b>
          {feedback.text}
        </div>
      )}
    </div>
  );
}

/* ---------- 7. TSK-ENG-002-C: 100k Alert Backoff Simulator ---------- */
function AlertBackoffSim({ mission, task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const [asyncApi, setAsyncApi] = useState(completed);
  const [backoff, setBackoff] = useState(completed);
  const [concurrency, setConcurrency] = useState(completed ? 10 : 50);
  const [ran, setRan] = useState(completed);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    completed ? { ok: true, text: task.success_feedback } : null
  );

  const apiMs = asyncApi ? 45 : 30000;
  const delivered = !asyncApi ? 4200 : backoff && concurrency <= 20 ? 100000 : backoff ? 86400 : 41200;
  const deliveryRate = delivered / 100000;

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    setRan(true);
    const results = [
      { label: `Admin API responds < 100ms (currently ${apiMs}ms)`, pass: apiMs < 100 },
      { label: `100% delivery rate under rate limiting (${delivered.toLocaleString()} / 100,000)`, pass: deliveryRate === 1 },
    ];
    const pass = results.every((r) => r.pass);
    const summary: CheckSummary = {
      results,
      error: pass
        ? null
        : !asyncApi
        ? "Synchronous API timed out at 30,000ms — enable Async 202 Accepted!"
        : !backoff
        ? "Provider returned 429 Too Many Requests — enable Exponential Backoff Retries!"
        : "Worker concurrency is too aggressive (> 20) — dial concurrency down to respect provider rate limits.",
      logs: [`async=${asyncApi}, backoff=${backoff}, concurrency=${concurrency}, delivered=${delivered}`],
    };
    onSnapshot(`AsyncAPI=${asyncApi}, ExponentialBackoff=${backoff}, Concurrency=${concurrency}, Delivered=${delivered}`, summary);
    if (pass) {
      setFeedback({ ok: true, text: task.success_feedback });
      onComplete({
        id: mission.project_unlock_id,
        missionId: mission.mission_id,
        title: "100k Campus Alert Queue Blueprint",
        track: mission.track,
        badge: mission.badge_unlocked,
        kind: "blueprint",
        summary: `Async 202 API (${apiMs}ms) + ${concurrency} rate-limited workers with exponential backoff delivered 100,000/100,000 alerts.`,
        specs: ["API latency: 45ms (202 Accepted)", `Worker concurrency: ${concurrency}`, "Exponential backoff + DLQ enabled"],
      });
    } else {
      setFeedback({ ok: false, text: summary.error! });
    }
    return summary;
  }, [asyncApi, backoff, concurrency, apiMs, delivered, deliveryRate, mission, task.success_feedback, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`AsyncAPI=${asyncApi}, Backoff=${backoff}, Concurrency=${concurrency}`);
  }, [evaluate, registerChecker, onSnapshot, asyncApi, backoff, concurrency]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="sim-panel">
        <div className="eyebrow">100,000 ALERT BROADCAST SIMULATOR</div>
        <div className="toggle-grid" style={{ marginTop: 12 }}>
          <button className={`toggle-card ${asyncApi ? "on" : ""}`} onClick={() => setAsyncApi((v) => !v)}>
            <b>⚡ Async 202 Queue Enqueue</b>
            <small>Return 202 Accepted immediately while workers send</small>
          </button>
          <button className={`toggle-card ${backoff ? "on" : ""}`} onClick={() => setBackoff((v) => !v)}>
            <b>🔁 Exponential Backoff Retries</b>
            <small>Pause &amp; retry cleanly on WhatsApp 429 rate limits</small>
          </button>
        </div>

        <div className="slider-group" style={{ marginTop: 14 }}>
          <label>
            <span>👷 Worker Concurrency (provider cap: ≤ 20)</span>
            <b className="mono">{concurrency} workers</b>
          </label>
          <input type="range" min={2} max={50} step={2} value={concurrency} onChange={(e) => setConcurrency(Number(e.target.value))} />
        </div>

        {ran && (
          <div className="telemetry-grid" style={{ marginTop: 14 }}>
            <div className={`tele-box ${apiMs < 100 ? "ok" : "bad"}`}>
              <span>API Response</span>
              <b>{apiMs < 1000 ? `${apiMs} ms` : "TIMEOUT"}</b>
            </div>
            <div className={`tele-box ${deliveryRate === 1 ? "ok" : "bad"}`}>
              <span>Delivered</span>
              <b>{delivered.toLocaleString()}</b>
              <small>of 100,000 ({Math.round(deliveryRate * 100)}%)</small>
            </div>
          </div>
        )}
      </div>

      <button className="btn path sm" style={{ justifySelf: "start" }} onClick={() => void evaluate()}>
        📢 Broadcast 100,000 Alerts
      </button>

      {feedback && (
        <div className={`feedback ${feedback.ok ? "ok" : "bad"}`}>
          <b>{feedback.ok ? "✓ " : "✕ "}</b>
          {feedback.text}
        </div>
      )}
    </div>
  );
}
