# Imagegen Notes

Reference role: user-provided target visual style.

Desired asset direction if generated later:

```text
Use case: stylized-concept
Asset type: browser game city map background
Primary request: Singapore-inspired isometric management-game city map for SimSingapura
Scene/backdrop: island city with waterways, HDB blocks, MRT lines, hawker centres, port/industrial west, central civic core, greenery, coastal edges
Style/medium: modern tycoon/simulation game concept art, readable isometric UI background
Composition/framing: wide 16:9 map, clear negative areas for HUD overlays, labels added by app not baked into image
Lighting/mood: bright strategic management game, crisp readable details
Color palette: deep water blues, lush greens, concrete whites, warm civic highlights
Constraints: no real map claim, no photorealism, no embedded readable text, no logos, no watermark
```

Decision for this pass:

- Do not generate a blocking map image.
- Build a code-native isometric city/map layer so Town state, labels, selection, metrics, and policy badges remain dynamic.
- Keep generated image usage as an optional future asset path.
- This follows the imagegen skill's guidance to avoid raster generation when the visual is better handled as dynamic HTML/CSS/canvas-like UI. A GPT Image 2 map can be added later as a cached, non-blocking background asset.
