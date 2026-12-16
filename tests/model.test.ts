import assert from "node:assert/strict";
import { test } from "node:test";
import { Machine, Thread, health, providerRows, summaryWindows, threadRows } from "../src/model";
import { applyShell } from "../src/watch";

const updatedAt = "2026-12-15T01:30:00Z";
const running: Thread = { id: "a", title: "Compile", status: "running", providerInstanceId: "codex", updatedAt };
const needsInput: Thread = {
  ...running,
  id: "b",
  status: "waiting",
  pendingRuntimeRequest: { kind: "user_input", createdAt: updatedAt },
};
const local: Machine = {
  id: "mac",
  name: "Mac",
  online: true,
  threads: [running, needsInput],
  providers: [
    { instanceId: "codex", driver: "codex", enabled: true },
    { instanceId: "other", driver: "codex", enabled: true, usageLimits: { needsUsageAccess: true, windows: [] } },
    { instanceId: "off", driver: "claude", enabled: false },
  ],
};

test("prioritizes input across all environments, newest request first", () => {
  const remote = {
    ...local,
    id: "remote",
    threads: [
      {
        ...needsInput,
        id: "hello:1",
        pendingRuntimeRequest: { kind: "permission", createdAt: "2026-12-16T00:00:00Z" },
      },
    ],
  };
  const rows = threadRows([local, remote]);
  assert.deepEqual(
    rows.map((t) => t.input),
    ["Approval", "Input"],
  );
  assert.equal(rows[0].url, "t3code://threads/remote/hello%3A1");
});
test("shows only working threads when there are no requests, then clears", () => {
  const idle = [
    { ...running, status: "completed" },
    { ...running, archivedAt: updatedAt },
    { ...running, blockedOnThreadWait: true },
  ];
  assert.deepEqual(
    threadRows([{ ...local, threads: [...idle, running] }]).map((t) => t.id),
    ["mac/a"],
  );
  assert.deepEqual(threadRows([{ ...local, threads: idle }]), []);
  assert.deepEqual(threadRows([{ ...local, online: false }]), []);
});
test("nonblocking questions still count as work, blocking approvals do not", () => {
  const asyncInput = {
    ...needsInput,
    status: "running",
    pendingRuntimeRequest: { ...needsInput.pendingRuntimeRequest!, blocking: false },
  };
  const m = { ...local, threads: [asyncInput, needsInput] };
  assert.equal(health(m).running, 1);
  assert.equal(threadRows([m]).length, 2);
});
test("distinguishes provider accounts and machines, including missing usage access", () => {
  const rows = providerRows([local, { ...local, id: "remote", threads: [needsInput] }]);
  assert.equal(rows.length, 4);
  assert.deepEqual(
    rows.filter((p) => p.active).map((p) => p.id),
    ["mac/codex"],
  );
  assert.equal(rows.find((p) => p.id === "mac/other")?.hint, "Allow usage");
});
test("retains all model limits but summarizes the tightest quota per period", () => {
  const windows = [
    { label: "A", kind: "session", usedPercent: 20 },
    { label: "B", kind: "weekly", usedPercent: 0 },
    { label: "C", kind: "session", usedPercent: 90 },
  ];
  assert.deepEqual(
    summaryWindows(windows).map((w) => w.usedPercent),
    [90, 0],
  );
  assert.equal(windows.length, 3);
});
test("calculates host memory and CPU, distinguishes zero and missing data", () => {
  const m = { ...local, resources: { cpuUtilization: 0.253, totalMemoryBytes: 200, availableMemoryBytes: 50 } };
  assert.deepEqual(health(m), { status: "Active", cpu: "25%", ram: "75%", running: 1 });
  assert.equal(health({ ...m, severe: true }).status, "Overloaded");
  assert.equal(health({ ...m, resources: { ...m.resources, cpuUtilization: 0.9 } }).status, "Overloaded");
  assert.equal(health({ ...m, resources: { ...m.resources, availableMemoryBytes: 20 } }).status, "Overloaded");
  assert.deepEqual(health({ ...m, online: false }), { status: "Inactive", cpu: "—", ram: "—", running: undefined });
  assert.deepEqual(health({ ...local, threads: [] }), { status: "Active", cpu: "—", ram: "—", running: 0 });
});
test("applies thread patches and ignores project-only snapshots", () => {
  const threads = new Map<string, Thread>();
  applyShell(threads, { kind: "snapshot", snapshot: { threads: [running] } });
  applyShell(threads, { kind: "snapshot", snapshot: { threads: [] }, resolvedRepositoryIdentityRoots: [] });
  applyShell(threads, { kind: "thread.patched", location: "active", threadId: "a", patch: { status: "completed" } });
  assert.equal(threads.get("a")?.status, "completed");
  applyShell(threads, { kind: "thread.updated", location: "archive", thread: running });
  assert.equal(threads.size, 0);
});
