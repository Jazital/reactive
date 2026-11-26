import { parentPort, workerData } from 'node:worker_threads';

try {
  const { default: run } = await import(workerData.entry);
  const result = await run(workerData.input);
  parentPort.postMessage({ result });
} catch (error) {
  parentPort.postMessage({ error: String(error) });
}
