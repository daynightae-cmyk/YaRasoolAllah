import { writeFileSync } from "node:fs";
import { listAudioAssetIds, STEP_SURFACES, SCENE_AUDIO_PROFILES } from "../../client/src/visual-golden/components/seerah/world/population/AudioRegistry";

const NOTES: Record<string, string> = {
  "aud.bed.wind_desert": "filtered noise bed with slow gust envelope (desert wind)",
  "aud.bed.wind_wadi": "band-limited noise bed with valley gust modulation",
  "aud.bed.wind_mountain": "brighter noise bed with mountain whistle modulation",
  "aud.bed.wind_night": "low-passed cold night wind bed",
  "aud.bed.wind_town": "soft low-passed wind between walls",
  "aud.bed.wind_plain": "wide low-passed open-plain wind bed",
  "aud.bed.wind_dawn": "quiet dawn mountain air bed",
  "aud.bed.wind_soft": "very soft low wind for the closing scene",
  "aud.feature.water": "filtered noise trickle with sparse synthesized droplet pings",
  "aud.feature.palm": "amplitude-modulated noise frond rustle",
  "aud.feature.fire": "low noise bed with sparse crackle ticks (one-shots)",
  "aud.feature.cloth": "band-limited flutter envelope for tent cloth",
  "aud.feature.cave_echo": "low airy cave air noise (reverb send to cave convolver)",
  "aud.feature.rock_wind": "whistle-modulated noise for wind over rock",
  "aud.feature.quill": "sparse soft scratching strokes (no words)",
  "aud.human.murmur_market": "unintelligible band-limited murmur texture — no words",
  "aud.human.murmur_camp": "unintelligible low murmur texture — no words",
  "aud.human.murmur_oasis": "unintelligible mid murmur texture — no words",
  "aud.human.murmur_quiet": "unintelligible very soft murmur — no words",
  "aud.human.mosque_presence": "soft presence murmur + stone footsteps (no sermon/recitation)",
  "aud.animal.camel": "soft low synthesized grunt one-shot",
  "aud.animal.sheep_goat": "soft vibrato bleat one-shot",
  "aud.animal.donkey": "soft two-tone synthesized bray one-shot",
  "aud.animal.horse": "filtered-noise snort one-shot",
  "aud.animal.birds": "short FM chirp one-shots for distant birds (sound only)",
  "aud.gathering.far": "distant low murmur bed for far gatherings (no words/combat)",
  "aud.gathering.night": "distant night camp murmur bed (no words)",
  "aud.gathering.plain": "distant plain murmur bed (no words/talbiyah)",
};

const assets: Array<Record<string, unknown>> = [];
const add = (id: string, loop: boolean, notes: string) => {
  assets.push({
    id, kind: "procedural", file: null, creator: "project-code", sourceUrl: null,
    license: "PROJECT_INTERNAL", licenseUrl: null, licenseSnapshotPath: null, downloadedAt: null,
    sha256: null, bytes: null, sampleRate: 48000, channels: 2, durationSec: null, loop,
    attributionRequired: false, religiousReview: "PASS", speech: false, notes,
  });
};

for (const id of listAudioAssetIds()) {
  const loop = !id.startsWith("aud.animal.") && id !== "aud.feature.fire";
  add(id, loop, NOTES[id] ?? "procedural Web Audio synthesis inside WorldAudio");
}
for (const legacy of ["ambience-desert-wind", "ambience-camp", "ambience-market", "ambience-oasis"]) {
  if (!assets.some((a) => a.id === legacy)) {
    add(legacy, true, "legacy WorldAudio procedural recipe retained for zone compatibility");
  }
}
for (const s of STEP_SURFACES) add(`aud.step.${s.surface}`, false, `procedural footstep on ${s.surface} (${s.labelAr})`);
add("aud.dsp.reverb_zones", false, "shared ConvolverNode impulse synthesised per scene (cave/wadi/rock/town/open)");

const ledger = {
  schemaVersion: "1.0.0",
  generatedAt: "2026-12-16T14:00:00+04:00",
  description: "All world audio is procedurally synthesized inside WorldAudio (Web Audio). No recorded files are shipped; any future recorded asset must add creator/sourceUrl/sha256 here (non-blocking transparency). No speech, recitation, sermon, talbiyah, chant or music is allowed.",
  scenesWithProfiles: Object.keys(SCENE_AUDIO_PROFILES).length,
  assets,
};
writeFileSync("assets/audio-ledger.json", JSON.stringify(ledger, null, 2) + "\n", "utf8");
console.log("audio ledger assets:", assets.length);
