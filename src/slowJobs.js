const SLICE_MS = 5;
const REST_MS = 10;
const jobs = [];
let timer = null;

function wake() {
  timer ??= setTimeout(() => {
    timer = null;
    const [job] = jobs;
    if (!job) return;
    try {
      job.work(performance.now() + SLICE_MS);
    } finally {
      if (jobs.length) wake();
    }
  }, REST_MS);
}

export function runSlowly(steps, done) {
  const leave = () => {
    const at = jobs.indexOf(job);
    if (at >= 0) jobs.splice(at, 1);
  };
  const job = {
    work(until) {
      try {
        do {
          const step = steps.next();
          if (!step.done) continue;
          leave();
          done(step.value);
          return;
        } while (performance.now() < until);
      } catch (error) {
        leave();
        throw error;
      }
    },
  };
  jobs.push(job);
  wake();
  return {
    get waiting() {
      return jobs.includes(job);
    },
    finish() {
      if (jobs.includes(job)) job.work(Infinity);
    },
  };
}
