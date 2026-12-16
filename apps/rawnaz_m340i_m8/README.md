# Raz’s Clusters

An M8 look for the middle of the BMW M340i's cluster (iDrive 7), between BMW's own gauges.

- **M8:** two bowed rev blades, 0 to 7000 rpm, either side of the gear, the speed and the drive mode. It is the M theme of [bimmer-lab/apps](https://github.com/bimmer-lab/apps) (Cluster Themes 0.19.11, commit bfecc14, MIT), cut down to the middle window.
- **BMW's own:** nothing is drawn.

BMW's speedometer, rev counter and warning lights stay on screen; nothing is drawn over them. M8 does take the place of BMW's map in the middle while it shows. A warning, an open door or the assisted driving view takes the middle back.

M8 only shows live values. If speed or revs stop coming for 2 seconds it goes off and BMW's display is back; every layer also has a 2 second limit kept by cluster-render, so a hung app leaves no old gauge behind. The page marks the theme you saved and says beside it what the cluster really shows.

**Freeze check** (Settings, in Park only) stops the app for 6 seconds and then drops its connection for 6 seconds, to see on the car that M8 clears and comes back.

Needs cluster-render. Turn off other cluster themes: they cover this one. The other themes in the list are not available in this build.

Tests, on a built package: `node selector.test.cjs <package.tgz> [<older.tgz>]` and `node driving.test.cjs <package.tgz>`. They are software evidence only. See `LICENSE` and `NOTICE` for whose work this is.
