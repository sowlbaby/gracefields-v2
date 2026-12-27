/**
 * English wording for Akwaaba. Every Akwaaba screen reads its words from here, so Twi can be added
 * as another table with the same keys once its wording is approved.
 */
export const en = {
  'nav.home': 'Home',
  'nav.visitors': 'Visitors',
  'nav.register': 'Register',
  'nav.desk': 'Usher desk',
  'nav.me': 'Me',

  'sample': 'Sample data',
  'service.at': '{name} · {time}',
  'service.change': 'Change',
  'service.choose': 'Choose service',
  'service.pickTitle': 'Which service is this?',
  'service.pickDetail': 'Two are open now. We will remember your choice for today.',
  'service.closedTitle': 'No service is open',
  'service.next': 'Next: {name}, {day} at {time}',

  'home.page': 'Akwaaba',
  'home.heroTitle': 'Welcome a visitor',
  'home.heroDetail': 'Register them in under a minute.',
  'home.register': 'Register',
  'home.tileReturning': 'Returning visitor',
  'home.tileQr': 'Show QR',
  'home.tileDesk': 'Usher desk',
  'home.tileToday': "Today's visitors",
  'home.tileHeadcount': 'Headcount',
  'home.tileDuty': 'My duty',
  'home.attention': 'Needs attention',
  'home.waiting': '{n} waiting to send',
  'home.waitingOne': '1 waiting to send',
  'home.noOwner': '{n} visitors have no owner',
  'home.noOwnerOne': '1 visitor has no owner',
  'home.pastor': '{n} asked for a pastor',
  'home.smsFailed': '{n} welcome messages failed',
  'home.smsFailedOne': '1 welcome message failed',
  'home.duty': 'My duty',
  'home.dutyLine': '{post}, {from} to {to}',
  'home.justArrived': 'Just arrived',
  'home.empty': 'No visitors yet. You are ready to welcome the first one.',

  'reg.title': 'Register visitor',
  'reg.progress': 'Page {page} of 3',
  'reg.next': 'Next',
  'reg.save': 'Save',
  'reg.back': 'Back',
  'reg.restored': 'We kept what you typed.',
  'reg.startOver': 'Start again',

  'reg.p1.title': 'What is your number?',
  'reg.p1.label': 'Phone number',
  'reg.p1.hint': '024 000 0000 or +233 24 000 0000',
  'reg.p1.noPhone': 'No phone',
  'reg.p1.hasPhone': 'Add a phone number after all',
  'reg.p1.noPhoneNote': 'No phone. We will record them without a number.',
  'reg.p1.new': 'A new number. Carry on.',
  'reg.p1.matching': 'Looking for this number…',
  'reg.p1.offlineCheck': 'Offline. We will check this number when we are back online.',
  'reg.match.title': 'Who is here today?',
  'reg.match.someoneNew': 'Someone new',
  'reg.match.visits': 'Visit {n}',
  'reg.match.hereToday': 'Already welcomed today',
  'reg.match.member': 'Member. Check them in at the usher desk.',
  'reg.match.toDesk': 'Usher desk',

  'reg.p2.title': 'Your name',
  'reg.p2.first': 'First name',
  'reg.p2.last': 'Last name',
  'reg.p2.more': 'More',
  'reg.p2.titleField': 'Title (optional)',
  'reg.p2.titleHint': 'For example Mr, Mrs, Dr, Nana',
  'reg.p2.whatsappSame': 'WhatsApp is the same number',
  'reg.p2.whatsapp': 'WhatsApp number',
  'reg.p2.area': 'Area',
  'reg.p2.areaHint': 'Area only. Never a house address.',
  'reg.p2.areaSearch': 'Search areas',
  'reg.p2.areaOther': 'Other',
  'reg.p2.areaOtherField': 'Area name',
  'reg.p2.age': 'Age group',
  'reg.p2.youthNote': 'For 13 to 17, the phone number should be a parent’s.',
  'reg.p2.family': 'Adding to the {name} family. Phone, area and how they heard are kept.',

  'reg.p3.title': 'Last thing',
  'reg.p3.heard': 'How did you hear about us?',
  'reg.p3.invited': 'Who invited you?',
  'reg.p3.invitedHint': 'Search members, or type a name.',
  'reg.p3.invitedTyped': 'Use "{name}"',
  'reg.p3.contact': 'May we contact you?',
  'reg.p3.yes': 'Yes',
  'reg.p3.no': 'No',
  'reg.p3.how': 'How may we contact you?',
  'reg.p3.prayer': 'Would you like prayer?',
  'reg.p3.prayerNote': 'We will let the prayer team know. Nothing private is typed here.',
  'reg.p3.introduce': 'Shall we introduce you in service?',
  'reg.p3.childNote': 'Children are linked to their parent. We never message a child.',

  'err.phone': 'Enter all 10 digits, like 024 000 0000.',
  'err.first': 'Add their first name.',
  'err.whatsapp': 'Check the WhatsApp number.',
  'err.contact': 'Ask them, then choose Yes or No.',
  'err.channels': 'Choose how we may contact them.',
  'err.child': 'Register a parent first, then tap Add family member.',
  'err.youthPhone': 'Someone 13 to 17 needs a parent’s phone number.',

  'done.welcome': 'Welcome, {name}.',
  'done.welcomeBack': 'Welcome back, {name}.',
  'done.owner': '{owner} from Outreach will contact you.',
  'done.message': 'A welcome message is on its way.',
  'done.quiet': 'A welcome message goes in the morning.',
  'done.noContact': 'Recorded. We will not contact you.',
  'done.offline': 'Saved on this phone. Waiting to send.',
  'done.child': 'Linked to {parent}.',
  'done.visit': 'Visit {n} recorded.',
  'done.regular': 'Visit {n}. Now a regular visitor.',
  'done.already': '{name} was already welcomed today.',
  'done.another': 'Register another',
  'done.family': 'Add family member',
  'done.done': 'Done',

  'me.title': 'Me',
  'me.roles': 'My work',
  'me.switch': 'Switch role',
  'me.full': 'Full system',

  'soon': 'This screen is being rebuilt. The current version is shown for now.',
} as const;

export type AkKey = keyof typeof en;

/** Languages Akwaaba can show. Twi joins here once approved. */
const LANGS: Record<string, Partial<Record<AkKey, string>>> = { en };

/** An Akwaaba word, with {name} style gaps filled in. Falls back to English. */
export function t(key: AkKey, vars: Record<string, string | number> = {}, lang = 'en'): string {
  const raw = LANGS[lang]?.[key] ?? en[key];
  return raw.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}
