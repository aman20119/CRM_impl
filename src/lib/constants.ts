export const ROLES = ["OWNER", "MANAGER", "SALES", "ACCOUNTING"] as const;
export type Role = (typeof ROLES)[number];

export const LEAD_STATUSES = ["NEW", "CONTACTED", "TEST_DRIVE", "NEGOTIATION", "WON", "LOST"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_SOURCES = ["WEBSITE", "MOBILE_DE", "AUTOSCOUT24", "WALK_IN", "PHONE", "REFERRAL", "SOCIAL"] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const CUSTOMER_TYPES = ["PRIVATE", "BUSINESS"] as const;

export const VEHICLE_CONDITIONS = ["NEW", "USED"] as const;
export const VEHICLE_STATUSES = ["IN_STOCK", "RESERVED", "SOLD", "IN_TRANSIT"] as const;
export const FUELS = ["PETROL", "DIESEL", "HYBRID", "PHEV", "ELECTRIC"] as const;
export const TRANSMISSIONS = ["AUTOMATIC", "MANUAL"] as const;
export const TAXATIONS = ["REGULAR", "MARGIN"] as const;
export type Taxation = (typeof TAXATIONS)[number];
export const TITLE_LOCATIONS = ["SAFE", "BANK", "CUSTOMER", "SUPPLIER"] as const;

export const TEST_DRIVE_STATUSES = ["SCHEDULED", "COMPLETED", "CANCELLED", "NO_SHOW"] as const;

export const DEAL_STAGES = ["QUOTE", "NEGOTIATION", "CONTRACT", "WON", "DELIVERED", "LOST"] as const;
export type DealStage = (typeof DEAL_STAGES)[number];
export const FINANCING = ["CASH", "FINANCE", "LEASING"] as const;

export const ACTIVITY_TYPES = ["CALL", "EMAIL", "MEETING", "NOTE", "WHATSAPP", "SYSTEM"] as const;

export const CALENDAR_EVENT_TYPES = ["APPOINTMENT", "CALL", "HANDOVER", "REMINDER", "OTHER"] as const;
export const CALENDAR_PROVIDERS = ["GOOGLE", "MICROSOFT"] as const;
export type CalendarProviderId = (typeof CALENDAR_PROVIDERS)[number];
export const CALENDAR_ITEM_KINDS = ["EVENT", "EXTERNAL", "TEST_DRIVE", "DELIVERY", "FOLLOW_UP", "TASK", "INSPECTION"] as const;
export type CalendarItemKind = (typeof CALENDAR_ITEM_KINDS)[number];

export const EU_MAKES = [
  "Audi", "BMW", "Mercedes-Benz", "Porsche", "Volkswagen", "Opel", "Skoda", "Seat", "Cupra",
  "Volvo", "Peugeot", "Renault", "Citroën", "Fiat", "Alfa Romeo", "MINI", "Land Rover", "Jaguar",
] as const;

export const VAT_RATE = 0.19;
