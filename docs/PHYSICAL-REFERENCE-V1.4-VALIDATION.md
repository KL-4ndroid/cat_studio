# CAT LAB Physical Reference V1.4 — evidence and material decision

Date: 2026-12-04 (Taipei). Decision: retain production A; B is the preferred experimental candidate, not approved for customer release.

## R21: actual rendering evidence

- Main tested: 00c4df148a5454a3ad16a6d4990698a3d7e9a8ef.
- Run 47242282934, job 144735874253, artifact 15790694253.
- Previous run 47242678465 (c7a4e4506b7e149ac093cd75954b7c7676521646), job 144737084525, artifact 15791823715.
- Both job logs independently record expected=50, recorded=50, passed=50, failed=0, errors=0, missing/unexpected/duplicate=[], technicalPass=true, releaseEligible=false.
- Primary artifact SHA-256 reported by GitHub: 363e4b0897319c2267b4d6a4217b20fe0e64f426d540e863dfbc0060dba203de.
- Primary artifact batch.json and contact-sheet.png inspected. The second artifact was not independently inspected beyond job logs/metadata. Artifact retention ends 2026-12-18.
- Primary rendering: headless Chromium / SwiftShader, 320x320, official substrate #E9D9C8, 10 fixtures × 5 poses × two engines; report elapsedMs=8740. Not a physical device test.
- A blob 4126d8f6dd966696738d459338840c46feae05ae; B blob b14140df342b4685cadbf046fdae4c85094687ab; fixture source 8b8d3f6f222ac4acbb21489a9e96d0fd8085adf6.
- Browser log had one resource 404: server log identifies /favicon.ico; all renderer and model requests were HTTP 200. Action runtime Node 20 deprecation warning (runner used Node 24).

## R22: quantitative findings

Arithmetic means across the 50 primary report cases, not pooled pixel statistics:

| Metric | A | B | B−A |
|---|---:|---:|---:|
| P10 | 0.3602604 | 0.3628422 | +0.0025818 |
| P50 | 0.5536308 | 0.5577332 | +0.0041024 |
| P99 | 0.8845464 | 0.8564250 | −0.0281214 |
| Bright pixel share (Y >= 0.85) | 1.61236% | 1.35264% | −0.25972 pp |
| Near-saturated channel share (max RGB >= 250) | 1.96000% | 1.66458% | −0.29542 pp |

44/50 cases reduced bright share; 46/50 reduced near-saturated channel share; 39/50 increased P10, 11 unchanged, 0 decreased. P50 delta range −0.00016 to +0.01311. Maximum approximate foreground-mask mismatch 0.102%. Minimum common foreground pixels 34162/102400.

Per-fixture means across five poses:
| Sample | P50 delta | Bright delta pp | Near-saturated delta pp |
|---|---:|---:|---:|
| R01 | +0.00238 | −0.0686 | −0.0604 |
| R02 | +0.00207 | −0.1280 | −0.1264 |
| R03 | +0.00591 | −0.0680 | −0.0568 |
| R04 | +0.00279 | −0.0682 | −0.0578 |
| R05 | +0.00380 | −0.6014 | −0.5196 |
| R06 | +0.00294 | −0.0572 | −0.0818 |
| R07 | +0.01111 | −0.0910 | −0.0806 |
| R08 | +0.00280 | −0.9982 | −1.4154 |
| R09 | +0.00263 | −0.0718 | −0.1596 |
| R10 | +0.00459 | −0.4448 | −0.3958 |

These metrics include the visible metal clip and nose, edge antialiasing and imperfect RGB background masking. They are not head-only enamel color measurements. Near-saturated channels may reflect saturated pigments rather than specular clipping.

## Physical comparison

Original 10 transparent 256x280 PNGs IMG_2480–2489 compared side by side with the actual front A/B thumbnails from the primary CI contact sheet. The comparison is qualitative; original images are not committed in this change.

- B softens the strongest highlights; visually the change is subtle. The absolute photo match is not established.
- Current model shows a gold loop behind the ears even at front view; actual photographs do not show it there.
- Photos show three pearls below the head; these are not apparent in the tested CAT6 render.
- Gold nose appears less defined and flatter in A/B than in the physical photos. A matched-scale nose-to-head ratio is not yet measured.
- Physical flower/pattern edges are more organically curved, especially R03/R06/R09. V1.2 artwork is manually approximated, not the verified production recipe.
- Photo lower-face colors are cooler/pinker and render appears warmer/yellower in this comparison. Different lighting, crop, and source image processing prevent an absolute substrate adjustment.
- R05 and R08 show useful highlight reductions; R03 black and R09 saturated yellow deserve special inspection of finish and pigment fidelity.

## R23: decision and gates

B is preferred for the next experiment, based on the whole-visible-model technical result. Do NOT change production renderer, official substrate, palette, saved works, DB, or model from this evidence alone.
Outstanding gates:
1. Isolate enamel-only comparison (exclude metal/nose/pearls with validated mask); verify same material ROI, lighting limitations and pigment mapping.
2. Compare head-only preview versus product/hardware display; verify actual front silhouette and nose proportions, pearl/clip product configuration. Do not assume every product uses the same hardware.
3. Record reviewed images and manual material verdict for representative light, dark and saturated samples.
4. Run actual customer desktop/mobile workflow regression and physical-device/WebGL review.
5. Only then consider a scoped release of B, retaining A as rollback baseline.

## R24: integration decision

Do not add observed HEX recipes as selectable customer presets until pigment region mapping is verified. Existing customer homepage photo gallery stays intact. The 10 fixtures remain test/reference assets. An actual-photo inspiration gallery may be separately added without claiming exact color mapping or silently replacing existing designs.

## Evidence links
- https://github.com/KL-4ndroid/cat_studio/actions/runs/47242282934
- https://github.com/KL-4ndroid/cat_studio/actions/runs/47242282934/artifacts/15790694253
- https://github.com/KL-4ndroid/cat_studio/actions/runs/47242678465
