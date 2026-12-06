# STROGS — Storage Record Systems

**v0.0.11 · LOGSPACE**

[Launch STROGS](https://frkn3d.github.io/game-lab/strogs/)

Local-first Turkish household inventory. No account, voice recording, family sync, backend or paid AI API. Records and photos stay in IndexedDB. JSON backup strongly recommended. Google MediaPipe EfficientNet-Lite0 runs on-device after model/library download from public CDNs. Predictions are suggestions; exact spare part identification is not guaranteed. Search is a local keyword/synonym/typo heuristic, not a language model. Reminders appear in-app or may be exported to a calendar via ICS.

## v0.0.11 — Simple mobile edition
- One-column mobile-first layout, including desktop; search-first home and three bottom navigation actions.
- Full-screen three-step item wizard: name (manual, catalogue or optional photo recognition), quantity/status, address/location. Optional note/photo step.
- Address creation inside the wizard is staged until item save; existing data IDs and metadata retained. New address names infer city/type where possible.
- Warranty tracking and its spreadsheet column removed; old warranty data remains in JSON for non-destructive backup compatibility. Prices, model, serial and other old fields are no longer requested in the simple form.
- Advanced functions grouped in Other or item details. All 1,767 catalogue choices remain available.
- Backward-compatible offline assets and versioned shell.

## v0.0.10 — addresses & item catalog
- Multiple root addresses with property type, city, district, neighborhood/village and optional details. Nested room, cabinet, drawer, shelf and box types. Existing IDs and records retained; old root locations can be classified by editing them.
- Offline catalog: 1,767 item/size choices in 22 main and 41 subcategories. Single selection populates the editable item form; bulk selection supports individually edited names and counts at one location.
- Address filters, grouped location pickers, subcategories, search and export fields, backup compatibility.
- Catalogue is a curated expandable list rather than an exhaustive list of every possible household item.

## v0.0.09 — Storage theme
- Warehouse-inspired navy, kraft and amber palette, shelf illustration, matching light/dark appearance and new app icon.
- Removed API-cost copy from navigation. No inventory schema changes.
- Versioned offline assets.

## v0.0.08
- Batch entry, quantity adjustment, stock splitting and transfer, duplicate record, favorites, combined inventory summary.
- Search ranking with Turkish normalization, synonyms, typo tolerance, and barcode/asset-code lookup.
- Item reminders, calendar export, activity log, existing warranty/loan/stock lists.
- Dark/light/system appearance, online/offline indicator, update control.
- Backward-compatible data, automatic previous snapshot, manual backup/recovery, validated JSON restore, safer photo handling.
- Versioned offline shell. AI, QR and Excel dependencies are cached after successful download while a service worker controls the page. No guaranteed offline access before initial download.

## Testing
Static JavaScript parsing and 16 logic checks passed: legacy migration, nested locations, batch validation, partial/full transfers, combined quantity, synonym/partial/barcode search, shopping deduplication, quantity bounds, backup fields, blank price, loan-safe copy, enhanced views. Browser end-to-end, actual AI inference and camera tests still required.

Run a static server in the repository root (e.g. `python -m http.server 8000`) and open /strogs/. Camera requires HTTPS or localhost. No build step.