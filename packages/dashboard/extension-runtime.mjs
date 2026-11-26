import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';

export function runExtension(extension, input) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./extension-worker.mjs', import.meta.url), {
      workerData: { entry: pathToFileURL(extension.entryPath).href, input },
      resourceLimits: { maxOldGenerationSizeMb: 32, maxYoungGenerationSizeMb: 8 },
    });
    const timer = setTimeout(() => finish(new Error('Extension timed out.')), 1500);
    function finish(error, result) {
      clearTimeout(timer);
      worker.removeAllListeners();
      void worker.terminate();
      if (error) reject(error);
      else resolve(result);
    }
    worker.once('message', ({ error, result }) => finish(error ? new Error(error) : null, result));
    worker.once('error', finish);
    worker.once('exit', () => finish(new Error('Extension exited without a result.')));
  });
}
