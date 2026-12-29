import type { InstrumentDefinition } from "@/types/instrument";

/**
 * Master catalog for all 10 Mouth2Music instruments.
 *
 * Strict asset policy:
 * - No instrument is marked "available" unless genuine licensed samples exist in public/instruments/
 *   or the user loads verified local sample files in the browser session.
 * - Optional DSP Reference Playback (pure oscillator/noise preview) is clearly labeled separately
 *   and never disguised as an authentic instrument sample.
 */
export const INSTRUMENTS: InstrumentDefinition[] = [
  {
    id: "piano",
    name: "Piano",
    category: "melody",
    description:
      "Acoustic grand piano suited for hummed melodies, whistled tunes, and clear note-by-note playback.",
    availability: "unavailable",
    unavailableReason:
      "No local piano sample files are bundled yet. Load Salamander Grand Piano (CC-BY 3.0) or FluidR3_GM (MIT) assets into public/instruments/piano/ or import local WAV files.",
    source: "FluidR3_GM / Salamander Grand Piano",
    license: "MIT (FluidR3_GM) / CC-BY 3.0 (Salamander)",
    attribution:
      "FluidR3_GM by Frank Wen (MIT); Salamander Grand Piano by Alexander Holm (CC-BY 3.0).",
    midiRange: { min: 21, max: 108 },
    soundfontId: "acoustic_grand_piano",
    assetDir: "public/instruments/piano/",
    samples: [],
    accentTag: "Keys",
  },
  {
    id: "guitar",
    name: "Acoustic Guitar",
    category: "melody",
    description:
      "Warm steel-string or nylon acoustic guitar for plucked conversion of vocal phrases.",
    availability: "unavailable",
    unavailableReason:
      "No local guitar sample files are bundled yet. Add MIT/CC0 samples to public/instruments/guitar/ or import local WAV samples in Studio.",
    source: "FluidR3_GM (acoustic_guitar_steel / nylon)",
    license: "MIT",
    attribution: "FluidR3_GM by Frank Wen (MIT License).",
    midiRange: { min: 40, max: 88 },
    soundfontId: "acoustic_guitar_steel",
    assetDir: "public/instruments/guitar/",
    samples: [],
    accentTag: "Plucked",
  },
  {
    id: "bansuri",
    name: "Bansuri",
    category: "melody",
    description:
      "Traditional North Indian bamboo transverse flute known for breathy sustain and expressive melodies.",
    origin: "India",
    availability: "unavailable",
    unavailableReason:
      "Authentic licensed Bansuri multi-note recordings are not yet bundled. Recommended source: verified CC0/CC-BY recordings via Freesound or custom studio pack.",
    source: "Not yet bundled (recommended: CC0/CC-BY Bansuri recordings)",
    license: "TBD — requires verified CC0 / CC-BY / commercial license",
    attribution: "Attribution required if using CC-BY recordings.",
    midiRange: { min: 55, max: 91 },
    assetDir: "public/instruments/bansuri/",
    samples: [],
    accentTag: "Bamboo Flute",
  },
  {
    id: "nadaswaram",
    name: "Nadhaswaram",
    category: "melody",
    description:
      "Classical South Indian double-reed wind instrument with rich harmonics and commanding presence.",
    origin: "South India",
    availability: "unavailable",
    unavailableReason:
      "Authentic licensed Nadhaswaram multi-note recordings are not yet bundled. Generic synths are intentionally not presented as authentic Nadhaswaram audio.",
    source: "Not yet bundled (requires licensed authentic Nadhaswaram samples)",
    license: "TBD — requires verified CC0 / CC-BY / licensed recordings",
    attribution: "Artist attribution required per chosen sample license.",
    midiRange: { min: 52, max: 84 },
    assetDir: "public/instruments/nadaswaram/",
    samples: [],
    accentTag: "Double Reed",
  },
  {
    id: "violin",
    name: "Violin",
    category: "melody",
    description:
      "Bowed solo string instrument ideal for sustained humming and lyrical vocal melodies.",
    availability: "unavailable",
    unavailableReason:
      "No local violin sample files are bundled yet. Recommended sources: Versilian Community Sample Library (CC0) or FluidR3_GM (MIT).",
    source: "VCSL / VSCO 2 CE / FluidR3_GM",
    license: "CC0 (VCSL/VSCO 2 CE) / MIT (FluidR3_GM)",
    attribution: "VCSL by Versilian Studios (CC0); FluidR3_GM by Frank Wen (MIT).",
    midiRange: { min: 55, max: 103 },
    soundfontId: "violin",
    assetDir: "public/instruments/violin/",
    samples: [],
    accentTag: "Strings",
  },
  {
    id: "saxophone",
    name: "Saxophone",
    category: "melody",
    description:
      "Expressive single-reed brass woodwind suited for soulful humming and melodic riffs.",
    availability: "unavailable",
    unavailableReason:
      "No local saxophone sample files are bundled yet. Add MIT/CC0 alto or tenor sax samples to public/instruments/saxophone/.",
    source: "FluidR3_GM (alto_sax)",
    license: "MIT",
    attribution: "FluidR3_GM by Frank Wen (MIT License).",
    midiRange: { min: 49, max: 88 },
    soundfontId: "alto_sax",
    assetDir: "public/instruments/saxophone/",
    samples: [],
    accentTag: "Reed",
  },
  {
    id: "thavil",
    name: "Thavil",
    category: "percussion",
    description:
      "Traditional South Indian barrel drum paired with Nadhaswaram; maps bass and treble mouth hits.",
    origin: "South India",
    availability: "unavailable",
    unavailableReason:
      "Authentic licensed Thavil stroke recordings (valanthalai & idanthalai) are not yet bundled. Import your own WAV strokes in Studio or place licensed files in public/instruments/thavil/.",
    source: "Not yet bundled (requires licensed Thavil stroke samples)",
    license: "TBD — requires verified CC0 / CC-BY / licensed recordings",
    attribution: "Artist attribution required per chosen sample license.",
    assetDir: "public/instruments/thavil/",
    samples: [],
    percussionMapping: {
      kick: "Idanthalai (Bass)",
      snare: "Valanthalai (Stick)",
      hihat: "Muted Tap",
      bass: "Open Bass",
      other: "Rim / Accent",
    },
    accentTag: "Barrel Drum",
  },
  {
    id: "tabla",
    name: "Tabla",
    category: "percussion",
    description:
      "Iconic North Indian hand percussion pair (Dayan & Bayan) mapped to vocal beatbox bols.",
    origin: "India",
    availability: "unavailable",
    unavailableReason:
      "No local Tabla bol recordings are bundled yet. Recommended source: Freesound CC0/CC-BY single-stroke tabla bol datasets.",
    source: "Recommended: Freesound CC0/CC-BY tabla bols",
    license: "TBD — CC0 / CC-BY per selected pack",
    attribution: "Recordist attribution required if using CC-BY.",
    assetDir: "public/instruments/tabla/",
    samples: [],
    percussionMapping: {
      kick: "Ghe (Bayan)",
      snare: "Na / Ta (Dayan)",
      hihat: "Ti / Te",
      bass: "Dha (Combined)",
      other: "Tin / Tun",
    },
    accentTag: "Hand Drum",
  },
  {
    id: "mridangam",
    name: "Mridangam",
    category: "percussion",
    description:
      "Primary double-headed Carnatic percussion instrument for crisp rhythmic mouth patterns.",
    origin: "South India",
    availability: "unavailable",
    unavailableReason:
      "No local Mridangam stroke samples are bundled yet. Recommended source: CompMusic Mridangam Stroke Dataset (verify license terms before redistribution).",
    source: "Recommended: CompMusic Mridangam Stroke Dataset / CC0 recordings",
    license: "TBD — verify research/CC license before redistribution",
    attribution: "Dataset attribution required where specified.",
    assetDir: "public/instruments/mridangam/",
    samples: [],
    percussionMapping: {
      kick: "Thom (Left Bass)",
      snare: "Nam / Tha (Right)",
      hihat: "Ki / Ta",
      bass: "Dheem",
      other: "Chapu",
    },
    accentTag: "Carnatic Drum",
  },
  {
    id: "drums",
    name: "Drum Kit",
    category: "percussion",
    description:
      "Standard acoustic drum kit mapping kick, snare, hi-hat, low tom/bass, and percussion transients.",
    availability: "unavailable",
    unavailableReason:
      "No local drum kit sample files are bundled yet. Add CC0/MIT acoustic kit WAVs to public/instruments/drums/ or import local one-shot samples in Studio.",
    source: "FluidR3_GM Standard Kit / VCSL Percussion",
    license: "MIT (FluidR3_GM) / CC0 (VCSL)",
    attribution: "FluidR3_GM by Frank Wen (MIT); VCSL (CC0).",
    assetDir: "public/instruments/drums/",
    samples: [],
    percussionMapping: {
      kick: "Kick Drum",
      snare: "Snare Drum",
      hihat: "Closed Hi-Hat",
      bass: "Floor Tom",
      other: "Rim / Crash",
    },
    accentTag: "Acoustic Kit",
  },
];

export function getInstrumentById(id: string): InstrumentDefinition | undefined {
  return INSTRUMENTS.find((instrument) => instrument.id === id);
}
