import { beginGeneration, endGeneration } from "@/infrastructure/generation-registry";

export function visitStream(visitId: string, request: Request, run: (input: { signal: AbortSignal; delta(value: string): void }) => Promise<unknown>) {
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    start(controller) {
      const generation = beginGeneration(visitId);
      const send = (event: string, data: unknown) => controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      const abort = () => generation.abort(); request.signal.addEventListener("abort", abort, { once: true });
      void run({ signal: generation.signal, delta: (value) => send("guide_delta", { delta: value }) })
        .then((result) => send("guide_complete", result))
        .catch((error) => send(generation.signal.aborted ? "guide_interrupted" : "generation_error", { error: error instanceof Error ? error.message : "Generation failed." }))
        .finally(() => {
          request.signal.removeEventListener("abort", abort); endGeneration(visitId, generation); controller.close();
        });
    },
  });
  return new Response(body, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform", connection: "keep-alive" } });
}

