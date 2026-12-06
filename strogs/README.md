# STROGS — Storage Record Systems

v0.0.01 · LOGSPACE

Local-first Turkish household inventory web app. Open index.html via HTTPS (GitHub Pages). Data and images remain in IndexedDB on the user's device. JSON backup is recommended. Google MediaPipe EfficientNet-Lite0 inference runs on-device; model and libraries are downloaded from public CDNs, no paid API or API key. QR generation/reading and Excel export also use free client-side libraries. Model accuracy is limited; semantic search is a local synonym heuristic, not a language model. No voice recording, accounts, family sync or background push notifications. Reminders appear in the app. Offline access requires a successful initial load; AI and external libraries must first be downloaded while service worker is active.