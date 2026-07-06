> 🌐 Language: **English** | [日本語](./EDIT_PATTERNS.ja.md)

# Edit Pattern Compendium (Japan · US · UK · Europe)

A catalog of editing conventions that exist as *combinations* — telop ×
effect × SE × timing. Three layers:

1. **Implemented recipes** — `presets/patterns.json` (39). Mapped to cuerex
   primitives; `/cuerex-subtitles` `/cuerex-effects` `/cuerex-se` apply them
   to beats automatically. Samples:
   `python3 scripts/render_catalog.py --only pattern` → `catalog/index.html`
2. **Knowledge catalog** — this document. ~130 patterns including ones that
   live in structure/cutting/sound design rather than in renderable parts.
3. **Application principles** — at the end. The 0.1s-sync rule, frequency
   caps, the silent build-up, etc.

## Editing grammars around the world

| Function | Japan | US | UK | Continental Europe |
|---|---|---|---|---|
| Emphasizing a line | decorated telop + SE | music, SE, zooms | sarcastic narrator | pulling the music out |
| The "quip" (tsukkomi) | quip telops | flashback cutaway, snap zoom | voiceover (Come Dine with Me style) | delegated to mascots/characters |
| Marking the laugh | telop + wipe + laugh SE | live audience + sidekick | live audience + silence | live audience reactions |
| Visualizing excitement | giant text | braam/riser + silence | same | physical staging (confetti, lights, pyro) |
| On-screen text | constant, editor's discretion | lower thirds + "Coming up" only | ritualized gimmicks (QI klaxon) | scoreboard/timer only |

- Japan adds emotion **in post**; the West stages emotion physically and edits
  to capture it. YouTube-era editing (MrBeast, Vine-Boom grammar) converges on
  the Japanese high-density text+SE style worldwide.
- Cuerex mainly targets the Japanese grammar; for `cool-vlog` content, lean
  Western — minimal text, let sound and pauses speak.

## Implemented recipes (presets/patterns.json)

Each recipe holds `telop` (template × animation), `effects` (`atSec` relative
to the beat), and an `se` hint. To apply: add the beat time to each `atSec`
and expand into `telopData.json` / `effectData.ts` / `seData.ts`.

### Variety (23)

| ID | Moment | Recipe core | SE |
|---|---|---|---|
| `reaction-don` | shock / punchline | varietyDouble×zoomPunch + punchIn/shake/focusLines | boom (same frame) |
| `tsukkomi-light` | light quip | varietyYellow×popIn | pop |
| `piko-hammer-callout` | solution / comparison callout card | hammerCallout×none | piko hammer (same frame) |
| `tsukkomi-strong` | angry quip | red×zoomPunch + shake | bang |
| `suberi` | joke falls flat | cinemaSubtitle×shake + monochrome | chime (BGM hard-stop) |
| `kaisou` | flashback | coolMincho×fadeOnly + flashWhite→sepia+vignette | swoosh + music box |
| `replay` | replay the moment | varietyWhite×popIn + flashWhite→zoomIn | rewind |
| `kokoro-no-koe` | inner voice | handwriting×fadeOnly | soft pop |
| `gion-gaan` | shock onomatopoeia | purpleGradient×dropIn + monochrome+vignette | gaan |
| `gion-kiraan` | idea sparkle | neonCyan×popIn + sparkle | sparkle |
| `zawazawa` | uneasy air | cruelNavy×shake + vignette | murmur |
| `aori-yokoku` | cliffhanger tease | orangeGradient×zoomPunch + blur+zoomIn | rumble |
| `daiseikou` | prank reveal | popShadow×dropIn + flashWhite+sparkle | fanfare |
| `setsu-board` | thesis board (Suiyoubi-style) | coolMincho×fadeOnly + flashBlack+vignette | taiko hit |
| `maru-batsu` | ○/× judgement | red×zoomPunch + flashWhite | stamp + ding/buzzer |
| `zekkei-don` | grand reveal | luxuryGold×zoomPunch + flashWhite+zoomOut | silence → epic BGM |
| `aori-vtr` | pre-battle docu | coolMincho×tracking + monochrome+vignette | heavy VO + rock |
| `out-sengen` | "OUT!" verdict | breakingRed×zoomPunch + flashWhite+shake | boom → 0.5s → name call |
| `jonetsu-parody` | mock documentary | handwriting×fadeOnly + vignette+zoomIn | violin BGM |
| `happyou-tame` | pre-announcement hold | bizBlackBand×fadeOnly + vignette | heartbeat → full silence → blast |
| `jokyo-data` | ambient data readout | cinemaSubtitle×none | none |
| `sizzle-gourmet` | food porn | coolMincho×fadeOnly + zoomIn+dreamGlow | sizzle |
| `golden-buzzer` | unanimous triumph | luxuryGold×popIn + flashWhite+sparkle+dreamGlow | buzzer → celebration |

### News (3) / Business (3)

| ID | Moment | Recipe core | SE |
|---|---|---|---|
| `obi-news` | news band | newsLowerThird×slideFromLeft | swish → pop |
| `sokuhou` | breaking news | breakingRed×wipeRight + flashWhite | news chime |
| `name-super` | name super | bizNavyBand×slideFromLeft | small pop |
| `kyocho-word` | keyword emphasis | markerYellow×zoomPunch | snap |
| `chapter-card` | chapter card | bizNavyBand×tracking + flashBlack | shing + BGM change |
| `point-tsumiage` | stacked bullet points | bizWhiteBand×slideFromLeft per line | repeated pop → final boom |

### Shorts (5) / Cool (3) / Cute (2)

| ID | Moment | Recipe core | SE |
|---|---|---|---|
| `hook-dekamoji` | 0–2s hook | popShadow×zoomPunch + punchIn | boom on BGM head |
| `muon-text` | silent text open | bizBlackBand×fadeOnly | deliberate silence |
| `countdown-rank` | ranking numbers | popShadow×dropIn + flashWhite | boom / drumroll |
| `jikan-keika` | time skip | bizBlackBand×fadeOnly + flashBlack | whoosh |
| `vine-boom` | meme zoom | popShadow×zoomPunch + punchIn+shake | Vine Boom |
| `cinema-title` | vlog title | coolMincho×blurIn + vignette | ambience + BGM rise |
| `flash-tenkan` | scene change | cinemaSubtitle×fadeOnly + flashWhite | riser + J-cut ambience |
| `emo-ending` | emotional outro | handwriting×charByChar + sepia+lightLeak+zoomIn | lo-fi BGM |
| `kirakira-pururun` | cute product intro | cuteMaruPink×popIn + sparkle (0.2s later) | sparkle + boing |
| `cute-toutoi` | "too precious" | cutePop×pulse + dreamGlow+sparkle | rapid pops |

## Knowledge catalog

Status: ✅ = recipe exists / 🔧 = reproducible with current parts (cutData,
structure, multiple telops) / ⬜ = needs a new feature.

### Japanese TV variety

| Pattern | Core | Status |
|---|---|---|
| 3-tier quip telops (London Hearts) | escalating designs; tier 3 max 1–2×/10min | ✅ tsukkomi-light/strong + reaction-don |
| Don! zoom + telop | SE, zoom, telop on the exact same frame | ✅ reaction-don |
| Flat-joke treatment | BGM hard-stop → chime → thin mincho → grayscale | ✅ suberi |
| Setup→punch→reaction 3-act | the "rubbing it in" part amplifies the laugh | 🔧 cutData + reaction-don/replay |
| Replay | repeat the cut; 2nd pass zoomed/slowed | ✅ replay (repeat via cutData) |
| Wide-shot laugh + gallery | cut wide after the punchline + laughter | 🔧 cutData + seData |
| Wipe (reaction PiP) | corner window with studio reactions | 🔧 compose mode PiP |
| Flashback (mono/sepia) | flash transition + sepia + mincho narration | ✅ kaisou |
| Inner-voice telop | visually separated from dialogue telops | ✅ kokoro-no-koe |
| Onomatopoeia telops | giant SFX text + matching SE | ✅ gion-gaan/kiraan/zawazawa |
| Quiz format | jingle + think music + 0.5–1s hold → ding/buzzer | ✅ maru-batsu + happyou-tame |
| Countdown | giant digits + clock SE + blast at zero | 🔧 telop chain + flashWhite |
| Cliffhanger before break | "coming up…" + rewind on return; 86% find it annoying | ✅ aori-yokoku (use sparingly) |
| Cold-open digest | rapid highlights + boom SE chain | 🔧 cutData + hook-dekamoji |
| Time-skip caption | "one week later…" + transition SE | ✅ jikan-keika |
| Bridge / eyecatch | corner-name card + attack SE, 1–2s | ✅ chapter-card |
| News band + SE | band slides in, text 0.5 beat later | ✅ obi-news |
| Breaking-news treatment | red band + chime + flash | ✅ sokuhou |
| Side super | persistent show/corner label | 🔧 segmentTitle |
| Name super | name + title for a few seconds on entry | ✅ name-super |
| Flip-board staged reveal | peel stickers one by one; punchline last | ⬜ (approx. with insertImage) |
| Sequential bullet list | one line at a time, same SE; last line stronger | ✅ point-tsumiage |
| Keyword recolor/enlarge | only the keyword pops | ✅ kyocho-word |
| Summarized dialogue telops | quote only the good lines; per-speaker colors | 🔧 /cuerex-subtitles default |
| Font acting | laughter=fat pop; sadness=thin mincho; emo=gradient mincho | 🔧 template switching |
| Three-family SE discipline | impact / deflation / confirmation, roles fixed | 🔧 /cuerex-se principle |
| "Prank success" placard | fanfare + confetti at peak reaction | ✅ daiseikou |
| Monitoring split-screen | grainy hidden-cam view + watchers | ⬜ (compose extension) |
| Thesis board (Suiyoubi no Downtown) | black card + brush/mincho "...setsu" | ✅ setsu-board |
| Mission-start UI | military/game UI + siren + staged bullets | 🔧 breakingRed + point-tsumiage |
| Target profile card | photo + ★ ratings + page-flip SE | ⬜ (insertImage) |
| Layered gallery telops | main (big) + gallery (small, colored), 0.2–0.5s offset | 🔧 two telops offset |
| Flip "hold then open" | face-down → open together + shing → laugh wait | 🔧 cutData + maru-batsu |
| IPPON score gauge | realtime gauge + full-score flash | ⬜ |
| Tournament bracket | winner's name slides up + whoosh | ⬜ (insertImage) |
| Sizzle set (food porn) | macro slow-mo + sizzle SE + clipped narration | ✅ sizzle-gourmet |
| Price-guess counter | spinning digits stop; boom if expensive | ⬜ |
| Map + travel line | zoom + dotted path + vehicle icon | ⬜ (insertClip approx.) |
| Ambient data readout | time/temperature/steps in a corner | ✅ jokyo-data |
| Vista hold → boom | silence → ultra-wide + epic BGM | ✅ zekkei-don |
| Rule screen | blackboard list, bans in red | ✅ point-tsumiage reuse |
| ○/× stamp | stamp slam + ding/buzzer after a beat of reaction | ✅ maru-batsu |
| Meters / gauges | pseudo-measuring spice/danger | ⬜ |
| Mosaic + bleep | self-censorship as comedy; bleep a hair early | ⬜ (audio) |
| "Not worth showing" CG erase | bottom rank removed from frame | ⬜ |
| Streak counter | persistent achievement number builds character | 🔧 jokyo-data reuse |
| Entrance jingle + blackout | zero effects during the act (M-1 discipline) | 🔧 structural principle |
| Hype VT | monochrome portrait + heavy VO + mincho catchphrase | ✅ aori-vtr |
| Judging hold | 2–4s full silence + heartbeat + face cuts | ✅ happyou-tame |
| Mock documentary | handwritten title + violin + "Name, age." | ✅ jonetsu-parody |
| Narrator quips (Yofukashi style) | deadpan polite venom; quip lines in yellow | 🔧 telop recolor |
| Boom + name call | sound = guilty verdict; the 0.5s gap is the joke | ✅ out-sengen |
| Presentation format (Ametalk) | category board + thick empathy gallery | 🔧 setsu-board + layered telops |
| Prize counter (Tousouchuu) | rising counter visualizes the dilemma | ⬜ |
| Total-silence build-up | pull ALL audio 0.5–2s before the peak | 🔧 BGM/SE design |
| Entrance-music culture | fixed per-person/corner intro music | 🔧 bgm/seData |

### Japanese YouTube / Shorts

| Pattern | Core | Status |
|---|---|---|
| Jet cuts + full-line telops | zero silence jump-cutting | 🔧 /cuerex-cut default |
| Cold open | 15s highlight tease → OP → greeting | 🔧 cutData + aori-yokoku |
| Reaction combo | punch-in + focus lines + boom | ✅ reaction-don |
| Fail treatment | zoom + chime + grayscale + "www" | ✅ suberi |
| Speaker colors + inner voice | fixed color per speaker | 🔧 templates + kokoro-no-koe |
| Persistent logo + corner titles | side super + full-screen title cards | 🔧 segmentTitle + chapter-card |
| Stacked key points | add lines, keep the old ones | ✅ point-tsumiage |
| Whiteboard style (Nakata) | minimal telops; punch-ins onto the board | 🔧 punchIn only |
| Chapter cards | flat bg + number + heading, 1.5–3s | ✅ chapter-card |
| Keyword pop | recolor + enlarge synced to speech | ✅ kyocho-word |
| Diagram inserts | full-screen figure + staged arrows | 🔧 insertImage + point-tsumiage |
| Clip-to-vertical conversion | top headline band + bottom full telops | 🔧 common template + telops |
| Center mega-text hook | 10-char hook in the first 2s | ✅ hook-dekamoji |
| Beat-snapped tempo cuts | cuts/zooms/telops on BGM hits | 🔧 cutData + SE design |
| Karaoke-style word highlight | active word recolors | ⬜ (per-word highlight) |
| Count-up/down format | number cards; #1 gets the biggest treatment | ✅ countdown-rank |
| Loop structure | the ending feeds the opening | 🔧 cutData |
| Silent text open | meaningful text, deliberately mute | ✅ muon-text |
| Before/After | split or swipe compare; glow on After | ⬜ (split compare) |
| Lens-cover transition | hand over lens on a BGM section change | 🔧 shooting + flash-tenkan |
| Cinematic title | thin type + tracking + blur-in | ✅ cinema-title |
| Flash / dip transitions | 2–3 frames + J-cut ambience | ✅ flash-tenkan / jikan-keika |
| Beat-synced montage | punch-ins on hits, rapid cuts on the drop | 🔧 cutData + punchIn |
| Light leak + slow-mo | 2–3 times per video max | ✅ emo-ending |
| Sparkle + bouncy telop | pastel outline + sparkle 0.2s later | ✅ kirakira-pururun |
| Sticker barrages | hearts/stars at 0.1s intervals | ⬜ (sticker assets) |

### United States

| Pattern | Core | Status |
|---|---|---|
| Confessional cutaway | first-person interview before/after the event | 🔧 cutData |
| Dramatic zoom + bass hit | no text; sound + picture only | ✅ reaction-don (telop omitted) |
| Bowed cymbal tension | scraped cymbal under awkward beats | 🔧 seData |
| Freeze frame + record scratch | "Yep, that's me" hook | ⬜ (freeze) |
| Flashback cutaway (receipts) | contradiction → past clip 0.5s later | 🔧 cutData + kaisou |
| Lower-thirds culture | name/title once on entry | ✅ name-super |
| Elimination dramatic pause | 5s stretched to 30–60s | ✅ happyou-tame + cutData |
| "Coming up" tease | pre-break montage + rewind on return | ✅ aori-yokoku |
| Monologue rhythm | joke → audience shot, let it breathe 2–3s | 🔧 cutData |
| OTS graphics | over-the-shoulder image gags | 🔧 insertImage |
| Right/wrong SFX vocabulary | Losing Horn etc. as shared language | 🔧 seData |
| The big reveal | drumroll → open → fanfare + screams | ✅ zekkei-don + happyou-tame |
| MrBeast retention editing | zero downtime + counters + 3-min re-ignition | 🔧 structure (counters ⬜) |
| Vine Boom + zoom | when a sound plays, the frame must move | ✅ vine-boom |
| Video-essay grammar | chapters + citation cards + Ken Burns | ✅ chapter-card + zoomIn + insertImage |
| Pop-Up Video | info bubbles + pop SE (Western telop ancestor) | 🔧 telop reuse |
| Mockumentary snap zoom | the camera itself does the quip | ⬜ (shooting) |

### United Kingdom

| Pattern | Core | Status |
|---|---|---|
| QI klaxon (forfeit) | klaxon + the wrong answer flashed on screen | 🔧 breakingRed + flashWhite + SE |
| Scoreboard as a joke | scoring itself is the gag | 🔧 content |
| Taskmaster VT grammar | task-reading ritual + VT↔studio + silence | 🔧 structure |
| Sarcastic VT narration | nearly all comedy value from the voice track | 🔧 VO recording |
| Comedian narrator (Love Island) | roast + nicknames + meta VO | 🔧 VO recording |
| "I've got a text!" | notification SE → gather → full text on screen | 🔧 bizBlackBand + SE |
| Pastoral cutaway (Bake Off) | squirrels between tense beats | 🔧 cutData / insertClip |
| Innuendo + reaction cut | no telop, no SE — the cut does the joke | 🔧 cutData |

### Continental Europe

| Pattern | Core | Status |
|---|---|---|
| Douze-points hold | auto-process small results; hand-deliver only the biggest | ✅ happyou-tame principle |
| Golden Buzzer | gold lights + confetti within 0.5s; once per season | ✅ golden-buzzer |
| Blind-audition chair turn | information asymmetry; film the judge's hand | ⬜ (staging) |
| Sob-story VT → stage contrast | quiet/dark VT amplifies the first note | 🔧 kaisou + structure |
| Pimp slot | running order as a device | 🔧 structure |
| Judge-cutaway grammar | event → 0.5–1s face → next | 🔧 cutData |
| Bet + forfeit coupling (Wetten dass) | tie a third party's fate to the challenge | 🔧 format design |
| Progressive scoring (Schlag den Raab) | later games weigh more | 🔧 format design |
| Visible failure cost (Fort Boyard) | lock-ins, clues that burn | 🔧 format design |
| Ritual repetition (Tapiro d'oro) | same prop, same procedure every time | 🔧 principle |
| Rudeness delegated to mascots | puppets ask what hosts can't | 🔧 format design |
| Diary Room | confession audio = Europe's telop annotation | 🔧 cutData |
| Eviction-night ritual | read-out + long silence + exit ceremony | ✅ happyou-tame reuse |
| Green room / postcards | make the transitions themselves content | 🔧 structure |

## Application principles

1. **Same-frame rule** — telop and SE misaligned by 0.1s halves the joke.
   Expand all `atSec` offsets from one beat reference.
2. **Three-family SE discipline** — impact / deflation / confirmation. Don't
   put a sound on every telop; design intensity.
3. **Frequency caps are part of the pattern** — max-power patterns
   (reaction-don, golden-buzzer) 1–2× per 10 minutes; lightLeak 2–3× per
   video; overusing aori-yokoku is actively disliked (86% annoyance).
4. **The total-silence build-up** — pull every sound for 0.5–2s before the
   peak. The single most shared technique across JP/US/EU.
5. **Beat-snapping** — zooms, telops, and cuts land on BGM hits.
6. **Pick one grammar per project** — Japanese (telop-driven) vs Western
   (sound/face/pause-driven); don't mix. `cool-vlog` = minimal text.

## Sources

Per-pattern source URLs live in the underlying research reports (Telop
Encyclopedia, video-knowledge, Filmora, show Wikipedias, TV Tropes, frame.io,
Know Your Meme, the SAGE telop studies, ~120 sources). This document carries
the distilled essentials only.
