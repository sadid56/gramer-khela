# GRAMER KHELA

Real-time 3D multiplayer browser party & shooter arena for solo (with AI bots) or 2–6 friends on PC & Mobile.

## Game Modes
- **Hide & Seek (Lukochuri)** — Cloak, Decoy, Pulse Scan & Blackout Overdrive
- **Overload** — 15s hot-potato bomb tag
- **Borof-Pani** — Freeze Tag with teammate rescues
- **Kana-Machi** — Blindfolded sonar hunt with clap taunts
- **Cyber Blaster** — FFA shooter with MK-14 Rifle, M870 Shotgun, AWP-9 Sniper (3.5x Scope), Reload & Physics Grenades

## Maps
- **Gramer Math** (`sector_09`) — Sunlit Bangladeshi village field
- **Blackout Core** (`blackout_core`) — Dark cyber amber reactor
- **Golden Bazaar** (`courtyard`) — Sandstone courtyard with canopies & fountain
- **Frost Citadel** (`labyrinth`) — Glacier ice pillars & crystal atrium

## Graphics and audio

Open the match menu with Esc or the mobile menu button. GFX cycles through Low, Medium, High, Ultra and Auto. Auto measures active matches in three-second windows. A slow window lowers quality or render scale. Three fast windows allow a quality increase. Touch devices start at Low and Auto stops at Medium. High and Ultra remain available manually. Bloom starts off on touch devices. Lobby previews target 30 FPS and hidden tabs skip rendering.

The lobby uses native mode and map pickers on narrow screens. Shared control sizes, spacing and colors live in `src/styles/tokens.css`, with the responsive lobby layout in `src/styles/lobby.css`.

The client loads 1K surface maps on demand. Outdoor arenas share an HDR sky. The included character uses a separate animation mixer per player. Footsteps use 16 recordings across five surfaces, with positional playback for nearby players and low-pass filtering through walls. See [asset credits](public/ASSETS.md).

Run the presentation tests from the repository root after installing both client and server dependencies.

```bash
server/node_modules/.bin/tsx --tsconfig tsconfig.app.json --test tests/presentation.test.ts
```

## Optional Custom Assets (Drop-In)
Drop real `.glb` 3D models or `.mp3` audio files into `public/` to override the included assets and procedural fallbacks:
- **Weapons:** `public/models/weapons/{rifle,shotgun,sniper}.glb`
- **Character & Props:** `public/models/character.glb`, `public/models/props/{tree,hut}.glb`
- **SFX:** `public/sfx/{rifle,shotgun,sniper,mag_out,mag_in,bolt_rack,footstep_grass,footstep_stone,jump,land,hit,explode,dash,scan,catch,freeze,rescue}.mp3`
- **Map Ambients:** `public/sfx/{ambient_village,ambient_cyber,ambient_bazaar,ambient_frost}.mp3`

## Running Locally (PC + Same Wi-Fi Mobile)

Install dependencies once:
```bash
pnpm install && pnpm --dir server install
```

Start **both** client and server together from the root:
```bash
pnpm dev
```
*(Or run them separately with `pnpm dev:web` and `pnpm dev:server`.)*

Open `http://localhost:5173` on PC, or share the printed `Network: http://<your-wifi-ip>:5173` URL with friends on the same Wi-Fi (PC or Mobile).
