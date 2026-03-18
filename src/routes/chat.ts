import type { Message } from "@openrouter/sdk/models";
import { openrouter } from "../lib/openrouter";

type InputMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};

type ChatBody = {
  messages?: InputMessage[];
};

export async function handleChat(req: Request): Promise<Response> {
  let body: ChatBody;

  try {
    body = (await req.json()) as ChatBody;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.messages || !Array.isArray(body.messages) || body.messages.length === 0) {
    return Response.json(
      { error: "'messages' debe ser un array no vacío" },
      { status: 400 }
    );
  }

  const stream = await openrouter.chat.send({
    chatGenerationParams: {
      model: "openrouter/free",
      messages: body.messages as unknown as Message[],
      stream: true,
    },
  });

  const encoder = new TextEncoder();

  const readable = new ReadableStream({
    async start(controller) {
      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          controller.enqueue(encoder.encode(content));
        }
      }
      controller.close();
    },
  });

  return new Response(readable, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
