# Demo overlay (mock mode only)

Synthetic GDELT ArtList answers used ONLY by the collector in mock mode (`--mock` / `RADAR_MOCK=1`), tried before
the normal fixtures in `../`. They are NOT recordings: each region gets one cluster of three near-identical
headlines from three fictional `.example` outlets, so a mock poll publishes at least one live Story per region
(contract §4.7: >= 3 posts from >= 2 publishers) and the Story / source panels can be shown offline. The Bojonegoro
file repeats the four articles of `../gdelt/artlist.bojonegoro.json` first. The adapter selftest never reads this folder.
Each region also has one headline in its regional language (Javanese, Sundanese, Minang) from a fictional outlet, so
the language detection and the language tag can be shown end to end in mock mode.
