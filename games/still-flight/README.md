# Still Flight Lab

In the flight prototype, three ancient rings drift just ahead of the suit. Hold Space within 2.5 m at relative speed below 1 m/s to grip; release Space to let go. Enter secures a grip or directly latches a reachable anchor; Enter again detaches. A latched anchor persists after Space release. Holding Space while approaching grabs automatically when eligible. Losing focus releases temporary grips but preserves latched anchors. Any anchor can be grabbed. Resources are unlimited for practice.

Grabbing mixes linear momentum using a 100 kg suited astronaut and cargo masses of 180, 280, and 380 kg. Thrusters and stabilization act on the combined mass with reduced response. The grip preserves the relative pose as cargo rotates. Releasing preserves cargo drift and astronaut velocity, including motion from rotation. Angular momentum transfer is a simplified mass-weighted approximation, not a full inertia-tensor or articulated grip simulation.

Free-flight body contact uses overlapping samples at the helmet, torso, legs, and boots against oriented platform boxes and ring rims. A mass-weighted impulse with 0.12 restitution transfers linear momentum on impact; penetration correction separates both bodies. Adaptive translation substeps reduce tunneling. Cargo can also bump other cargo. Friction, collision torque, and individual finger contacts are omitted. Attached objects skip contact resolution against the suit.

## Flight controls

Select **Begin Practice** for the suit computer's first flight lesson. Complete or skip the lesson for free flight. Use **Reset Practice** to restore the planets and start over.

| Input | Flight action |
| --- | --- |
| W / X, A / D, Z / C | Forward / reverse, strafe left / right, headward / footward |
| Arrows, Q / E | Pitch and yaw, roll left / right |
| S | Hold to stabilize |
| Space, Enter | Hold to grip, toggle an anchor |
| Either mouse button or one finger on the visor | Hold and drag to glance, release to recenter |
| F | Fire toward the center of the camera view |
| R, Ctrl | Toggle object markers, toggle detailed telemetry |
| Tab | Hold for suit reassurance |
| M | Toggle both glove displays between rear cameras and instruments |
| Click or tap a glove display | Switch just that hand |
| V | Open or close suit inspection |
| Esc | Close inspection, otherwise pause or resume |

Choose **Inspect suit** before starting or while paused. V also works mid-flight. Drag or use the left and right arrows to rotate. Select **Helmet** for a close view and **Full suit** to zoom back out. Flight and lesson progress freeze while the suit is on display.

Thrust follows the suit. Releasing a key stops acceleration and preserves momentum. The hand poses are animated input feedback. VR tracking, a story mission, and orbital gravity are outside this practice build.

## Travel through the horizon

From the starting point in Pelagic, turn about 34° right, level with the first ring, and thrust toward the dark center marked **HORIZON**. Hold S to stop turning before flying forward. The outer glow is safe to skim. The pull starts gently at about 7.3 m from the center. Once you cross the 3.17 m boundary the trip is one-way. Toggle R for a clear view or to restore route names and distances.

The Interstice is shared by three systems. Enter the blue-white opening on the left to return to Pelagic, violet in the middle for the icy rings of Borealis, or amber on the right for Ember. Each has a black hole leading back to the Interstice. Arrival levels the suit and stops its motion. Release thrust to hover. Crossing during the lesson ends it and starts free flight.

Platforms, stray rocks, and planet fragments can drift through independently. A platform sent ahead can be found, grabbed, and taken to another system. Enter while gripping or latched to travel together. Objects left behind retain their state for the session. Reset Practice restores the starting sky, all three platforms, and the original planets. Planets stay in their home systems. Passing through a horizon separates linked rings.

`passage.ts` handles the local gravitational pull and transfers. `crossroads.ts` keeps track of planet visibility, destruction, and loose material. `horizons.ts` draws the rotating accretion streams, curved secondary images, and shadow or luminous core from each camera's viewpoint. Gravity and lensing are stylized for play.

## Alien rings and glove displays

Each platform has a live black mirror directly below its five-meter opening. Look down over the surface to see the astronaut and the sky. The deck follows the platform as it moves and rotates.

To try linking all three from the starting position, approach the first opening slowly. Within 2.5 m and below 1 m/s, press Enter. Push forward with W until the platforms pull into line. Cyan rings float freely, violet light connects linked rings, and the ring you hold stays gold. Hold S to steady the assembly, press Enter to let go, then fly straight through. A hit on a linked rim or base breaks the whole connection and sends the platforms drifting apart. All three survive and can be linked again.

Each crossing adds speed along the ring axis in the direction of travel. The first adds 2.5 m/s, the next linked ring adds 5 m/s and the third adds 9 m/s. The effect works from either end and also applies to loose rocks and planet fragments. Try the rock just left of the starting path. The suit thrusters alone reach 10 m/s. The suit retains extra speed after a pass until you brake or collide. Use R to hide the brief speed gain with the object markers.

A square display sits flush in the armor on the back of each glove. Both start in rear camera mode. The views overlap directly behind the suit and follow the gloves as they turn. Switch the left display to see speed in m/s and the right to see spin in degrees per second. If the two displays are in different modes, M returns both to camera view.

`reflections.ts` projects the scene onto the visible side of the glass from a reflected viewpoint. The camera feeds exclude the suit and reflective glass to prevent feedback. `tablets.ts` draws the viewfinders and instruments. Only visible displays need live feeds, and phone rendering uses smaller textures.

## Visuals

The suit pairs worn off-white armor with navy joints, carbon-fiber hardware and a gold visor. The two red chevrons lead to the collar latch. Look down by holding either mouse button and moving down to see them in flight. Deck mirrors show the same moving suit seen in first person. Drag down to lean forward over the collar and see both boots. Only the helmet shell is hidden in first person. The floating pose in flight and inspection brings the knees forward and lets the feet hang below them, following the neutral posture reference in [NASA’s spacesuit anthropometry presentation](https://ntrs.nasa.gov/citations/20240009834). The gold faceplate reflects a procedural sun and planet limb.

The game generates its sky, surface detail, and meshes locally. The sun in `main.ts` drives lighting across the sky, suit, and planets. `surface.ts` generates a shared noise texture. `sky.ts` batches stars into a single mesh. `worlds.ts` shades planets, atmospheres, and ring shadows. `hardware.ts` and `gloves.ts` build the station decks and articulated gloves. `effects.ts` owns short-lived flashes and exhaust, independent of the physical debris.

Run `npm run dev` from the repository root and open `/games/still-flight/`. The compact renderer loads on coarse pointers. Append `?mobile` to preview its landscape interface. Phone tilt needs a secure context and device permissions. Reduced motion softens the flashes.

Run `node --experimental-strip-types games/still-flight/visuals.test.mjs` to check both scene configurations, ring openings, glove poses, pilot sightline, inspection camera, mirror projection, glove cameras and controls, suit colors, planet hierarchy, travel through all three routes, cargo recovery, and effect cleanup. Run `node --experimental-strip-types games/still-flight/rings.test.mjs` to check linking, separation, momentum, two-way crossings and speed limits. Run `npm run build` to check TypeScript and build the site.
