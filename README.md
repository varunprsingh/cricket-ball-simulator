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
- Switch between Ball, Swing, Pitch and Spin Labs using the top navigation. Ball type, overs and bat-contact settings transfer across the physics labs. Tactics Lab has its own interactive match setup.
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
- `swing.html`, `swing.css`, `swing.js` — interactive delivery analysis dashboard with 3D projected view, top/side views, animation and schematic airflow visualization.
- `swing-physics.js` — dependency-free numerical trajectory engine; `swing-physics.test.js` — consistency checks runnable with `node swing-physics.test.js`.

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

## Swing Lab (educational model)

Swing Lab numerically integrates the 3D ball trajectory using gravity, an air-relative drag force and a signed lateral swing coefficient. The 20.12 m pitch uses a 1.55 m release position and a batter plane 18.90 m from the bowling stumps; the representative ball mass is 159 g and diameter 72 mm. The user selects pace, seam angle, bowling length, crosswind, ball type and overs. Bat-contact settings transfer from Ball Lab; returning restores them. Release elevation is solved by bisection to target the requested bounce location; a restitution, tangential friction impulse and residual damping model the bounce. The dashed path is the same release in still air with the lateral force removed.

The coefficient interpolation is **not** a fitted predictive model. Published wind-tunnel literature reports conventional coefficients typically around +0.25 to +0.35 and reverse coefficients of smaller negative magnitude for a new ball, with considerable variation for old balls. The educational approximation allows a gradual Reynolds-number transition at a wear-dependent threshold and changes force direction relative to the seam. Age/brand and bat-wear factors are illustrative, not measured brand-specific values. Coefficient ranges guide the implementation but do not validate a delivery prediction. The airflow cartoon is a qualitative schematic, not a CFD calculation. Magnus and seam landing effects have separate experiments in Pitch and Spin Labs. Swing Lab isolates aerodynamic swing; all modules omit detailed turbulence, pitch measurements and exact on-field predictions.

References: [Grimshaw, Briggs & Atkins, 2024](https://doi.org/10.1017/flo.2024.4); [Parekh, Chaplot & Mittal, 2024](https://doi.org/10.1017/jfm.2024.135); [MCC Laws of Cricket, Laws 4 and 6](https://www.lords.org/mcc/the-laws-of-cricket).

## Pitch Lab

Compare balanced, hard/dry, grassy/firm, dry/dusty and damp/soft surfaces using illustrative restitution, friction and deformation damping parameters. Select leather or raised-seam contact and a landing angle. A bounded rebound-heading rotation models seam deviation without adding horizontal energy. The dashed reference uses a balanced pitch and leather contact at the identical release. Metrics include height at the batter, pace retained through impact, post-bounce turn and pace at the batter. Presets demonstrate contrasts rather than representing individual grounds.

## Spin Lab

Vary RPM, release pace, length, pitch and the rotation axis. The model integrates the Magnus force in flight using the cross product of angular velocity and relative airflow, with a bounded illustrative lift coefficient. At bounce, the tangential impulse is limited by contact friction and changes both linear and angular velocity assuming a solid sphere. Seam swing is disabled to isolate spin. Drift and dip are measured at a common position just before either trajectory bounces, compared with the same release at zero spin. Turn is the horizontal heading change at first bounce. Topspin, backspin and mixed-axis presets demonstrate the interactions, not measured individual bowlers.

## Tactics Lab

Move nine fielders by dragging the field diagram or using the selected-fielder arrow controls. The bowler and wicketkeeper are fixed. Test attack, spin attack, T20I powerplay/death and ODI middle-over presets can be mirrored for a left-handed striker. Select format and over to check standard full-innings men's fielding placement restrictions (including the 30-yard restriction area, leg-side and behind-square limits); the boundary is an illustrative 66 m circle. Shot direction and distance provide a geometric nearest-fielder-to-lane metric, not an expected-runs or catch prediction. A shareable URL encodes the current formation and match situation. Rain-shortened innings, slow-over penalties and other match-specific rules are not covered. See [ICC playing conditions](https://www.icc-cricket.com/about/cricket/rules-and-regulations/playing-conditions).

## Tests

```sh
node swing-physics.test.js
node tactics-engine.test.js
```

The suites check numerical finiteness and bounce targets, symmetry, conventional/reverse swing, ageing and wind, pitch contrast, spin drift/dip/turn, field formations, left/right mirroring, restriction phases, and invalid geometry. These are model consistency checks, not empirical validation.


## Experiment interface

The shared redesigned interface uses compact playback controls, active preset indicators, a ball condition report, and responsive desktop/mobile layouts; on narrow displays a Visualization/Controls switch avoids long scrolling. Ball Lab offers quick age presets at 0, 20, 50 and 80 overs; arrow keys and plus/minus keys can orbit and zoom a focused ball viewport. Share copies the current experiment configuration as a URL (the pinned comparison is session-only). In Swing, Pitch and Spin Labs, Pin comparison freezes the current delivery path and its four metric values, then overlays the pinned delivery in teal as parameters change. Clear comparison restores the original reference path. In Spin Lab the drift and dip metrics still use each delivery's zero-spin reference even while the pinned path is displayed. Tactics Lab retains the incoming ball condition in its navigation and share URL.

## Release position and delivery grip

Swing, Pitch and Spin Labs now expose the release coordinates (height, lateral position on the crease, forward distance from the bowling stumps) and intended line at the batter plane. A delivery's initial horizontal velocity aims from its selected starting coordinates toward that line; the numerical elevation solver then aims for the requested longitudinal bounce length. The first-bounce movement metric subtracts the intended geometric aim line, rather than treating the lateral starting position as aerodynamic swing. An explicit warning appears if the requested length cannot be achieved at the selected release and speed. The top and side canvases support dragging the release marker (top: horizontal position; side: forward distance and height), while sliders provide precise accessible control. Share links and navigation among delivery labs retain release coordinates.

Seam grip options are upright/angled, cross-seam, wobble seam and scrambled seam. In the educational aerodynamic model, upright seam retains the baseline coherence; cross-seam has a transverse seam plane, and wobble/scrambled seam use bounded deterministic oscillation with reduced coherence. These are qualitative teaching parameters, not wind-tunnel calibrated models or stochastic impact predictions. Spin deliveries include right-arm off-break, leg-break, googly, doosra, left-arm orthodox/wrist spin, topspinner, flipper, arm ball, and pure rotation-axis presets. They select illustrative normalized spin axes with editable RPM (no initial spin is also available). Pitch contact remains separately selectable; grip does not deterministically force the actual contact orientation. Spin Lab isolates spin by default and offers an optional seam-induced swing toggle. Swing and Pitch Labs also accept initial spin. Named delivery axes are illustrative rather than measured individual grips or biomechanics.

Research context: [Grimshaw, Briggs & Atkins, A review and reassessment of the aerodynamics of cricket ball swing](https://doi.org/10.1017/flo.2024.4); [Spratford et al., initial ball flight kinematics in finger and wrist-spin cricket bowlers](https://pubmed.ncbi.nlm.nih.gov/28532284/); [Leg Spin or Off Spin? Orthodox or Unorthodox?](https://pmc.ncbi.nlm.nih.gov/articles/PMC11985319/).

## Guided Learn mode

The Learn tab provides ten controlled A/B experiments: ball ageing and reverse swing, bat-contact wear, cross-seam, firm and damp pitch rebound, seam contact, topspin, off/leg spin, release angle, crosswind, and T20I powerplay fielding restrictions. Each lesson asks for a prediction, runs cases A and B using the existing numerical physics or field-rule engine, displays actual calculated results, and reveals a science explanation and research/rules link. Completion is saved locally after the learner opens the explanation; no account, server or analytics are required.

Trajectory comparisons hold the baseline's solved release elevation constant using `simulateAtAngle`, rather than silently re-solving for the same bounce length after changing the independent variable. Release-angle lessons vary location/aim direction explicitly. The free-lab case links transfer the experiment configuration but those labs re-solve the requested bounce length. The model coefficients remain illustrative rather than experimentally fitted. Field lessons use the same formation with only the over changed and standard full-length men's T20I conditions.

Run `node learn-engine.test.js` in addition to `node swing-physics.test.js` and `node tactics-engine.test.js`.
