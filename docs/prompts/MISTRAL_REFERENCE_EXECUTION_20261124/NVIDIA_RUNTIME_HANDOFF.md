# KNOUX NVIDIA runtime handoff â€” 2026-11-24
## Actual results, not catalog claims
NVIDIA /v1/models returned HTTP 200 and 32 model IDs using the existing local NVIDIA_API_KEY. No key in this document. Trial access is not unlimited.
- Bolt E4B: actual streamed READY, 2590 ms first text, 2607 ms complete; actual function call with correct JSON, 3013 ms complete. Fast small tasks; no claim of complex coding benchmark.
- Lightning 30B A3B: actual streamed READY, 3543 ms first text, 3553 ms complete with 512 output budget; correct function call 3137 ms. Added to existing OpenCode v2 config without changing other provider settings. Candidate daily coding model.
- Super VL 120B: actual vision input test (red PNG -> Red) 3469 ms complete; earlier text request took 21340 ms, latency varies. Use for screenshot/reference analysis.
- Nano Omni: text passed 3111 ms; vision connect timeout; not verified for media, do not promote as vision provider.
- Kimi K3.1 Pro: reasoning_effort low, timed out at 40 s; existing provider preserved. Mistral Large 4 timed out at 50 s.
- FLUX 3: HTTP 200, valid JPEG 137085 bytes, 6149 ms; SHA-256 a36e430c048e2a405dba17682e66522a9339b6b3fcb9297726ad6a193e0ac036. This is an evaluation image, not an approved production reference. See license and trial terms before public deployment.
- TRELLIS: text request did not produce a parseable result; documented example image retry HTTP 504 (request 56ac4abc-b491-42bf-9df8-027370cc4e47). No verified GLB. Do not queue repeated calls, claim success, or switch to paid Meshy without authorization. Hosted preview docs restrict image inputs to predefined examples, so arbitrary user-image support must NOT be assumed. Text prompt max 77 characters; one sample. Existing valid Meshy assets and procedural geometry remain usable.
- Cosmos3 Nano: documented endpoint returned HTTP 404; no verified video. Use existing approved media or actual Three.js animation instead.
- Wallaby/UnoRouter: credentials not passed to remote shell due execution safety restriction. No authentication or generation proof, no provider additions for them.
## OpenCode / Traycer role selection
Use exact IDs in v2: nvidia/nvidia/nemotron-3.5-lightning-30b-a3b, nvidia/nvidia/nemotron-3.5-bolt-e4b, nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b.
Choose Lightning for Build, Bolt for quick triage, Super VL for visual review. Kimi on demand only; low reasoning is already configured in the original model override. Keep existing defaults and running agents; no restart or history cleanup without owner approval.
Traycer uses separate bundled OpenCode versions and storage; verify selected harness and model in its own UI/run. Do not equate direct API test with a Traycer session.
Use existing OpenCode MCP knoux-nvidia-visual and existing FLUX helper; never use TRELLIS as an available tool until a new controlled check returns an actual valid GLB. No full reference UI screenshot as runtime background. Keep all generated evaluation assets out of production public directories until checked.
## Reference pack integration
Read 00_START_HERE.md and each reference instruction. Continue actual source implementation without waiting for unavailable 3D endpoints. The following short text prompts are candidates only, not generated assets. Use existing assets first, and validate mesh, materials, scale and render if generation becomes available. Never generate religious text, sacred figures or operational battle simulations. Use procedural components for interactive doors, wells and similar props with independent meshes and real data.
See TRELLIS_SHORT_PROMPTS.md for object descriptions. 