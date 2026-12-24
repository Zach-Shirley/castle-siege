// One muted test browser at the lowest priority, so checks never slow down whoever is using the computer.
import { chromium } from 'playwright'; import os from 'node:os';
const shared = await import('../../quiet-chrome.mjs').catch(() => null);
export const launch = async () => { try { os.setPriority(19); } catch { } const b = await chromium.launch({ channel: 'chrome', headless: true, timeout: 0, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', ...(shared?.QUIET_ARGS ?? [])] }); return shared ? shared.quiet(b) : b; };
