import { useSyncExternalStore } from 'react';

/** A class a teacher runs on the phone: lessons in order, students and how many lessons each has done. SERVER: the class records. */
export interface ClassStudent { id: string; name: string; phone: string; done: number; missed: number[] }
export interface TeachClass {
  id: string;
  name: string;
  where: string;
  when: string;
  lessons: string[];
  /** Index of the next lesson to teach. */
  next: number;
  /** Lessons needed to finish. */
  pass: number;
  students: ClassStudent[];
}

let classes: TeachClass[] = [
  {
    id: 'nmc-ahodwo-jan27',
    name: 'New Members Class',
    where: 'Room 2, Ahodwo',
    when: 'Thursdays, 6:30 PM',
    lessons: ['Salvation and new life', 'Prayer and the Word', 'Water baptism', 'Holy Spirit and power', 'Spiritual gifts', 'Church family and giving', 'Serving and purpose'],
    next: 4,
    pass: 5,
    students: [
      { id: 's1', name: 'Abena Owusu', phone: '0200000101', done: 4, missed: [] },
      { id: 's2', name: 'Samuel Adjei', phone: '024 619 7721', done: 4, missed: [] },
      { id: 's3', name: 'Grace Addo', phone: '054 882 1190', done: 2, missed: [1, 2] },
      { id: 's4', name: 'Kojo Mensah', phone: '020 555 0142', done: 3, missed: [2] },
      { id: 's5', name: 'Esi Badu', phone: '024 777 3301', done: 4, missed: [] },
      { id: 's6', name: 'Yaa Asantewaa', phone: '055 210 8871', done: 1, missed: [0, 2, 3] },
    ],
  },
];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function useClasses() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => classes);
}

/** Marks the lesson: present students gain a lesson, absent ones get it as a make up. Then the next lesson is up. */
export function markLesson(classId: string, presentIds: string[]) {
  classes = classes.map((c) =>
    c.id !== classId ? c : {
      ...c,
      next: Math.min(c.next + 1, c.lessons.length),
      students: c.students.map((s) => (presentIds.includes(s.id) ? { ...s, done: s.done + 1 } : { ...s, missed: [...s.missed, c.next] })),
    },
  );
  emit();
}
