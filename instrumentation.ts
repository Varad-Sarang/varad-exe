export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { processVideoConversions } = await import("./lib/portfolio-video");
  const timer = setInterval(() => { void processVideoConversions(); }, 5000);
  timer.unref();
  void processVideoConversions();
}
