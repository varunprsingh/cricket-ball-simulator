# Cherry Lab — 3D Test Cricket Ball

An original, dependency-free WebGL 2 project modelling a traditional red cricket ball.

## Run

Open `index.html` directly in a recent Chrome, Edge, or Firefox browser. No npm install, build step, server, or external assets are required.

Alternatively, from this folder:

```sh
python -m http.server 8000
```

Open `http://localhost:8000`.

## Controls

- Drag across the 3D viewport to orbit the ball; scroll to zoom.
- Spin or pause the ball, set its RPM, and choose a local rotation axis.
- Toggle 0.1× slow motion to inspect high-speed rotation.
- Select Dukes, SG, or Kookaburra. Switching ball types preserves overs, spin and camera settings for comparison.
- Adjust overs bowled (0–120) and lighting. Drag to orient the seam and scroll to magnify instead of using separate sliders.
- Adjust bat contacts per over (0–6) and typical shot intensity (defensive, mixed, or attacking). Zero contacts isolates the base pitch/outfield wear model.
- One hemisphere is maintained shiny by default. As overs increase, the other half develops progressively more scuffs, roughness, and dullness while the maintained half retains most of its gloss. Drag the ball to inspect either side.
- Use Reset view to restore the camera orientation and zoom without losing the selected ball and wear settings, or use the top reset button to restore all initial settings.

## Source layout

- `index.html` — interface and controls.
- `style.css` — responsive dark studio layout.
- `app.js` — WebGL mesh creation, procedural GLSL material, projection and rotation matrices, render loop, and interaction.

The ball is a tessellated sphere displaced around its equator to form a raised seam. The procedural fragment shader supplies leather grain, scuffing, a central join, and six staggered stitch rows. The material is fully generated in code. Ball condition uses overs bowled as an illustrative ageing proxy, applying different surface roughness to each hemisphere. Spin uses RPM-to-radians-per-second conversion and frame delta time. Motion and wear are illustrative; this is not a calibrated model of cricket-ball flight, deformation, reverse swing, or impact.

## Visual reference and construction

The revised model uses a four-piece leather shell, two shallow quarter seams, two raised lips at the primary seam, six raised cream cotton stitch rows, and lacquer-like reflections. Abrasion develops in irregular patches with localized scratches, dents, darker leather, and worn thread rather than uniformly over the shell.

- [Grimshaw, Briggs & Atkins (2024), *A review and reassessment of the aerodynamics of cricket ball swing*](https://doi.org/10.1017/flo.2024.4), Figure 1 and discussion of cricket ball construction.
- [Dukes Special County Grade 1 — close-up product photography](https://www.morrant.com/cricket_balls/dukes_special_county_grade_1_red_cricket_ball/105771_p.html).
- [Weathered cricket-ball photograph](https://images.unsplash.com/photo-1690111354184-cceee42df518).

Photographs are visual references only; no images or trademarked artwork are embedded in the model.

## Ball profiles and seam ageing

`BALL_PROFILES` in `app.js` defines the initial seam height and width, maximum flattening, stitch relief, stitch spacing/irregularity, thread wear, leather colour, gloss, and abrasion for each model. Values are qualitative visual parameters, not measured specifications or product guarantees.

| Model | Seam and stitching model | Visual ageing model |
|---|---|---|
| Dukes | Pronounced ridge; six hand-stitched rows | Slower seam flattening and thread wear |
| SG | Broad, upright seam; six hand-stitched rows | Prominent stitching with gradual scuffing and flattening |
| Kookaburra | Lower seam; hand-sewn centre rows and more regular machine outer rows | Faster loss of seam prominence and local thread wear |

All three models show localized seam abrasion and flattening, loss of stitch height and width, discolouration, frayed fibres, and small worn stitch gaps at severe simulated wear. The maintained hemisphere still retains its shine. The condition labels describe the simulation only; actual ageing depends on pitch, ball batch, weather, bowling and maintenance.

### Independent bat-contact wear

The base overs wear primarily represents pitch/outfield contact. Bat wear uses the estimated total contacts (`overs × contacts per over`) and a qualitative shot intensity multiplier. The separate saturating contact dose drives localized pressure scuffs, lacquer loss, fine creases, shallow residual dents, additional seam flattening, thread abrasion and slightly deeper quarter seam grooves. Impact regions are deterministic across the sphere for reproducibility, not individual recorded shots. Even the maintained hemisphere can accumulate permanent impact marks. Set contacts per over to 0 to see the difference at an identical overs count. No impact-energy, rebound, or material-failure measurements are claimed.

The physical motivation is discussed in Grimshaw et al. (2024), linked above: both bat and ground impacts contribute to leather roughening and seam compression or damage. The separate functions and coefficients used here are visual approximations.

Construction references:

- [Dukes production and hand stitching](https://www.dukescricket.com.au/dukes-production.htm)
- [SG Test red leather ball](https://shop.teamsg.in/products/sg-test-red-leather-cricket-ball)
- [Comparison of Test cricket balls, Indian Express](https://indianexpress.com/article/explained/three-of-a-kind-different-balls-used-in-test-cricket-5625340/)
