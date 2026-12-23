// Announced US prices only. These values do not grant access or activate billing.
export const proPricing = { monthlyUsd: 12, annualUsd: 120, basis: "author" } as const;
export const annualEquivalentUsd = proPricing.annualUsd / 12;
export const annualSavingsUsd = proPricing.monthlyUsd * 12 - proPricing.annualUsd;
export const annualDiscountMonths = annualSavingsUsd / proPricing.monthlyUsd;

export const proPlanFeatures = [
  { name: "Unlimited collaborators", status: "preview" },
  { name: "Full KDP hardcover export with a cover template", status: "planned" },
  { name: "Clean PDF export", status: "preview" },
  { name: "Project translation editing", status: "preview" },
  { name: "Articles", status: "preview" },
  { name: "150,000 characters per article", status: "planned" },
  { name: "Personal image uploads and full image catalog", status: "planned" },
  { name: "Portable copies of your own work", status: "planned" },
  { name: "Version history", status: "planned" },
  { name: "Priority support", status: "planned" },
] as const;
