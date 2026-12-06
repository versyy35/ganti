export const LEGALITY_CONFIG = {
  weeklyNormalHours: 45,
  dailyNormalHours: 8,
  dailyMaxInclOT: 12,
  shiftAvgWeeks: 3,
  otWageThresholdRM: 4000,
  otMultiplierNormalDay: 1.5, // VERIFY against JTK before demo
  workingDaysPerMonthForORP: 26, // VERIFY
  monthlyOTCapHours: 104, // VERIFY
  minGapBetweenShiftsHours: 8, // house rule
  lockExpiryHours: 2,
} as const

export type LegalityConfig = typeof LEGALITY_CONFIG