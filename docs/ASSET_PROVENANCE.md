# Asset provenance (audit finding F-05)

Where textures come from, stated precisely. Do not describe a source as "official" unless it is one.

| Source | What it is | Used for | Notes |
|---|---|---|---|
| `assets.mcasset.cloud` | **Third-party community mirror** of Minecraft Java Edition assets (not operated by Mojang/Microsoft) | `/api/mojang/texture` proxy (tries 1.21.11, then 1.21.4, then 1.21.1) | Availability/accuracy/licensing are controlled by the mirror's operator. Verify before relying on it commercially. |
| `minecraft.wiki` | Community wiki (images under its own licensing, mostly CC BY-NC-SA for text; check each file page) | `/api/wiki/*` image proxy and search | Host allowlisted to `https://minecraft.wiki/images/`. |
| `api.mojang.com`, `sessionserver.mojang.com`, `textures.minecraft.net` | **Official Mojang services** | Player skin lookup by username | Only `textures.minecraft.net` skin URLs are fetched. |
| User's own `.jar` / resource pack | Supplied by the user | `importResourcePackArchive` | Most legally clean route for vanilla textures. Limits enforced by `src/engine/zipLimits.ts`. |

## Rules for contributors
1. Never commit Mojang assets to this repository.
2. UI and docs must label each asset with its true source (mirror / wiki / user jar / procedural fallback).
3. Pin versions and, when a manifest exists, record a SHA-256 per asset.
4. Review the current Minecraft EULA and brand/asset guidelines before any redistribution or commercial use. This file is not legal advice.

## Known doc inaccuracies to fix in README.md
- Line ~111 and the architecture diagram call the mirror an "official Mojang CDN".
- README says `1.21.4 / 1.21.1`, but the server tries `1.21.11` first.
