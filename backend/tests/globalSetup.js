// Non-UTC zone so date-only round-trip tests catch local-time bugs. Runs in the parent process, before workers.
module.exports = async () => {
  process.env.TZ = 'Asia/Manila';
};
