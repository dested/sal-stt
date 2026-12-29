# updates

- 2026-12-29: `fetch` works again. Upstream replaced the release archive on 2026-12-25 with a new export (encoder weights
  split out), so the size check refused it. The catalog now pins the four files to the Hugging Face revision that hashes
  the same as the installed ones; `fetch` checks sha256 and keeps the old folder until everything passes.
- 2026-10-15: pushed to github.com/dested/sal-stt and made public; sal-agent installs `github:dested/sal-stt`.
- 2026-10-14: phase 1, the node backend. `createStt` on sherpa-onnx-node 1.13.8 (N-API, loads under Bun and Node),
  Parakeet TDT 0.6B v3 int8, hotwords via beam search + a bpe.vocab derived from tokens.txt, `sal-stt fetch|check`,
  bench script, tests. Iris (sal-agent) runs on it behind `ears.stt`.
- 2026-10-14: PCM is samples now (`Int16Array | Float32Array`, `pcm16FromBytes` for raw bytes); `"."` stays
  platform-neutral, enforced by test/core.test.ts.
