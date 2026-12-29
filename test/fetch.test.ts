import { afterAll, describe, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { MODELS, type ModelSpec } from "../src/models.ts"
import { fetchSpec } from "../src/node/fetch.ts"

const published = { "encoder.onnx": "encoder!", "decoder.onnx": "decoder!", "joiner.onnx": "joiner!!", "tokens.txt": "a 0\n" }
/** What the server hands out under /<case>/: the published files, with one swapped or gone. */
const served: Record<string, Record<string, string>> = {
  good: published,
  repacked: { ...published, "joiner.onnx": "JOINER!!" },
  short: { ...published, "encoder.onnx": "enc" },
  gone: { "encoder.onnx": "encoder!" },
}
const server = Bun.serve({
  port: 0,
  fetch(req) {
    const [, kind = "", name = ""] = new URL(req.url).pathname.split("/")
    const body = served[kind]?.[name]
    return body === undefined ? new Response("no", { status: 404 }) : new Response(body)
  },
})
afterAll(() => server.stop(true))

const file = (name: keyof typeof published) => ({
  name,
  bytes: published[name].length,
  sha256: createHash("sha256").update(published[name]).digest("hex"),
})
const spec = (kind: string): ModelSpec => ({
  id: "toy",
  baseUrl: `http://localhost:${server.port}/${kind}`,
  files: { encoder: file("encoder.onnx"), decoder: file("decoder.onnx"), joiner: file("joiner.onnx"), tokens: file("tokens.txt") },
})
const tmp = () => mkdtempSync(join(tmpdir(), "sal-stt-"))

describe("fetch", () => {
  test("puts the files in place, then is a no-op", async () => {
    const root = tmp()
    expect(await fetchSpec(spec("good"), root, () => {})).toEqual({ dir: join(root, "toy"), downloaded: true })
    expect(readFileSync(join(root, "toy", "joiner.onnx"), "utf8")).toBe("joiner!!")
    expect(readdirSync(root)).toEqual(["toy"])
    expect((await fetchSpec(spec("gone"), root, () => {})).downloaded).toBe(false)
  })

  test.each([
    ["repacked", /joiner\.onnx: sha256 is/], // same size, other content
    ["short", /encoder\.onnx: got 3 bytes, expected 8/],
    ["gone", /decoder\.onnx: download failed: HTTP 404/],
  ])("%s upstream is refused, and what was installed stays", async (kind, why) => {
    const root = tmp()
    mkdirSync(join(root, "toy"))
    writeFileSync(join(root, "toy", "encoder.onnx"), "older")
    await expect(fetchSpec(spec(kind), root, () => {})).rejects.toThrow(why)
    expect(readFileSync(join(root, "toy", "encoder.onnx"), "utf8")).toBe("older")
    expect(existsSync(join(root, ".toy.fetch"))).toBe(false)
  })
})

test("every model is pinned to an exact revision", () => {
  for (const m of Object.values(MODELS)) {
    expect(m.baseUrl).toMatch(/\/resolve\/[0-9a-f]{40}$/)
    for (const f of Object.values(m.files)) expect(f.sha256).toMatch(/^[0-9a-f]{64}$/)
  }
})
