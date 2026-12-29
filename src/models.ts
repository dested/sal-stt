/**
 * The models sal-stt knows: where each one's files live, pinned to one revision, and what makes them whole. A model
 * lives in `<modelDir>/<id>/`; `sal-stt fetch <id> <modelDir>` puts it there.
 */
export interface ModelFile {
  name: string
  /** Exact size in bytes; a mismatch means a truncated or wrong file. `checkModel` compares this on every load. */
  bytes: number
  /** Lowercase hex. `fetchModel` refuses a download that doesn't match: a re-export can keep a file's size. */
  sha256: string
}

export interface ModelSpec {
  id: string
  /** The files are at `<baseUrl>/<file name>`. An exact revision, never a branch or release asset: those get replaced. */
  baseUrl: string
  files: { encoder: ModelFile; decoder: ModelFile; joiner: ModelFile; tokens: ModelFile }
}

export const MODELS = {
  /** NVIDIA Parakeet TDT 0.6B v3 (multilingual, 25 languages), int8, as a NeMo transducer for sherpa-onnx. */
  "parakeet-tdt-0.6b-v3": {
    id: "parakeet-tdt-0.6b-v3",
    // sherpa-onnx's own export of 2025-08-16. Its GitHub release archive was replaced on 2026-12-25.
    baseUrl: "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/2bda32ec70b097a55adaa07d9a7173915b43cc78",
    files: {
      encoder: { name: "encoder.int8.onnx", bytes: 652_184_281, sha256: "acfc2b4456377e15d04f0243af540b7fe7c992f8d898d751cf134c3a55fd2247" },
      decoder: { name: "decoder.int8.onnx", bytes: 11_845_275, sha256: "179e50c43d1a9de79c8a24149a2f9bac6eb5981823f2a2ed88d655b24248db4e" },
      joiner: { name: "joiner.int8.onnx", bytes: 6_355_277, sha256: "3164c13fc2821009440d20fcb5fdc78bff28b4db2f8d0f0b329101719c0948b3" },
      tokens: { name: "tokens.txt", bytes: 93_939, sha256: "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d" },
    },
  },
} as const satisfies Record<string, ModelSpec>

export type ModelId = keyof typeof MODELS

export function isModelId(id: string): id is ModelId {
  return Object.hasOwn(MODELS, id)
}
