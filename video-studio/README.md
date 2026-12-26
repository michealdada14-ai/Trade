# Video Studio — automated vertical story videos

Makes 9:16 story videos with blocky 3D characters: AI narration, word-by-word captions, a money counter,
price pop-ups, music and sound effects. **One story file in → finished MP4 out.**

```
./setup.sh                                   # first time in a fresh machine (~350 MB voice model)
./make_video.sh stories/ep01_the_1_dollar_locker.json
# -> output/ep01_the_1_dollar_locker.mp4  (1206x2622 iPhone full-screen by default, 30 fps, H.264 + AAC, -14 LUFS)
```

`--draft` renders at low resolution for a quick check.

## Two styles

- **Blocky 3D** (default): the format described below.
- **Inked cartoon** (`"style": "cartoon"`): 2D, faster to render, supports custom drawings per story. Format in
  [`.claude/skills/daily-videos/SKILL.md`](../.claude/skills/daily-videos/SKILL.md), code in `renderer/cartoon/`.

A scheduled task runs that skill every day and sends the finished videos. Daily scripts are kept in `stories/daily/`.
Run `pipeline/contact.sh stories/daily/x.json` after the voice step to see every shot before rendering.

## How it works

| Step | Tool | File |
|---|---|---|
| Voice (per line, per character) | Kokoro TTS (offline AI voice) | `pipeline/voice.py` |
| Word timings for captions | derived from the voice audio | `pipeline/voice.py` |
| Music + SFX (cash, whoosh, pop, boom…) | synthesized in code, no copyright issues | `pipeline/audio.py` |
| 3D scenes, cameras, overlays | three.js in headless Chromium | `renderer/*.js` |
| Frames → video, audio mix with ducking | ffmpeg | `render.js`, `make_video.sh` |

## Story file format (`stories/*.json`)

```jsonc
{
  "title": "...",
  "format": "iphone17pro",     // 1206x2622 full-screen (default) | "tiktok" 1080x1920
  "voice": "am_fenrir*0.6+am_puck*0.4",  // narrator (default blend). Any Kokoro voice or blend works
  "pitch": 1.03,               // narrator pitch shift (default 1.03 = natural; 1.55 = chipmunk TikTok style)
  "speed": 1.15,               // base pace; "pace": "auto" (default) slows punchy lines and speeds up long ones
  "voicePost": true,           // brighten/compress the narration (default on)
  "hook": "Title shown at the top for the first seconds",
  "music": "tense",            // tense | upbeat | mystery
  "school": { "letter": "W", "color": "#14523f", "name": "WESTBROOK ACADEMY" },
  "cast": {
    "leo": { "hair": "spiky", "hairColor": "#3b2414", "eyeColor": "#d9a62e", "skin": "#f1cfae" },
    "gus": { "outfit": "vest", "color": "#6f7078", "voice": "am_onyx" }   // voice = used when this character is the speaker
  },
  "beats": [ { "line": "One narrated sentence.", "set": "hallway", ... } ]
}
```

**Character options:** `hair` spiky · slick · bob · long · ponytail · bun · afro · curly · buzz · bald,
`outfit` uniform · suit · vest · hoodie · tshirt · coverall · dress, `skirt`, `glasses`, `goggles`, `hat` (tophat/cap),
`skin`, `hairColor`, `eyeColor`, `color`, `pants`, `height`.

**Beat options** (one beat = one narrated line = 1–2 camera shots):

| Key | Values |
|---|---|
| `set` | hallway · auditorium · pawnshop · courtyard · street · office · bedroom · gala (`"night": true` for night) |
| `actors` | `"id:face:pose"` strings or objects `{id, face, pose, pos:[x,z] or "counter"/"desk", rot, facing, move:[x,z]}` |
| faces | neutral smile happy laugh shock sad cry angry smirk worried determined excited sleepy shy |
| poses | idle hold present point cheer wave crossed shrug facepalm think shocked sad angry laugh phone walk run celebrate counting kneel |
| `cam` | `wide` · `close:id` · `face:id` · `med:id` · `low:id` · `high:id` · `two` · `group` · `ots:a>b` · `prop:N` · `screen` — or a list for cuts |
| `crowd` | number, or `{n, mood}` with mood neutral · laugh · shock · happy · angry · sad |
| `props` | `{type, at}`: at = `table`, `hand:id`, `[x,y,z]`, or floor (`x`,`z`). Types: glasses bag cash bill wallet phone rock geode crate goldbar goldpile coin car trophy envelope watch laptop painting sneaker ring chest card giftbox key locker safe pedestal sign box |
| `money` | sets the on-screen counter (animates + cash/fail sound). `moneySfx` overrides the sound |
| `popups` | `[{text, target: "prop0"/actorId, color: gold/red/green/white, at: 0-1, size}]` |
| `fx` | flash · shake · confetti · coins · rain · dark · redflash |
| `sfx` | `["boom@0.5", "heartbeat", "sparkle@0.2"]` (whoosh, cash, pop, boom, fail, sparkle, ding, gasp, heartbeat) |
| `speaker` | character id: line is voiced by that character's voice and their mouth moves |
| `label` | pill text at top, e.g. "3 DAYS LATER" |
| `bubble` | on-screen text message `{text, from}` |
| `screen` | auditorium big screen: stock board `{title, lines:[{name, from, to}], headline, ticker}` or CCTV `{footage: true, reveal}` |
| `push` | stronger slow camera push-in for dramatic lines |
| `pause` | seconds of silence after the line (auto by default) |
| `speed` | per-line voice speed override |

Numbers in `line` should be spelled out ("fifteen thousand") so the voice reads them naturally; use `popups`
and `money` for the "$15,000" visuals.
