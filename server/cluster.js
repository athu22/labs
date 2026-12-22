const cluster = require('cluster');
const os = require('os');

const numWorkers = Math.max(1, parseInt(process.env.WEB_CONCURRENCY, 10) || os.cpus().length);

if (cluster.isPrimary) {
  console.log(`[Cluster] Primary ${process.pid} starting ${numWorkers} worker(s)...`);

  for (let i = 0; i < numWorkers; i++) {
    cluster.fork();
  }

  cluster.on('exit', (worker, code, signal) => {
    console.error(`[Cluster] Worker ${worker.process.pid} exited (code=${code}, signal=${signal}). Spawning replacement...`);
    cluster.fork();
  });

  const shutdown = (sig) => {
    console.log(`[Cluster] Received ${sig}, shutting down workers gracefully...`);
    for (const id of Object.keys(cluster.workers)) {
      cluster.workers[id]?.process.kill(sig);
    }
    setTimeout(() => process.exit(0), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
} else {
  require('./index');
}
