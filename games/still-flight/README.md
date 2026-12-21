# Still Flight Lab

The suit powered up hours before the astronaut woke. Its computer recognizes the equipment but cannot identify the stars or the structures ahead. Flight training covers the suit controls. Discovery is up to the player.

During the wake-up alarm the planets rotate, the rings glow in sequence and the wreckage drifts. After 30 seconds, loose objects follow a gentle arc so the supplies stay nearby. Pressing Space or choosing **Engage Manual Control** preserves their motion and starts the flight and suit timers.

Hold Space within 2.5 m of a rim, platform surface, or loose object's surface at relative speed below 1 m/s to grip. Release Space to let go. The open center of a ring has no grip point. The Space indicator lights when you can grab. A failed attempt shows whether to slow down or move closer. Enter secures a grip or directly latches a reachable anchor; Enter again detaches. A latched anchor persists after Space release. Holding Space while approaching grabs automatically when eligible. Losing focus releases temporary grips but preserves latched anchors. Any anchor can be grabbed. In Diagnostics, use supplies recovered from wreckage to repair the suit and replenish air and power.

Grabbing mixes linear momentum using a 100 kg suited astronaut and cargo masses of 180, 280, and 380 kg. Thrusters and stabilization act on the combined mass with reduced response. The grip preserves the relative pose as cargo rotates. Releasing preserves cargo drift and astronaut velocity, including motion from rotation. Angular momentum transfer is a simplified mass-weighted approximation, not a full inertia-tensor or articulated grip simulation.

Free-flight body contact uses overlapping samples at the helmet, torso, legs, and boots against oriented platform boxes and ring rims. A mass-weighted impulse with 0.12 restitution transfers linear momentum on impact; penetration correction separates both bodies. Adaptive translation substeps reduce tunneling. Cargo can also bump other cargo. Friction, collision torque, and individual finger contacts are omitted. The suit ignores its own attachment but can still hit another object. Intact planets act as fixed spherical surfaces.

## Flight controls

Press **Space** or select **Engage Manual Control** to answer the suit computer and silence the red visor alarm. Release Space before pressing it again to grab. The visor pulses green twice as you take control and flight training begins. With reduced motion enabled, the warning is steady and the green light fades once. On mobile, hold the phone sideways and allow motion access when prompted. Complete or skip training for free flight. Select **TRAINING** beside Enter or in the bottom touch controls to restart flight training from the starting position. When paused, **RESUME** continues your flight. Use **RESET** during flight to restore the planets and start over.

| Input | Flight action |
| --- | --- |
| W / X, A / D, Z / C | Forward / reverse, strafe left / right, headward / footward |
| Arrows, Q / E | Pitch and yaw, roll left / right |
| S | Hold to stabilize, or match the tethered surface’s motion |
| K | Tap to connect a gravitational tether, hold to reel, tap again to disconnect |
| Space, Enter | Hold to grip, toggle an anchor |
| Either mouse button or one finger on the visor | Hold and drag to glance, release to recenter |
| F / J | Fire the left / right photon blaster, or click its matching HUD key |
| R, Ctrl | Toggle object markers, toggle detailed telemetry |
| Tab | Hold for suit reassurance |
| ? or / | Cycle both glove displays through rear cameras, instruments and charge |
| Click or tap a glove display | Switch just that hand |
| V | Open or close suit inspection |
| Esc | Close inspection, otherwise pause or resume |

Aim the crosshair at a rock, fragment, rim or platform within 40 m. Cyan brackets show the surface range, and the **K** button (**TETHER** on touchscreens) turns green when you can connect. Tap to link, or hold it from the start to pull. Releasing a hold lets you coast. Hold again to resume pulling or tap to disconnect. The connection breaks beyond 50 m. Only one surface can be linked at once.

The field applies equal and opposite impulses to the suit and cargo. It counts a linked set of platforms as a single mass. Reeling targets up to 3 m/s of closing speed and brakes toward a 2 m gap. Release early and inertia carries both bodies onward. Hold **S** to match drift relative to the moving surface. The suit assists rotation gradually and drops an unsafe lock. When the brackets turn green, **Space** takes over with a physical grip and releases the tether. **Enter** latches the grip.

Choose **Diagnostics** before starting or while paused. V also works mid-flight. Drag or use the left and right arrows to rotate. Select a system to turn the suit toward its hardware. Dashed lines lead to the far side of the suit. Select **Helmet** for a close view and **Full suit** to zoom back out. Flight and training progress freeze while the suit is on display.

Two ruptured lockers drift ahead of the starting position. Each contains one seal cassette, one full air bottle and one full power cell. The first seal fault appears after 45 seconds of flight, or earlier after a hard impact. At 90% integrity, a full tank lasts about five minutes. A fully breached suit drains it in 50 seconds. The left gauntlet shows the leak. Diagnostics shows oxygen and estimated time to reserve.

Tether to a locker and grip or anchor to open its service port. Use **1** to take a cassette, then **1** again to apply it, or carry it and patch later in Diagnostics. **2** connects air and **3** connects power. Tap again to disconnect. Releasing grip stops the transfer and preserves both levels. A full patch seals the leak. Air must still come from a bottle. Diagnostics can move suit battery charge into the wrists at 2% per shot. The service controls also support touch.

A damaged seal chills the visor rim. Frost spreads as tank oxygen falls below 40%. The perimeter lights reflect off the crystals and pulse amber at 25% and red at 10%. Once integrity reaches 50% or lower, the next distinct hard impact (at least 2 m/s closing speed) cracks the visor. A seal cassette repairs the crack. Restoring pressure and sealing the suit lets the glass thaw.

An empty main tank starts a 60-second in-suit air countdown. Blood O₂ is a gameplay meter that drops as the pilot loses peripheral vision. Diagnostics stays accessible, and the clock runs during repairs. A spare or connected bottle stops the countdown and gradually restores vision. The remaining reserve carries over if the tank empties again. At zero reserve the pilot loses consciousness. Press Space or choose Restart flight to begin with fresh stocks. Water is monitored but has no consumption or recovery mechanic in this encounter.

Press **4 · Stow supplies** while gripping a locker to pack its remaining air, power and cassette. The suit has room for one extra tankful and one extra cell’s worth of power. Any overflow stays in the locker. In Diagnostics, **Use spare air** and **Use spare cell** draw only what fits. Identified lockers keep a **SALVAGE** or **EMPTY LOCKER** marker while navigation is on, even after drifting out of sight.

Thrust follows the suit. Releasing a key ends thrust. Gravity and collisions can still change your velocity. The hand poses are animated input feedback. VR tracking, a story mission, and orbital gravity are outside this practice build.

## Gravity and transit

The first unidentified structure is 100 m from the initial position. The primary black hole is 680.8 m away, measured to its center. Its field fades in between 336 m and 288 m. Further in, halving the distance quadruples acceleration. The pull matches the unloaded suit’s 1.2 m/s² thrust at 84 m and exceeds it inside that distance. The visible horizon has a radius of 12 m. The two other systems use the same ratios at a smaller scale. Unaffected regions retain the original assisted stabilization.

A pulsing amber visor and a priority suit message warn of a significant inward pull or a projected approach within five seconds. Red marks insufficient braking distance or insufficient thrust for the current load. Speed matters. A fast approach can become unrecoverable sooner. The warning remains available with training skipped and navigation hidden. Reduced motion gives a steady tint.

The suit reports observations and ranges without labeling destinations. The Interstice still connects all three systems. On arrival the suit levels and comes to rest. Crossing during training ends it and starts free flight.

Platforms, stray rocks, and planet fragments can drift through independently. A platform sent ahead can be found, grabbed, and taken to another system. Enter while gripping or latched to travel together. Objects left behind retain their state for the session. RESET restores the starting sky, all three platforms, and the original planets. Planets stay in their home systems. Passing through a horizon separates linked rings.

`passage.ts` handles the local gravitational pull and transfers. `crossroads.ts` keeps track of planet visibility, destruction, and loose material. `horizons.ts` draws the rotating accretion streams, curved secondary images, and shadow or luminous core from each camera's viewpoint. Gravity and lensing are stylized for play.

## Alien rings and glove displays

Each platform has a live black mirror directly below its 16-meter opening. Look down over the surface to see the astronaut and the sky. The deck follows the platform as it moves and rotates.

The rings start 30 m apart on 19 × 21.6 m mirrored platforms. Violet filaments mark a magnetic link. A hit on any linked rim or base separates the group. The free rings turn cyan and the one you grab turns gold. To reconnect them, move one platform in line with the next, facing the same way. Approach slowly and let the field close the gap. The assembly works in either direction.

The first crossing adds 12 m/s, the second adds 22 m/s and the third adds 42 m/s. At the initial cruise speed that gives 22, 44 and 86 m/s against the 10 m/s suit limit. A brief readout shows speed, the multiple of suit speed and one illuminated bar per stage. Loose rocks and planet fragments receive the same boost. You can brake or steer after launch. Reduced motion keeps the physics and readout while disabling the lens changes and peripheral trails.

A square display sits flush in the armor on the back of each glove. During wake-up the glass stays dark while the rims pulse red with the visor. Engage manual control to bring both rear cameras online. The rims follow the visor’s green confirmation pulses and its collision, gravity and impact warnings in all display modes.

The views overlap directly behind the suit and follow the gloves as they turn. Switch the left display to see speed in m/s and the right to see spin in degrees per second. If the displays are in different modes, ? returns both to camera view. Select Charge to monitor both forearm blasters continuously.

Each shot briefly brings up the firing hand’s charge bar, then restores its selected view. Blue segments count the shots remaining. One shot blinks yellow, an empty cell pulses yellow, and a shrinking orange line shows cooldown time. Reduced motion uses steady warnings.

`reflections.ts` projects the scene onto the visible side of the glass from a reflected viewpoint. The camera feeds exclude the suit and reflective glass to prevent feedback. `tablets.ts` draws the viewfinders and instruments. Only visible displays need live feeds, and phone rendering uses smaller textures.

## Visuals

The suit pairs worn off-white armor with navy joints, carbon-fiber hardware and a gold visor. The two red chevrons lead to the collar latch. Look down by holding either mouse button and moving down to see them in flight. Deck mirrors show the same moving suit seen in first person. Drag down to lean forward over the collar and see both boots. Only the helmet shell is hidden in first person. The floating pose in flight and inspection brings the knees forward and lets the feet hang below them, following the neutral posture reference in [NASA’s spacesuit anthropometry presentation](https://ntrs.nasa.gov/citations/20240009834). The gold faceplate reflects a procedural sun and planet limb.

The game and the lighting study share the painted light bands, weather and stellar flare in `illustration.ts` and the worn material finishes in `paint.ts`. The hand, wrist seal and forearm rotate together in `pose.ts` and `body.ts`. Each launch briefly lights the gloves unless reduced motion is enabled. The small flakes near the wreck are decorative. The two lockers, the torn hull and the loose rocks are physical objects.

The game generates its sky, surface detail, and meshes locally. The sun in `main.ts` drives lighting across the sky, suit, and planets. `surface.ts` generates a shared noise texture. `sky.ts` batches stars into a single mesh. `worlds.ts` shades planets, atmospheres, and ring shadows. `hardware.ts` and `gloves.ts` build the station decks and articulated gloves. `effects.ts` owns short-lived flashes and exhaust, independent of the physical debris.

Run `node games/still-flight/export.mjs` from the repository root to rebuild the single-file game at `outputs/Still.html`. Run `node games/still-flight/study/pose.test.mjs` to check both wrists through turns, thrust and grip poses.

Run `npm run dev` from the repository root and open `/games/still-flight/`. The compact renderer loads on coarse pointers. Append `?mobile` to preview its landscape interface. Phone tilt needs a secure context and device permissions. Reduced motion softens the flashes.

Run `node --experimental-strip-types games/still-flight/visuals.test.mjs` to check both scene configurations, ring openings, glove poses, pilot sightline, inspection camera, mirror projection, glove cameras and controls, suit colors, planet hierarchy, travel through all three routes, cargo recovery, and effect cleanup. Run `node --experimental-strip-types games/still-flight/rings.test.mjs` to check linking, separation, momentum, two-way crossings, speed limits and the alarm sequence at three frame rates. Run `node games/still-flight/salvage.test.mjs` to check the reserve countdown, frost, recovery and supply limits. Run `npm run build` to check TypeScript and build the site.
