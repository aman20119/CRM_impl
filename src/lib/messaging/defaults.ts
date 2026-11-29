import type { MessageChannel, TemplateCategory } from "./core";

export type DefaultTemplate = {
  key: string; name: string; channel: MessageChannel; category: TemplateCategory; locale: "de" | "en";
  subject: string | null; body: string; marketing: boolean;
};

const SIGNATURE_DE = "Mit freundlichen Grüßen\n{{user.name}}\n{{company.name}}\n{{company.address}}\nTel. {{company.phone}} · {{company.email}}";
const SIGNATURE_EN = "Kind regards\n{{user.name}}\n{{company.name}}\n{{company.address}}\nPhone {{company.phone}} · {{company.email}}";

const t = (key: string, name: string, channel: MessageChannel, category: TemplateCategory, locale: "de" | "en", subject: string | null, body: string, marketing = false): DefaultTemplate =>
  ({ key, name, channel, category, locale, subject, body, marketing });

/** Starter texts shipped with the CRM. Restorable from the Templates page; matched by `key`. */
export const DEFAULT_TEMPLATES: DefaultTemplate[] = [
  // ---------------------------------------------------------------- German · Email
  t("email.enquiry.de", "Antwort auf Anfrage", "EMAIL", "ENQUIRY_REPLY", "de", "Ihre Anfrage zum {{vehicle.title}}",
    `{{greeting}},\n\nvielen Dank für Ihr Interesse an unserem {{vehicle.title}}. Das Fahrzeug ist aktuell verfügbar und kann jederzeit bei uns besichtigt werden.\n\nEckdaten:\n• Preis: {{vehicle.price}}\n• Kilometerstand: {{vehicle.mileage}}\n• Erstzulassung: {{vehicle.firstRegistration}}\n\nGerne vereinbaren wir eine unverbindliche Probefahrt – antworten Sie einfach auf diese E-Mail oder rufen Sie uns an.\n\n${SIGNATURE_DE}`),
  t("email.testdrive.de", "Bestätigung Probefahrt", "EMAIL", "TEST_DRIVE", "de", "Bestätigung Ihrer Probefahrt am {{testDrive.date}}",
    `{{greeting}},\n\nhiermit bestätigen wir Ihre Probefahrt mit dem {{vehicle.title}} am {{testDrive.date}} um {{testDrive.time}} Uhr.\n\nBitte bringen Sie Ihren gültigen Führerschein und Personalausweis mit.\nAdresse: {{company.address}}\n\nSollte der Termin nicht passen, geben Sie uns bitte kurz Bescheid.\n\n${SIGNATURE_DE}`),
  t("email.quote.de", "Angebot", "EMAIL", "QUOTE", "de", "Ihr Angebot {{deal.number}} – {{vehicle.title}}",
    `{{greeting}},\n\nvielen Dank für das angenehme Gespräch. Wie besprochen erhalten Sie unser Angebot {{deal.number}} für den {{vehicle.title}}.\n\nGesamtpreis: {{deal.total}}\n\nDas ausführliche Angebot senden wir Ihnen gerne als PDF zu. Bei Fragen zu Finanzierung, Leasing oder Inzahlungnahme stehe ich Ihnen jederzeit zur Verfügung.\n\n${SIGNATURE_DE}`),
  t("email.followup.de", "Nachfassen nach Probefahrt", "EMAIL", "FOLLOW_UP", "de", "Wie hat Ihnen der {{vehicle.title}} gefallen?",
    `{{greeting}},\n\nich hoffe, die Probefahrt mit dem {{vehicle.title}} hat Ihnen Freude bereitet. Haben Sie noch Fragen zum Fahrzeug, zur Ausstattung oder zu Finanzierungsmöglichkeiten?\n\nGerne erstelle ich Ihnen ein individuelles Angebot.\n\n${SIGNATURE_DE}`),
  t("email.handover.de", "Fahrzeugübergabe", "EMAIL", "HANDOVER", "de", "Übergabe Ihres {{vehicle.title}} am {{deal.deliveryDate}}",
    `{{greeting}},\n\nwir freuen uns, Ihnen Ihren {{vehicle.title}} am {{deal.deliveryDate}} übergeben zu dürfen (Vorgang {{deal.number}}).\n\nBitte bringen Sie mit:\n• Personalausweis oder Reisepass\n• eVB-Nummer Ihrer Versicherung (für die Zulassung)\n• ggf. SEPA-Lastschriftmandat für die Kfz-Steuer\n\n${SIGNATURE_DE}`),
  t("email.marketing.de", "Neue Fahrzeuge im Bestand", "EMAIL", "MARKETING", "de", "Neu eingetroffen bei {{company.name}}",
    `{{greeting}},\n\nin den letzten Tagen sind neue, ausgewählte Fahrzeuge bei uns eingetroffen – vielleicht ist Ihr nächstes Traumauto dabei.\n\nWir beraten Sie gerne persönlich und freuen uns auf Ihren Besuch.\n\n${SIGNATURE_DE}\n\nSie möchten keine weiteren Angebote erhalten? Antworten Sie einfach mit „Abmelden“.`, true),
  // ---------------------------------------------------------------- German · WhatsApp
  t("wa.enquiry.de", "Antwort auf Anfrage (kurz)", "WHATSAPP", "ENQUIRY_REPLY", "de", null,
    "Hallo {{customer.firstName}}, vielen Dank für Ihre Anfrage zum {{vehicle.title}} ({{vehicle.price}}). Das Fahrzeug ist verfügbar – wann passt Ihnen eine Probefahrt? Viele Grüße, {{user.name}} ({{company.name}})"),
  t("wa.testdrive.de", "Probefahrt-Erinnerung", "WHATSAPP", "TEST_DRIVE", "de", null,
    "Hallo {{customer.firstName}}, kurze Erinnerung an Ihre Probefahrt mit dem {{vehicle.title}} am {{testDrive.date}} um {{testDrive.time}} Uhr. Bitte Führerschein mitbringen. Bis bald! {{user.name}}, {{company.name}}"),
  t("wa.followup.de", "Nachfassen (kurz)", "WHATSAPP", "FOLLOW_UP", "de", null,
    "Hallo {{customer.firstName}}, wie hat Ihnen der {{vehicle.title}} gefallen? Gerne schicke ich Ihnen ein Angebot oder eine Finanzierungsrechnung. Viele Grüße, {{user.name}}"),
  t("wa.handover.de", "Übergabe-Erinnerung", "WHATSAPP", "HANDOVER", "de", null,
    "Hallo {{customer.firstName}}, Ihr {{vehicle.title}} ist bereit! Übergabe am {{deal.deliveryDate}}. Bitte Ausweis und eVB-Nummer mitbringen. Wir freuen uns auf Sie – {{company.name}}"),
  // ---------------------------------------------------------------- English · Email
  t("email.enquiry.en", "Enquiry reply", "EMAIL", "ENQUIRY_REPLY", "en", "Your enquiry about the {{vehicle.title}}",
    `{{greeting}},\n\nthank you for your interest in our {{vehicle.title}}. The vehicle is currently available and you are welcome to view it at any time.\n\nKey facts:\n• Price: {{vehicle.price}}\n• Mileage: {{vehicle.mileage}}\n• First registration: {{vehicle.firstRegistration}}\n\nWe would be happy to arrange a test drive – simply reply to this email or give us a call.\n\n${SIGNATURE_EN}`),
  t("email.testdrive.en", "Test drive confirmation", "EMAIL", "TEST_DRIVE", "en", "Your test drive on {{testDrive.date}}",
    `{{greeting}},\n\nwe are pleased to confirm your test drive in the {{vehicle.title}} on {{testDrive.date}} at {{testDrive.time}}.\n\nPlease bring a valid driving licence and photo ID.\nAddress: {{company.address}}\n\nIf the appointment does not suit you, please let us know.\n\n${SIGNATURE_EN}`),
  t("email.quote.en", "Quote", "EMAIL", "QUOTE", "en", "Your quote {{deal.number}} – {{vehicle.title}}",
    `{{greeting}},\n\nthank you for the pleasant conversation. As discussed, here is our quote {{deal.number}} for the {{vehicle.title}}.\n\nTotal price: {{deal.total}}\n\nI am happy to send you the detailed quote as a PDF and to answer any questions about financing, leasing or a trade-in.\n\n${SIGNATURE_EN}`),
  t("email.followup.en", "Follow-up after test drive", "EMAIL", "FOLLOW_UP", "en", "How did you like the {{vehicle.title}}?",
    `{{greeting}},\n\nI hope you enjoyed your test drive in the {{vehicle.title}}. Do you have any questions about the car, its equipment or financing options?\n\nI would be glad to prepare a personalised quote for you.\n\n${SIGNATURE_EN}`),
  t("email.handover.en", "Vehicle handover", "EMAIL", "HANDOVER", "en", "Handover of your {{vehicle.title}} on {{deal.deliveryDate}}",
    `{{greeting}},\n\nwe look forward to handing over your {{vehicle.title}} on {{deal.deliveryDate}} (reference {{deal.number}}).\n\nPlease bring:\n• ID card or passport\n• eVB number from your insurer (for registration)\n• SEPA direct debit mandate for vehicle tax, if applicable\n\n${SIGNATURE_EN}`),
  t("email.marketing.en", "New arrivals", "EMAIL", "MARKETING", "en", "New arrivals at {{company.name}}",
    `{{greeting}},\n\nwe have just welcomed a selection of new vehicles – perhaps your next dream car is among them.\n\nWe look forward to advising you in person.\n\n${SIGNATURE_EN}\n\nPrefer not to receive offers? Simply reply with "Unsubscribe".`, true),
  // ---------------------------------------------------------------- English · WhatsApp
  t("wa.enquiry.en", "Enquiry reply (short)", "WHATSAPP", "ENQUIRY_REPLY", "en", null,
    "Hi {{customer.firstName}}, thanks for your enquiry about the {{vehicle.title}} ({{vehicle.price}}). It's available – when would suit you for a test drive? Best, {{user.name}} ({{company.name}})"),
  t("wa.testdrive.en", "Test drive reminder", "WHATSAPP", "TEST_DRIVE", "en", null,
    "Hi {{customer.firstName}}, a quick reminder of your test drive in the {{vehicle.title}} on {{testDrive.date}} at {{testDrive.time}}. Please bring your driving licence. See you soon! {{user.name}}, {{company.name}}"),
  t("wa.followup.en", "Follow-up (short)", "WHATSAPP", "FOLLOW_UP", "en", null,
    "Hi {{customer.firstName}}, how did you like the {{vehicle.title}}? Happy to send you a quote or a financing calculation. Best, {{user.name}}"),
  t("wa.handover.en", "Handover reminder", "WHATSAPP", "HANDOVER", "en", null,
    "Hi {{customer.firstName}}, your {{vehicle.title}} is ready! Handover on {{deal.deliveryDate}}. Please bring your ID and eVB number. We look forward to seeing you – {{company.name}}"),
];
