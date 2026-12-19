/**
 * Helpers that keep the canvas setup in short tasks (docs/PLAN.md, Phase 4: no long task while the
 * abacus starts, so a tap made meanwhile is never kept waiting).
 *
 * WebGL work runs in the browser's GPU process. The page only waits for it when it asks for a
 * result (a shader's link status, a uniform's location), and then it waits for everything queued
 * before. So after queueing heavy work, the setup waits for a fence instead: the fence is checked
 * between tasks, and the page stays free to respond until the GPU has caught up.
 */

/** Lets the browser handle input and paint before the next step. */
export function nextTask(): Promise<void> {
  const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (typeof scheduler?.yield === "function") return scheduler.yield();
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** How often to look at the fence: a few times a frame. */
const FENCE_POLL_MS = 4;
/** Never wait longer than this for a fence (a lost context, say): carry on and let rendering cope. */
const FENCE_TIMEOUT_MS = 4000;

/** Resolves once the GPU has finished everything queued so far, without blocking the page. */
export function gpuIdle(gl: WebGL2RenderingContext): Promise<void> {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (fence === null) return nextTask();
  gl.flush();
  const started = performance.now();

  return new Promise((resolve) => {
    const poll = () => {
      const done =
        gl.isContextLost() ||
        gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED ||
        performance.now() - started > FENCE_TIMEOUT_MS;
      if (!done) {
        setTimeout(poll, FENCE_POLL_MS);
        return;
      }
      gl.deleteSync(fence);
      resolve();
    };
    setTimeout(poll, 0);
  });
}
