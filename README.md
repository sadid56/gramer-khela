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

## Optional Custom Assets (Drop-In)
Drop real `.glb` 3D models or `.mp3` audio files into `public/` to override the built-in procedural assets automatically:
- **Weapons:** `public/models/weapons/{rifle,shotgun,sniper}.glb`
- **Character & Props:** `public/models/character.glb`, `public/models/props/{tree,hut}.glb`
- **SFX:** `public/sfx/{rifle,shotgun,sniper,mag_out,mag_in,bolt_rack,footstep_grass,footstep_stone,jump,land,hit,explode,dash,scan,catch,freeze,rescue}.mp3`
- **Map Ambients:** `public/sfx/{ambient_village,ambient_cyber,ambient_bazaar,ambient_frost}.mp3`

## Running Locally (PC + Same Wi-Fi Mobile)

### 1. Start the WebSocket Server
```bash
cd server
pnpm install
pnpm dev
```

### 2. Start the Client (in a second terminal)
```bash
pnpm install
pnpm dev
```
Open `http://localhost:5173` on PC, or share the printed `Network: http://<your-wifi-ip>:5173` URL with friends on the same Wi-Fi (PC or Mobile).
