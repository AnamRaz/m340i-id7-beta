# M8 Selector Test

A separate iDrive 7 Settings app for a parked persistence check. It stores one choice in its own app data. It has no cluster renderer, vehicle telemetry, network client or background startup. An existing cluster app runs independently.

Open M8 Selector Test, choose Save M8 and check Saved choice. After a normal restart that creates a new app process, open the tile again and check At app start. Repeat with Save Off. Opening the tile a second time in the same process keeps the original At app start value. This checks this probe's storage only.

The source layout and native Settings resources use the MIT-licensed jsbaughman/apps kit at d1a725b97cd4915e9f8ff28e1a8b2e42a932dbb8. License notices are in the app folder.
