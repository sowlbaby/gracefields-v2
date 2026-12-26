/**
 * Households for the sample people. Members see names, relationship and basic contact only:
 * never another adult's attendance, giving, prayer or messages. Parents see their children's details.
 * SERVER: from People households, with guardianship checked on every request.
 */
export interface Relative {
  name: string;
  relation: string;
  /** Signs in to the app themselves (adults and teens with consent). */
  userId?: string;
  phone?: string;
  age?: number;
  child?: { className: string; lastCheckIn: string; pickup: string[]; allergies?: string };
}

const HOUSEHOLDS: { name: string; people: (Relative & { userId?: string })[] }[] = [
  { name: 'Agyemang household', people: [{ name: 'Kofi Agyemang', relation: 'Father', userId: 'u-agyemang' }, { name: 'Esi Agyemang', relation: 'Daughter', age: 14, child: { className: 'Teens (13 to 17)', lastCheckIn: 'Sun 20 Dec, 8:42 AM', pickup: ['Kofi Agyemang'] } }] },
  { name: 'Mensah household', people: [{ name: 'Yaw Mensah', relation: 'Husband', userId: 'u-m-yaw', phone: '0200000103' }, { name: 'Efua Mensah', relation: 'Wife', userId: 'u-m-efua', phone: '0200000103' }] },
  {
    name: 'Boateng household',
    people: [
      { name: 'Ama Boateng', relation: 'Mother', userId: 'u-m-ama', phone: '0200000104' },
      { name: 'Kojo Boateng', relation: 'Son', age: 9, child: { className: 'Juniors (9 to 12)', lastCheckIn: 'Sun 20 Dec, 8:35 AM', pickup: ['Ama Boateng', 'Akosua Boateng (aunt)'], allergies: 'Peanuts' } },
      { name: 'Esi Boateng', relation: 'Daughter', age: 6, child: { className: 'Beginners (5 to 8)', lastCheckIn: 'Sun 20 Dec, 8:35 AM', pickup: ['Ama Boateng', 'Akosua Boateng (aunt)'] } },
    ],
  },
  { name: 'Adjei household', people: [{ name: 'Yaw Adjei', relation: 'Father', userId: 'u-m-yawadjei', phone: '0200000106' }, { name: 'Nana Adjei', relation: 'Daughter', userId: 'u-m-nana', age: 16 }] },
];

export const RELATIONS = ['Husband', 'Wife', 'Son', 'Daughter', 'Father', 'Mother', 'Brother', 'Sister', 'Guardian', 'Other relative'];

export function householdOf(userId: string): { name: string; me: Relative; others: Relative[]; otherAdults: Relative[]; isParent: boolean } | null {
  const h = HOUSEHOLDS.find((x) => x.people.some((p) => p.userId === userId));
  if (!h) return null;
  const me = h.people.find((p) => p.userId === userId)!;
  const others = h.people.filter((p) => p !== me);
  const isAdult = (p: Relative) => !p.child && (p.age === undefined || p.age >= 18);
  return { name: h.name, me, others, otherAdults: others.filter(isAdult), isParent: isAdult(me) && others.some((p) => !!p.child) };
}

/** What one person may see about another in their household. */
export function visibleAbout(viewer: Relative, other: Relative, viewerIsParent: boolean): ('contact' | 'child')[] {
  if (other.child && viewerIsParent) return ['contact', 'child'];
  return other.child ? [] : ['contact'];
}
