/**
 * Launch flags for the browsers that draw the live 3D abacus: the hero specs, which also turn on the
 * `liveAbacus` fixture option (fixtures.ts), and the still capture (playwright.capture.config.ts).
 *
 * Headless Chromium composites in software by default, so it reads every WebGL frame back to the CPU,
 * which logs "GPU stall due to ReadPixels" for any canvas, even one that only clears. With SwiftShader
 * through ANGLE it composites on its (software) GPU, where WebGL draws, and reads nothing back. This is
 * a test-browser setting, not a console filter: the clean-console checks still fail on any warning
 * the page itself causes.
 *
 * Not for the whole suite: compositing everything through SwiftShader costs several times the CPU,
 * and with a worker per core the loader's and Lenis's timing tests then fail.
 */
export const WEBGL_ARGS: readonly string[] = ["--use-angle=swiftshader"];
