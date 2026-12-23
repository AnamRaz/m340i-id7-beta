# M340i iDrive 7 apps

**M8 Cluster** (apps/m8_cluster): an M8-style instrument cluster for a G20 M340i on iDrive 7, installed through the
MGU Store. See apps/m8_cluster/README.md for install and rollback.

**BMW Cluster** (apps/bmw_cluster): supercrossed's Artura Cluster (MIT, https://github.com/supercrossed/artura-cluster)
with its settings menu, its looks (Senna, 720S, 750S and more) and the M8 and R8 looks from M8 Cluster. The left panel can
show what's playing (Music). The rev needle can follow M8 Cluster's own revs, 60 times a second ("As M8 and R8", the
default). Install one cluster app at a time: uninstall M8 Cluster before installing BMW Cluster, and the other way round.
Third-party notices: apps/bmw_cluster/NOTICE.

Built from bimmer-lab's apps (https://github.com/jsbaughman/apps, MIT, LICENSE) and cauliflowermossgrape's MGU App Kit
(kit/, MIT). bench/ runs the app on a desktop for testing; docs/DEVELOPING.md has the details.
