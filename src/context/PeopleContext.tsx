import { createContext, ReactNode, useContext, useState } from 'react';
import { INITIAL_PEOPLE, PersonRecord } from '../data/peopleData';

interface PeopleContextValue {
  people: PersonRecord[];
  addPerson: (person: PersonRecord) => void;
  updatePerson: (id: string, patch: Partial<PersonRecord>) => void;
  getPersonById: (id: string) => PersonRecord | undefined;
}

const PeopleContext = createContext<PeopleContextValue | null>(null);

export function PeopleProvider({ children }: { children: ReactNode }) {
  const [people, setPeople] = useState<PersonRecord[]>(INITIAL_PEOPLE);

  const addPerson = (person: PersonRecord) => {
    setPeople((prev) => [person, ...prev]);
  };

  const updatePerson = (id: string, patch: Partial<PersonRecord>) => {
    setPeople((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    );
  };

  const getPersonById = (id: string) => people.find((p) => p.id === id);

  return (
    <PeopleContext.Provider
      value={{ people, addPerson, updatePerson, getPersonById }}
    >
      {children}
    </PeopleContext.Provider>
  );
}

export function usePeople(): PeopleContextValue {
  const ctx = useContext(PeopleContext);
  if (!ctx) {
    throw new Error('usePeople must be used within PeopleProvider');
  }
  return ctx;
}
