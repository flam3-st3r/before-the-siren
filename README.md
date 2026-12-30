# Before the Siren

A virtual reality first aid simulation with three emergencies, a Training Mode, a Certification Mode and a performance dashboard.

## Start it

- **On this PC:** double-click `Start simulation.cmd`. The page opens in your browser. Keep the black window open while you use it.
- **PC with a headset (Quest Link, Air Link, SteamVR):** connect the headset, start it the same way in Chrome or Edge, then press **Start in VR**.
- **Quest on its own:** see the next part.

## Put it on a Quest

The Quest browser only allows VR on a secure (`https`) address. GitHub Pages gives you one for free. Anyone with the address can open the page.

1. Sign in at https://github.com/new. Name the repository `before-the-siren`, choose **Public**, and press **Create repository**.
2. Press **uploading an existing file**. Drag in `index.html` and the folders `css` and `js`. Press **Commit changes**.
3. Open **Settings**, then **Pages**. Under **Branch** choose `main`, then press **Save**. Wait about two minutes.
4. In the Quest, open **Browser** and go to `https://YOUR-GITHUB-NAME.github.io/before-the-siren/`.
5. Wait until all three scenes are ready, then press **Start in VR** and allow VR if asked.

On a Quest the page switches to a lighter version by itself. After each VR run the result shows the average frames per second. 72 is the goal. Add `?quest` to the address on a PC to see the lighter version there.

It needs internet every time you open it: the first load is about 33 MB, and the 3D library, the font and the sound effects come from other sites.

## Controls

| | Screen | VR |
|---|---|---|
| Talk | Click a person | Point and pull the trigger |
| Pick up | Click an item | Grip |
| Use | Press and hold on the body, or `E` | Move your hand, trigger for the cap and the clip |
| Put down | `Q` | Let go of the grip |
| Move | Keys 1 to 4, or WASD | Left or right stick, or walk |
| Kneel | Choose "Kneel beside" | Kneel, or press B / Y |
| Heimlich | Stand right behind, press above the belly button, flick up | Stand right behind, hold both grips on the belly, pull in and up |

## The three emergencies

| Emergency | What is measured |
|---|---|
| Severe allergic reaction | Injector place (cm), tilt, hold time (3 s), second dose, report |
| Choking adult | 5 back blows (place, speed), 5 abdominal thrusts (place, direction, both hands), cycles |
| Severe leg bleeding | Time to pressure, tourniquet distance (2 to 3 in), rod turns, blood lost, time on the tag |

## Scoring

Score = 55% technique + 30% response time + 15% safety. Each step has a weight and a target time. In Training the target times are doubled.

To be certified: 80 points or more, no critical step missed, no dangerous mistake, and the patient is stable.

In Certification Mode the patient gets worse until you act, and details change each run: how many choking cycles are needed, whether a second dose is needed, where the wound is and how many turns the rod needs.

## Medical basis

- Choking: American Heart Association 2025 guidelines, 5 back blows then 5 abdominal thrusts. https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-basic-life-support
- Allergic reaction: American Red Cross, second dose after 5 to 10 minutes if there is no improvement. https://www.redcross.org/take-a-class/resources/learn-first-aid/allergic-reaction-anaphylaxis
- Bleeding: Stop the Bleed, tourniquet about 2 to 3 inches above the wound, never on a joint, turn the rod until bleeding stops, note the time. https://www.binghamton.edu/emergency/life-safety/stop-the-bleed/applying-a-tourniquet.html

Target times, score weights and how fast each patient gets worse are design choices for the simulation, not medical limits. Ask a certified first aid instructor to check it before you use it to teach. It does not replace a certified course.

## Voices

Every line is spoken, and the panel shows exactly the words that are said. Point at an answer to hear it read aloud. The Voice button turns speech off.

## Files

`js/core.js` shapes, textures, loading. `js/lines.js` every spoken line. `js/audio.js` voices and sounds. `js/people.js` characters, poses, faces, hands. `js/world.js` equipment. `js/rooms.js` the three rooms. `js/sim.js` VR, scoring. `js/scenarios.js` the three emergencies. `js/dashboard.js` saved runs and charts. `js/app.js` menu. `packs/` holds all models, pictures and voices.

See `CREDITS.md` for what was made by others.
