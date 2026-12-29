export type InstrumentCategory = "melody" | "percussion";

export type InstrumentAvailability = "available" | "coming-soon";

export interface InstrumentDefinition {
  id: string;
  name: string;
  category: InstrumentCategory;
  description: string;
  origin?: string;
  availability: InstrumentAvailability;
  targetPhase: string;
  sampleStatusNote: string;
}
