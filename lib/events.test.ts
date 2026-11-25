import { expect, test } from "bun:test";
import { eventStream, publish, roomTopic } from "./events";
import { createSseParser } from "./sse";

/** Opens a stream on `topic` and collects what a client would parse from it. */
function open(topic: string, opts?: Parameters<typeof eventStream>[2]) {
  const ctrl = new AbortController();
  const res = eventStream(new Request("http://x/", { signal: ctrl.signal }), topic, opts);
  const events: [string, unknown][] = [];
  const parse = createSseParser((event, data) => events.push([event, data]));
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  const done = (async () => {
    for (;;) {
      const r = await reader.read();
      if (r.done) return;
      parse(decoder.decode(r.value, { stream: true }));
    }
  })();
  return { res, events, done, abort: () => ctrl.abort() };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

test("stream opens with ready, then delivers published events in order", async () => {
  const s = open(roomTopic("a"));
  publish(roomTopic("a"), "message", { id: "1" });
  publish(roomTopic("a"), "message-deleted", { id: "1" });
  await tick();
  expect(s.res.headers.get("content-type")).toStartWith("text/event-stream");
  expect(s.events).toEqual([
    ["ready", null],
    ["message", { id: "1" }],
    ["message-deleted", { id: "1" }],
  ]);
  s.abort();
  await s.done;
});

test("events reach every stream on the topic and no other topic", async () => {
  const a1 = open(roomTopic("b"));
  const a2 = open(roomTopic("b"));
  const other = open(roomTopic("c"));
  publish(roomTopic("b"), "messages-cleared", {});
  await tick();
  expect(a1.events).toHaveLength(2);
  expect(a2.events).toHaveLength(2);
  expect(other.events).toEqual([["ready", null]]);
  for (const s of [a1, a2, other]) s.abort();
});

test("nothing is delivered after the client disconnects", async () => {
  const s = open(roomTopic("d"));
  s.abort();
  await s.done;
  publish(roomTopic("d"), "message", { id: "late" });
  await tick();
  expect(s.events).toEqual([["ready", null]]);
});

test("skip hides an event from one stream only", async () => {
  const mine = open(roomTopic("e"), { skip: (_e, p) => (p as { from: string }).from === "me" });
  const theirs = open(roomTopic("e"));
  publish(roomTopic("e"), "message", { from: "me" });
  await tick();
  expect(mine.events).toEqual([["ready", null]]);
  expect(theirs.events).toHaveLength(2);
  mine.abort();
  theirs.abort();
});

test("closeAfter delivers the event, then ends the stream", async () => {
  const s = open(roomTopic("f"), { closeAfter: (e) => e === "room-destroyed" });
  publish(roomTopic("f"), "room-destroyed", {});
  await s.done; // resolves only because the server closed it
  publish(roomTopic("f"), "message", { id: "late" });
  expect(s.events).toEqual([["ready", null], ["room-destroyed", {}]]);
});

test("a topic refuses streams past its cap", async () => {
  const streams = Array.from({ length: 32 }, () => open(roomTopic("g")));
  const res = eventStream(new Request("http://x/"), roomTopic("g"));
  expect(res.status).toBe(429);
  for (const s of streams) s.abort();
  await tick();
  // Slots are released on disconnect.
  const again = open(roomTopic("g"));
  expect(again.res.status).toBe(200);
  again.abort();
});

test("parser handles records split across chunks and skips heartbeats", () => {
  const events: [string, unknown][] = [];
  const parse = createSseParser((e, d) => events.push([e, d]));
  parse(": ping\n\nevent: mess");
  parse('age\ndata: {"id":');
  parse('"7"}\n');
  expect(events).toEqual([]);
  parse("\nevent: ready\ndata: null\n\n");
  expect(events).toEqual([["message", { id: "7" }], ["ready", null]]);
});
