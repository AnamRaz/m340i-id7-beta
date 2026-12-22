# M8 Cluster

Redraws the G20 M340i's instrument cluster in an M8-style layout: two glass rev blades (0 to 7,000 rpm), the gear
in the middle with the speed under it, tire pressures and temperatures on the left (or boost, coolant, oil and
intake), now playing (with a seek bar) or the drive mode rows on the right, fuel and oil temperature dials in the bottom corners (a warm engine reads mid-dial, as on BMW's own gauge),
a clear top, and BMW's own bottom bar left showing.

It is a modified copy of bimmer-lab's Cluster Themes 0.37.9 (MIT, see NOTICE). It only reads signals; it never
writes to the car's modules. It draws through cluster-render, and BMW's warnings take the cluster back while they show.

<p align="center"><img src="../../docs/images/m8-9-music.png" width="900" alt="M8 Cluster, 4th gear, 33 mph, with now playing"></p>

## Needs

- iDrive 7 (MGU) with the MGU Store.
- cluster-render, from the Store source robertnisipeanu/idrive-apps.
- Cluster Themes uninstalled, or set to Off in every drive mode: both apps draw the same cluster.

## Install

1. In the MGU Store, install **cluster-render** from the source `robertnisipeanu/idrive-apps`, or update it if it is there.
   M8 Cluster draws nothing without it.
2. Uninstall **Cluster Themes** (jsbaughman/apps or bimmer-lab/apps), **Cluster Themes Pro** and any other cluster theme app,
   or set each to Off in every drive mode. Two cluster apps get in each other's way.
3. In the Store, **Settings, Add source**, enter `AnamRaz/m340i-id7-beta`, and follow the **main** branch if it asks.
   Install **M8 Cluster**.
4. Parked, open **M8 Cluster** from the apps menu at least once, and pick **M8** on its page. The theme should replace
   BMW's cluster within a few seconds.
5. Still parked, check the seat belt light, the gear and drive mode block at the bottom right, and that a door left open
   brings up BMW's own warning.

## If the cluster stays on BMW's own

Read the last line of the Settings tab on the M8 Cluster page. It says why nothing is drawn:

- **cluster-render is not installed or not running:** install or update cluster-render (step 1), then restart the car.
- **connecting to cluster-render:** wait a few seconds; if it stays, update cluster-render and restart the car.
- **another app has the screen:** pick M8 on this page to take it back, and remove the other app (step 2).
- **paused: the car is off or switching on / off:** start the car (ready to drive), and it comes back.
- **off ... BMW's own cluster shows:** the drive mode is set to Off; pick M8 for it.

## Turn off and roll back

- Fastest: on the M8 Cluster page, set each drive mode to **Off (BMW's own cluster)**. Nothing is drawn and BMW's cluster shows.
- Remove: uninstall M8 Cluster in the Store. BMW's cluster comes back at the next start.
- Back to the old theme: reinstall Cluster Themes from its own source.

## Music and the BC button

- **Now playing:** while the car plays something, the right side shows the song, the artist and a seek bar of how far
  the song has played, in place of the drive setup rows. It shows what the head unit itself sends (the same text as the center
  screen's media bar). No album art: no signal an app can read carries the cover picture.
- **BC button** (the end of the left stalk): while music shows, each press flips the right side between now playing
  and the drive setup. BMW's own trip computer still steps to its next page underneath; an app can't stop that.

## R8 style

A second theme on the same page, dark and clean in the spirit of the R8's own sport view: one big round rev dial in
the middle (big numbers on a grey scale with the marks on an outer track, a red zone from just before 7,000 rpm, a dark
red needle hovering at a small step in the middle's polished ring, "1/min x 1000" curved round the middle, and
the speed and a big gear in its otherwise empty black centre), rev numbers that grow as the needle reaches them, polished metal rings, tire pressures round a car seen from
above on the left, now playing with a seek bar on the right (oil, coolant and boost when nothing plays), oil
temperature and boost along the bottom just above BMW's own strip, the time, outside temperature and range along the top (BMW's own copies in its strip are covered), and thin fuel (left) and coolant (right) bars at the sides. The shift lights flash the rim
red. Pick **R8 style** on the M8 Cluster page, for one drive mode or all of them. It is an original design with its own
dial drawing and typeface (Saira, SIL
Open Font License 1.1), with no Audi badges, typeface or artwork.

## Defaults for this car

Redline 7,000 rpm, shift lights from 3,000 rpm (flashing red, 4 times a second), 59 litre tank, US units, US Eastern time. The top is left clear; the Badge tab doesn't change it in this theme. BMW's drive mode words in its bottom strip are
covered (setting "Hide BMW's drive mode words in the bottom strip"; switch it off if BMW draws a black box there).
All of them are on the Settings tab.
