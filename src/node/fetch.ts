/**
 * `fetchModel(id, modelDir)`: download a model's files from their pinned revision, check each one's size and sha256,
 * and only then put them in `<modelDir>/<id>/`. A no-op when the files are already there and whole.
 */
import { createHash } from "node:crypto"
import { closeSync, existsSync, mkdirSync, openSync, renameSync, rmSync, statSync, writeSync } from "node:fs"
import { join } from "node:path"
import { MODELS, type ModelFile, type ModelId, type ModelSpec } from "../models.ts"

export const modelPath = (id: ModelId, modelDir: string) => join(modelDir, id)

/** Each file that is missing or the wrong size, with why. Empty when the model is whole. Sizes only: it runs on every load. */
export function checkModel(id: ModelId, modelDir: string): string[] {
  return checkFiles(MODELS[id], modelPath(id, modelDir))
}

function checkFiles(spec: ModelSpec, dir: string): string[] {
  const bad: string[] = []
  for (const f of Object.values(spec.files)) {
    const p = join(dir, f.name)
    if (!existsSync(p)) bad.push(`${f.name}: missing`)
    else if (statSync(p).size !== f.bytes) bad.push(`${f.name}: ${statSync(p).size} bytes, expected ${f.bytes}`)
  }
  return bad
}

export interface FetchResult {
  dir: string
  /** False when the model was already there. */
  downloaded: boolean
}

export function fetchModel(id: ModelId, modelDir: string, log: (m: string) => void = () => {}): Promise<FetchResult> {
  return fetchSpec(MODELS[id], modelDir, log)
}

/** `fetchModel` for any spec, so the tests can point one at a local server. Not exported from `sal-stt/node`. */
export async function fetchSpec(spec: ModelSpec, modelDir: string, log: (m: string) => void): Promise<FetchResult> {
  const dir = join(modelDir, spec.id)
  if (checkFiles(spec, dir).length === 0) return { dir, downloaded: false }

  mkdirSync(modelDir, { recursive: true })
  const work = join(modelDir, `.${spec.id}.fetch`)
  rmSync(work, { recursive: true, force: true })
  mkdirSync(work, { recursive: true })
  try {
    for (const f of Object.values(spec.files)) await download(`${spec.baseUrl}/${f.name}`, f, join(work, f.name), log)
    // Every file passed: only now does whatever was in the model's folder go.
    rmSync(dir, { recursive: true, force: true })
    renameSync(work, dir)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
  return { dir, downloaded: true }
}

/** One file to `to`, hashed as it arrives. Throws unless its size and sha256 are exactly `file`'s. */
async function download(url: string, file: ModelFile, to: string, log: (m: string) => void): Promise<void> {
  log(`downloading ${url}`)
  const res = await fetch(url, { redirect: "follow" })
  if (!res.ok || !res.body) throw new Error(`${file.name}: download failed: HTTP ${res.status} from ${url}`)
  const hash = createHash("sha256")
  let got = 0
  let shown = 0
  // A plain reader loop: Readable.fromWeb would tie the types to one of DOM / Node's ReadableStream.
  const reader = res.body.getReader()
  const fd = openSync(to, "w")
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      writeSync(fd, value)
      hash.update(value)
      got += value.length
      if (got - shown > file.bytes / 10) {
        shown = got
        log(`  ${Math.round((got / file.bytes) * 100)}%`)
      }
    }
  } finally {
    closeSync(fd)
  }
  if (got !== file.bytes) throw new Error(`${file.name}: got ${got} bytes, expected ${file.bytes} (cut short, or not the pinned file): ${url}`)
  const sha256 = hash.digest("hex")
  if (sha256 !== file.sha256) throw new Error(`${file.name}: sha256 is ${sha256}, expected ${file.sha256} (not the pinned file): ${url}`)
}
