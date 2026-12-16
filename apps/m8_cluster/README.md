# M8 Cluster

Redraws the G20 M340i's instrument cluster in an M8-style layout: two glass rev blades (0 to 7,000 rpm),
the gear in the middle with the speed under it, boost, coolant, oil and intake on the left, the drive mode
rows on the right, fuel and oil temperature arcs, and the clock, range and outside temperature along the bottom.

It is a modified copy of bimmer-lab's Cluster Themes 0.37.9 (MIT, see NOTICE). It only reads signals; it never
writes to the car's modules. It draws through cluster-render, and BMW's warnings take the cluster back while they show.

<p align="center"><img src="../../docs/images/m8-2-sport-3rd-4200.png" width="900" alt="M8 Cluster, Sport, 3rd gear, 4,200 rpm"></p>

## Needs

- iDrive 7 (MGU) with the MGU Store.
- cluster-render, from the Store source robertnisipeanu/idrive-apps.
- Cluster Themes uninstalled, or set to Off in every drive mode: both apps draw the same cluster.

## Install

1. In the MGU Store, install cluster-render if it is not there.
2. Add this repository as a Store source (Sign in with GitHub first if the repository is private) and install **M8 Cluster**.
3. Parked, open **M8 Cluster** from the apps menu. M8 is on in Comfort, Sport and Eco Pro.
4. Still parked, check: the seat belt light, the gear and drive mode block at the bottom right, and that a door left open
   brings up BMW's own warning.

## Turn off and roll back

- Fastest: on the M8 Cluster page, set each drive mode to **Off (BMW's own cluster)**. Nothing is drawn and BMW's cluster shows.
- Remove: uninstall M8 Cluster in the Store. BMW's cluster comes back at the next start.
- Back to the old theme: reinstall Cluster Themes from its own source.

## Defaults for this car

Redline 7,000 rpm with the shift point 300 rpm before it, 59 litre tank, US units, US Eastern time, badge "M340i".
All of them are on the Settings tab.
