// V22 local constitutive parameters. Artistic game calibration; native proof pending.
// Forces N; stiffness N/m; viscosity N*s/m; depth m; time s.
// Ratios below are deliberately artistic, dimensionless tuning controls.
const base = {
  materialClass: "elastic-solid",
  compliance: 0.02,
  damping: 1.5,
  density: 800,
  effectiveStiffness: 60,
  elasticRecovery: 1,
  viscosity: 0,
  creepRate: 0,
  creepTimeConstant: 1,
  creepStiffness: Infinity,
  yieldStress: Infinity,
  plasticFlowRate: 0,
  plasticStrainLimit: 0.35,
  buoyancyMode: "none",
  effectiveBuoyancy: 0,
  surfaceAdhesion: 0,
  surfaceTension: 0.5,
  friction: 0.65,
  contactRadius: 0.65,
  impactResponse: 0.24,
  reboundStrength: 0.35,
  maximumCompression: 0.3,
  maximumImmersion: 0.3,
  shapeRecoverySpeed: 4,
  volumePreservation: 0.99,
  fractureThreshold: Infinity,
  fractureAccumulation: 0,
  strandFormationThreshold: 0.2,
  strandBreakThreshold: 3,
  restShape: "existing-volume",
  collisionMode: "same-rendered-surface",
};
const profile = (id, values) =>
  Object.freeze({ ...base, materialId: id, ...values });
export const DYNAMIC_MATERIAL_PROFILES_V2 = Object.freeze({
  jelly: profile("jelly", {
    materialClass: "elastic-solid",
    effectiveStiffness: 25,
    contactRadius: 0.9,
    maximumCompression: 0.45,
    maximumImmersion: 0.45,
    reboundStrength: 0.68,
    shapeRecoverySpeed: 5,
  }),
  foam: profile("foam", {
    contactRadius: 0.9,
    compliance: 0.008,
    damping: 24,
    materialClass: "retarded-compressible-solid",
    effectiveStiffness: 90,
    creepRate: 1 / 4.5,
    creepTimeConstant: 4.5,
    creepStiffness: 110,
    viscosity: 495,
    maximumCompression: 0.45,
    maximumImmersion: 0.45,
    reboundStrength: 0.01,
    shapeRecoverySpeed: 0.16,
    volumePreservation: 0.55,
  }),
  cloud: profile("cloud", {
    contactRadius: 0.9,
    compliance: 0.006,
    damping: 24,
    materialClass: "retarded-compressible-solid",
    effectiveStiffness: 55,
    creepRate: 1 / 3.5,
    creepTimeConstant: 3.5,
    creepStiffness: 75,
    viscosity: 262.5,
    maximumCompression: 0.55,
    maximumImmersion: 0.55,
    reboundStrength: 0.01,
    shapeRecoverySpeed: 0.7,
    volumePreservation: 0.55,
  }),
  butter: profile("butter", {
    contactRadius: 1.22,
    compliance: 0.0031,
    damping: 14,
    materialClass: "elastoplastic-solid",
    effectiveStiffness: 130,
    yieldStress: 350,
    plasticFlowRate: 0.055,
    creepRate: 0.24,
    creepTimeConstant: 5,
    creepStiffness: 110,
    viscosity: 540,
    maximumCompression: 0.72,
    maximumImmersion: 0.72,
    shapeRecoverySpeed: 0.4,
    fractureThreshold: 0.22,
    fractureAccumulation: 0.8,
    volumePreservation: 0.75,
  }),
  crunchy: profile("crunchy", {
    contactRadius: 1.15,
    compliance: 0.0004,
    damping: 10,
    materialClass: "granular-filled-solid",
    // The former 42 N paw load made only a 0.16 m dent after ten seconds on
    // the 4 m QA body. Keep a firm granular skin but let sustained load move
    // its physical filler clusters far enough to read on screen.
    effectiveStiffness: 120,
    creepRate: 0.2,
    creepTimeConstant: 8,
    creepStiffness: 150,
    viscosity: 2400,
    maximumCompression: 0.28,
    maximumImmersion: 0.28,
    // The granular fill settles back over seconds after pressure is removed.
    shapeRecoverySpeed: 0.55,
    volumePreservation: 0.94,
  }),
  giant: profile("giant", {
    // Four native paws share the cat's weight. Jelly fallback gave the 14 m
    // hero only a shallow ~0.65 m centre dent, almost invisible in play.
    effectiveStiffness: 9,
    contactRadius: 1.8,
    maximumCompression: 0.52,
    maximumImmersion: 0.52,
    reboundStrength: 0.42,
    shapeRecoverySpeed: 2.5,
  }),
  "slime-soft": profile("slime-soft", {
    contactRadius: 0.8,
    compliance: 0.004,
    damping: 15,
    materialClass: "viscoplastic-solid",
    effectiveStiffness: 85,
    creepRate: 1 / 3.2,
    creepTimeConstant: 3.2,
    creepStiffness: 90,
    viscosity: 288,
    yieldStress: 220,
    plasticFlowRate: 0.02,
    surfaceAdhesion: 0.85,
    strandBreakThreshold: 5.3,
    maximumCompression: 0.45,
    maximumImmersion: 0.45,
    shapeRecoverySpeed: 0.32,
    reboundStrength: 0.02,
  }),
  "slime-gooey": profile("slime-gooey", {
    contactRadius: 0.9,
    compliance: 0.004,
    damping: 15,
    materialClass: "viscoplastic-solid",
    effectiveStiffness: 55,
    creepRate: 1 / 2.8,
    creepTimeConstant: 2.8,
    creepStiffness: 50,
    viscosity: 140,
    yieldStress: 110,
    plasticFlowRate: 0.05,
    surfaceAdhesion: 0.95,
    strandBreakThreshold: 7.5,
    maximumCompression: 0.6,
    maximumImmersion: 0.65,
    shapeRecoverySpeed: 0.24,
    reboundStrength: 0.01,
  }),
  "slime-ultra": profile("slime-ultra", {
    contactRadius: 1,
    compliance: 0.004,
    damping: 15,
    materialClass: "viscous-immersion",
    density: 1020,
    effectiveStiffness: 30,
    creepRate: 0.5,
    creepTimeConstant: 2,
    creepStiffness: 35,
    viscosity: 110,
    yieldStress: 0,
    plasticFlowRate: 0.08,
    buoyancyMode: "displaced-contact-volume",
    effectiveBuoyancy: 1,
    surfaceAdhesion: 0.8,
    strandBreakThreshold: 9.5,
    maximumCompression: 0.65,
    maximumImmersion: 0.75,
    shapeRecoverySpeed: 0.2,
    reboundStrength: 0,
  }),
});
export const dynamicSquishProfile = (id) =>
  DYNAMIC_MATERIAL_PROFILES_V2[id === "slime" ? "slime-soft" : id] ||
  DYNAMIC_MATERIAL_PROFILES_V2.jelly;

// Pa = N/m²; creepStiffness/effectiveStiffness = N/m; viscosity = N*s/m.
// Recovery/flow/rate = 1/s; tau = s; density = kg/m³. Compression/immersion,
// restitution, tension, adhesion, fracture and strain limits are normalized.
// The liquid profile uses a submerged cross-section in m² supplied by contact
// geometry proxy (not its deliberately expanded coarse-cage footprint).
// Native submerged-volume calibration and liquid wrapping remain unverified.
export const DYNAMIC_MATERIAL_UNITS = Object.freeze({
  density: "kg/m3",
  effectiveStiffness: "N/m",
  compliance: "m/N",
  viscosity: "N*s/m",
  damping: "1/s",
  creepRate: "1/s",
  creepTimeConstant: "s",
  yieldStress: "Pa",
  plasticFlowRate: "1/s",
  plasticStrainLimit: "normalized",
  contactRadius: "m",
  shapeRecoverySpeed: "1/s",
  ratios: "all other numeric properties are normalized artistic tuning",
});
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function materialLoadDepth(
  profile,
  force,
  thickness,
  area = 0.035,
  submergedArea = 0.0025,
  out = {},
) {
  const limit = Math.max(
    0,
    thickness * Math.min(profile.maximumCompression, profile.maximumImmersion),
  );
  const F = Math.max(0, force),
    stiffness = profile.effectiveStiffness;
  const elastic =
    limit * (1 - Math.exp(-F / Math.max(0.001, stiffness * limit)));
  const drive =
    profile.materialClass === "retarded-compressible-solid" ||
    profile.materialClass === "granular-filled-solid"
      ? F
      : Math.max(0, F - profile.yieldStress * area);
  const resistance =
    profile.creepStiffness +
    (profile.buoyancyMode === "displaced-contact-volume"
      ? profile.effectiveBuoyancy * profile.density * 9.81 * submergedArea
      : 0);
  const creep = profile.creepRate
    ? clamp(drive / resistance, 0, Math.max(0, limit - elastic))
    : 0;
  out.elastic = elastic;
  out.creep = creep;
  out.limit = limit;
  out.resistance = resistance;
  return out;
}
export function createDynamicContactState() {
  return {
    contactStartTime: 0,
    contactDuration: 0,
    accumulatedCreep: 0,
    accumulatedPlasticStrain: 0,
    equilibriumDepth: 0,
    sinkVelocity: 0,
    impactImpulse: 0,
    pendingImpactImpulse: 0,
    impactEvents: 0,
    impactOffset: 0,
    impactVelocity: 0,
  };
}
