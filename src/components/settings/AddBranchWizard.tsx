import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  GitBranch,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import {
  BranchType,
  LEADER_CANDIDATES,
  RichBranchRecord,
} from '../../data/branchSettingsData';
import { GfSegmented, Modal, inputBaseClasses } from '../ui';
import { SettingField } from './SettingsPrimitives';

const STEPS = [
  { id: 1, label: 'Details' },
  { id: 2, label: 'Location' },
  { id: 3, label: 'Leadership' },
  { id: 4, label: 'Services' },
  { id: 5, label: 'Finance' },
  { id: 6, label: 'Review' },
];

function maskAccountNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  const tail = digits.slice(-4) || '0000';
  return `•••• ${tail}`;
}

export function AddBranchWizard({
  open,
  onClose,
  existingBranches,
  onCreate,
  onOpenBranch,
}: {
  open: boolean;
  onClose: () => void;
  existingBranches: RichBranchRecord[];
  onCreate: (branch: RichBranchRecord) => void;
  onOpenBranch?: (id: string) => void;
}) {
  const [step, setStep] = useState(1);
  const [createdBranch, setCreatedBranch] = useState<RichBranchRecord | null>(null);

  // Step 1: Details
  const [name, setName] = useState('');
  const [code, setCode] = useState(
    `GFC${String(existingBranches.length).padStart(2, '0')}`
  );
  const [type, setType] = useState<BranchType>('Branch');
  const [parentBranch, setParentBranch] = useState('Ahodwo (Main)');
  const [dateOpened, setDateOpened] = useState('2027-01-10');

  // Step 2: Location
  const [address, setAddress] = useState('');
  const [digitalAddress, setDigitalAddress] = useState('AK-');
  const [mapPin, setMapPin] = useState('6.6666, -1.6163');
  const [region, setRegion] = useState('Ashanti');
  const [city, setCity] = useState('Kumasi');

  // Step 3: Leadership
  const [pastor, setPastor] = useState(LEADER_CANDIDATES[1].name);
  const [admin, setAdmin] = useState(LEADER_CANDIDATES[9].name);
  const [treasurer, setTreasurer] = useState(LEADER_CANDIDATES[10].name);
  const [secretary, setSecretary] = useState(LEADER_CANDIDATES[11].name);

  // Step 4: Services
  const [services, setServices] = useState([
    { id: 'ws-1', day: 'Sunday', name: 'Multiplied Grace', time: '08:30' },
  ]);
  const [capacity, setCapacity] = useState('250');

  // Step 5: Finance
  const [bankProvider, setBankProvider] = useState('GCB Bank');
  const [bankAccountNumber, setBankAccountNumber] = useState('1029 4482 7104');
  const [momoNumber, setMomoNumber] = useState('024 000 4821');
  const [currency, setCurrency] = useState('GHS');
  const [timezone, setTimezone] = useState('Africa/Accra');
  const [weeklyDeadline, setWeeklyDeadline] = useState('Tuesday, 12:00');

  const canAdvance = step === 1 ? name.trim().length > 0 && code.trim().length > 0 : true;

  const resetAndClose = () => {
    setStep(1);
    setName('');
    setCreatedBranch(null);
    onClose();
  };

  const handleFinish = () => {
    const pastorObj =
      LEADER_CANDIDATES.find((l) => l.name === pastor) || LEADER_CANDIDATES[1];
    const adminObj =
      LEADER_CANDIDATES.find((l) => l.name === admin) || LEADER_CANDIDATES[9];
    const newId = `branch-${Date.now()}`;
    const newBranch: RichBranchRecord = {
      id: newId,
      code: code.trim().toUpperCase(),
      name: name.trim(),
      type,
      status: type === 'Church plant' ? 'Church plant' : 'Active',
      parentBranch,
      dateOpened,
      address: address.trim() || `${city} Main Street`,
      digitalAddress: digitalAddress.trim() || 'AK-000-0000',
      region,
      city,
      mapPin,
      pastor,
      pastorInitials: pastorObj.initials,
      admin,
      treasurer,
      secretary,
      leadershipHistory: [
        {
          id: `lh-${Date.now()}-1`,
          position: 'Branch Pastor',
          holder: pastor,
          initials: pastorObj.initials,
          startDate: dateOpened,
          endDate: null,
          status: 'Current',
        },
        {
          id: `lh-${Date.now()}-2`,
          position: 'Branch Admin',
          holder: admin,
          initials: adminObj.initials,
          startDate: dateOpened,
          endDate: null,
          status: 'Current',
        },
      ],
      membersCount: 0,
      activeRate: 100,
      avgSundayAttendance: 0,
      visitorsCount: 0,
      capacity: Number(capacity) || 200,
      zone: 'Metro Central',
      services,
      currency,
      timezone,
      weeklyDeadline,
      accounts: [
        {
          id: `acc-b-${Date.now()}`,
          kind: 'Bank',
          provider: bankProvider,
          accountName: `GFC ${name.trim()}`,
          maskedNumber: maskAccountNumber(bankAccountNumber),
          openingBalance: 0,
        },
        {
          id: `acc-m-${Date.now()}`,
          kind: 'MoMo',
          provider: 'MTN MoMo',
          accountName: `GFC ${name.trim()} MoMo`,
          maskedNumber: maskAccountNumber(momoNumber),
          openingBalance: 0,
        },
      ],
      monthlyIncomeGhs: 0,
      monthlyExpenseGhs: 0,
      departments: [],
      homecellAreas: [city],
    };
    onCreate(newBranch);
    setCreatedBranch(newBranch);
  };

  const addServiceSlot = () => {
    setServices((prev) => [
      ...prev,
      {
        id: `ws-${Date.now()}`,
        day: 'Wednesday',
        name: 'Midweek Service',
        time: '18:00',
      },
    ]);
  };

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      size="lg"
      eyebrow={createdBranch ? 'Complete' : 'Branch Setup Wizard'}
      icon={createdBranch ? <CheckCircle2 className="h-5 w-5" /> : <GitBranch className="h-5 w-5" />}
      title={createdBranch ? 'Branch created' : 'Add branch'}
      description={
        createdBranch
          ? `${createdBranch.name} (${createdBranch.code}) is ready.`
          : `Step ${step} of ${STEPS.length} · ${STEPS[step - 1].label}`
      }
      footer={
        createdBranch ? (
          <div className="flex w-full items-center justify-end gap-3">
            <button
              type="button"
              onClick={resetAndClose}
              className="min-h-[42px] rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48] hover:bg-[#F2F4F8]"
            >
              Done
            </button>
            {onOpenBranch && (
              <button
                type="button"
                onClick={() => {
                  const id = createdBranch.id;
                  resetAndClose();
                  onOpenBranch(id);
                }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)]"
              >
                Open branch
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        ) : (
          <div className="flex w-full items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => (step === 1 ? resetAndClose() : setStep((s) => s - 1))}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#E3E8F2] bg-white px-5 text-[13px] font-semibold text-[#363F48] hover:bg-[#F2F4F8]"
            >
              <ArrowLeft className="h-4 w-4" />
              {step === 1 ? 'Cancel' : 'Back'}
            </button>

            {step < 6 ? (
              <button
                type="button"
                disabled={!canAdvance}
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)] transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)]"
              >
                <Check className="h-4 w-4" strokeWidth={2.5} />
                Create branch
              </button>
            )}
          </div>
        )
      }
    >
      {createdBranch ? (
        <div className="flex flex-col items-center py-6 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-[20px] bg-[#A6CE39] text-[#1B2A4E] shadow-[0_10px_24px_rgba(166,206,57,0.34)]">
            <CheckCircle2 className="h-8 w-8" strokeWidth={2.5} />
          </span>
          <h4 className="mt-5 text-[20px] font-bold text-[#1B2A4E]">
            {createdBranch.name} added
          </h4>
          <p className="mt-1 text-[13px] font-semibold text-[#8A919A]">
            {createdBranch.code} · {createdBranch.city}, {createdBranch.region}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2 text-[12px] font-bold">
            <span className="rounded-full bg-[#E8ECF5] px-3 py-1.5 text-[#1B2A4E]">
              {createdBranch.pastor}
            </span>
            <span className="rounded-full bg-[#F1F8E0] px-3 py-1.5 text-[#1B2A4E]">
              {createdBranch.services.length} services
            </span>
            <span className="rounded-full bg-[#F2F4F8] px-3 py-1.5 text-[#2B4373]">
              {createdBranch.currency} · {createdBranch.timezone}
            </span>
          </div>
        </div>
      ) : (
      <div className="space-y-6">
        {/* Top stepper */}
        <ol className="grid grid-cols-6 gap-2">
          {STEPS.map((st) => {
            const done = st.id < step;
            const current = st.id === step;
            return (
              <li key={st.id} className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => st.id <= step && setStep(st.id)}
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                    done
                      ? 'bg-[#3BA776] text-white'
                      : current
                        ? 'bg-[#1B2A4E] text-[#A6CE39] ring-4 ring-[#A6CE39]/25'
                        : 'bg-[#F2F4F8] text-[#8A919A]'
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : st.id}
                </button>
                <span
                  className={`hidden text-[11px] font-semibold sm:block ${
                    current ? 'text-[#1B2A4E]' : 'text-[#8A919A]'
                  }`}
                >
                  {st.label}
                </span>
              </li>
            );
          })}
        </ol>

        {/* Step 1: Details */}
        {step === 1 && (
          <div className="gf-form-section space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SettingField id="wb-name" label="Branch name" required>
                <input
                  id="wb-name"
                  type="text"
                  placeholder="e.g. Branch 9"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputBaseClasses}
                />
              </SettingField>
              <SettingField id="wb-code" label="Branch code" required>
                <input
                  id="wb-code"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className={`${inputBaseClasses} font-mono`}
                />
              </SettingField>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#2B4373]">
                Branch type
              </span>
              <GfSegmented
                options={['Main', 'Branch', 'Church plant', 'International'] as const}
                value={type}
                onChange={setType}
                columns={2}
                size="sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SettingField id="wb-parent" label="Parent branch">
                <select
                  id="wb-parent"
                  value={parentBranch}
                  onChange={(e) => setParentBranch(e.target.value)}
                  className={inputBaseClasses}
                >
                  {existingBranches.map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </SettingField>
              <SettingField id="wb-date" label="Date opened">
                <input
                  id="wb-date"
                  type="date"
                  value={dateOpened}
                  onChange={(e) => setDateOpened(e.target.value)}
                  className={inputBaseClasses}
                />
              </SettingField>
            </div>
          </div>
        )}

        {/* Step 2: Location */}
        {step === 2 && (
          <div className="gf-form-section space-y-4">
            <SettingField id="wb-addr" label="Address">
              <input
                id="wb-addr"
                type="text"
                placeholder="Street or landmark"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className={inputBaseClasses}
              />
            </SettingField>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SettingField id="wb-gps" label="Digital address">
                <input
                  id="wb-gps"
                  type="text"
                  value={digitalAddress}
                  onChange={(e) => setDigitalAddress(e.target.value)}
                  className={`${inputBaseClasses} font-mono`}
                />
              </SettingField>
              <SettingField id="wb-pin" label="Map pin">
                <input
                  id="wb-pin"
                  type="text"
                  value={mapPin}
                  onChange={(e) => setMapPin(e.target.value)}
                  className={`${inputBaseClasses} font-mono`}
                />
              </SettingField>
              <SettingField id="wb-region" label="Region">
                <select
                  id="wb-region"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className={inputBaseClasses}
                >
                  <option value="Ashanti">Ashanti</option>
                  <option value="Greater Accra">Greater Accra</option>
                  <option value="Central">Central</option>
                  <option value="Western">Western</option>
                </select>
              </SettingField>
              <SettingField id="wb-city" label="City">
                <input
                  id="wb-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className={inputBaseClasses}
                />
              </SettingField>
            </div>
            <div className="flex items-center gap-2 rounded-[12px] bg-[#E8ECF5] px-3.5 py-2.5 text-xs font-semibold text-[#1B2A4E]">
              <MapPin className="h-4 w-4 text-[#2B4373]" />
              Pin ready at {mapPin}
            </div>
          </div>
        )}

        {/* Step 3: Leadership */}
        {step === 3 && (
          <div className="gf-form-section grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(
              [
                { id: 'wb-pastor', label: 'Branch pastor', value: pastor, setter: setPastor },
                { id: 'wb-admin', label: 'Branch admin', value: admin, setter: setAdmin },
                { id: 'wb-treasurer', label: 'Treasurer', value: treasurer, setter: setTreasurer },
                { id: 'wb-secretary', label: 'Secretary', value: secretary, setter: setSecretary },
              ] as const
            ).map((roleItem) => {
              const selectedObj =
                LEADER_CANDIDATES.find((l) => l.name === roleItem.value) ||
                LEADER_CANDIDATES[0];
              return (
                <SettingField key={roleItem.id} id={roleItem.id} label={roleItem.label}>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${selectedObj.tone}`}
                    >
                      {selectedObj.initials}
                    </span>
                    <select
                      id={roleItem.id}
                      value={roleItem.value}
                      onChange={(e) => roleItem.setter(e.target.value)}
                      className={inputBaseClasses}
                    >
                      {LEADER_CANDIDATES.map((l) => (
                        <option key={l.id} value={l.name}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </SettingField>
              );
            })}
          </div>
        )}

        {/* Step 4: Services */}
        {step === 4 && (
          <div className="gf-form-section space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-[13px] font-bold text-[#1B2A4E]">
                <CalendarClock className="h-4 w-4 text-[#2B4373]" />
                Service times
              </span>
              <button
                type="button"
                onClick={addServiceSlot}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#1B2A4E] px-3.5 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Add slot
              </button>
            </div>

            <div className="space-y-2.5">
              {services.map((slot) => (
                <div
                  key={slot.id}
                  className="grid grid-cols-1 gap-2 rounded-[14px] bg-white p-3 sm:grid-cols-12 sm:items-center"
                >
                  <select
                    value={slot.day}
                    onChange={(e) =>
                      setServices((prev) =>
                        prev.map((s) =>
                          s.id === slot.id ? { ...s, day: e.target.value } : s
                        )
                      )
                    }
                    className={`${inputBaseClasses} sm:col-span-3`}
                  >
                    <option value="Sunday">Sunday</option>
                    <option value="Wednesday">Wednesday</option>
                    <option value="Friday">Friday</option>
                    <option value="Saturday">Saturday</option>
                  </select>
                  <input
                    type="text"
                    value={slot.name}
                    onChange={(e) =>
                      setServices((prev) =>
                        prev.map((s) =>
                          s.id === slot.id ? { ...s, name: e.target.value } : s
                        )
                      )
                    }
                    className={`${inputBaseClasses} sm:col-span-5`}
                  />
                  <input
                    type="time"
                    value={slot.time}
                    onChange={(e) =>
                      setServices((prev) =>
                        prev.map((s) =>
                          s.id === slot.id ? { ...s, time: e.target.value } : s
                        )
                      )
                    }
                    className={`${inputBaseClasses} sm:col-span-3`}
                  />
                  <button
                    type="button"
                    aria-label="Remove service slot"
                    onClick={() =>
                      services.length > 1 &&
                      setServices((prev) => prev.filter((s) => s.id !== slot.id))
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F2F4F8] text-[#E5534B] sm:col-span-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="max-w-[200px]">
              <SettingField id="wb-cap" label="Venue capacity">
                <input
                  id="wb-cap"
                  type="number"
                  min="10"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  className={inputBaseClasses}
                />
              </SettingField>
            </div>
          </div>
        )}

        {/* Step 5: Finance */}
        {step === 5 && (
          <div className="gf-form-section grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SettingField id="wb-bank" label="Bank">
              <select
                id="wb-bank"
                value={bankProvider}
                onChange={(e) => setBankProvider(e.target.value)}
                className={inputBaseClasses}
              >
                <option value="GCB Bank">GCB Bank</option>
                <option value="Absa Bank">Absa Bank</option>
                <option value="Ecobank">Ecobank</option>
                <option value="CalBank">CalBank</option>
              </select>
            </SettingField>
            <SettingField id="wb-bank-acc" label="Bank account" tooltip="Displayed masked except the last 4 digits.">
              <input
                id="wb-bank-acc"
                type="text"
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                className={`${inputBaseClasses} font-mono tabular-nums`}
              />
            </SettingField>
            <SettingField id="wb-momo" label="MoMo number" tooltip="Displayed masked except the last 4 digits.">
              <input
                id="wb-momo"
                type="tel"
                value={momoNumber}
                onChange={(e) => setMomoNumber(e.target.value)}
                className={`${inputBaseClasses} font-mono tabular-nums`}
              />
            </SettingField>
            <SettingField id="wb-deadline" label="Weekly report deadline">
              <input
                id="wb-deadline"
                type="text"
                value={weeklyDeadline}
                onChange={(e) => setWeeklyDeadline(e.target.value)}
                className={inputBaseClasses}
              />
            </SettingField>
            <SettingField id="wb-curr" label="Currency">
              <select
                id="wb-curr"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className={inputBaseClasses}
              >
                <option value="GHS">GHS</option>
                <option value="USD">USD</option>
                <option value="GBP">GBP</option>
              </select>
            </SettingField>
            <SettingField id="wb-tz" label="Timezone">
              <select
                id="wb-tz"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className={inputBaseClasses}
              >
                <option value="Africa/Accra">Africa/Accra</option>
                <option value="Europe/London">Europe/London</option>
                <option value="America/New_York">America/New_York</option>
              </select>
            </SettingField>
            <div className="flex flex-wrap items-center gap-3 rounded-[12px] bg-[#E8ECF5] px-3.5 py-2.5 text-xs font-semibold text-[#1B2A4E] sm:col-span-2">
              <span className="font-mono">Bank: {maskAccountNumber(bankAccountNumber)}</span>
              <span className="text-[#8A919A]">·</span>
              <span className="font-mono">MoMo: {maskAccountNumber(momoNumber)}</span>
            </div>
          </div>
        )}

        {/* Step 6: Review */}
        {step === 6 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="gf-form-section space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-[#2B4373]">
                  <GitBranch className="h-3.5 w-3.5" /> Details
                </p>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#1B2A4E] hover:bg-[#E8ECF5]"
                >
                  <Pencil className="h-3 w-3" /> Edit
                </button>
              </div>
              <p className="text-[15px] font-bold text-[#1B2A4E]">
                {name} ({code})
              </p>
              <p className="text-xs text-[#5C636B]">
                {type} · Parent: {parentBranch}
              </p>
              <p className="text-xs text-[#8A919A]">Opened {dateOpened}</p>
            </div>

            <div className="gf-form-section space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-[#2B4373]">
                  <MapPin className="h-3.5 w-3.5" /> Location
                </p>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#1B2A4E] hover:bg-[#E8ECF5]"
                >
                  <Pencil className="h-3 w-3" /> Edit
                </button>
              </div>
              <p className="text-[14px] font-bold text-[#1B2A4E]">
                {city}, {region}
              </p>
              <p className="text-xs text-[#5C636B]">{address || 'Street pending'}</p>
              <p className="font-mono text-xs text-[#8A919A]">{digitalAddress} · {mapPin}</p>
            </div>

            <div className="gf-form-section space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-[#2B4373]">
                  <Users className="h-3.5 w-3.5" /> Leadership
                </p>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#1B2A4E] hover:bg-[#E8ECF5]"
                >
                  <Pencil className="h-3 w-3" /> Edit
                </button>
              </div>
              <p className="text-xs text-[#363F48]">
                Pastor: <strong>{pastor}</strong>
              </p>
              <p className="text-xs text-[#363F48]">
                Admin: <strong>{admin}</strong>
              </p>
              <p className="text-xs text-[#363F48]">
                Treasurer: <strong>{treasurer}</strong> · Secretary: <strong>{secretary}</strong>
              </p>
            </div>

            <div className="gf-form-section space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-[#2B4373]">
                  <CalendarClock className="h-3.5 w-3.5" /> Services
                </p>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#1B2A4E] hover:bg-[#E8ECF5]"
                >
                  <Pencil className="h-3 w-3" /> Edit
                </button>
              </div>
              <p className="text-xs text-[#363F48]">
                {services.length} slots · Capacity {capacity}
              </p>
              <p className="text-xs text-[#8A919A]">
                {services.map((s) => `${s.day} ${s.time}`).join(', ')}
              </p>
            </div>

            <div className="gf-form-section space-y-2 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-[#2B4373]">
                  <Wallet className="h-3.5 w-3.5" /> Finance
                </p>
                <button
                  type="button"
                  onClick={() => setStep(5)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#1B2A4E] hover:bg-[#E8ECF5]"
                >
                  <Pencil className="h-3 w-3" /> Edit
                </button>
              </div>
              <p className="text-xs text-[#363F48]">
                {bankProvider} ({maskAccountNumber(bankAccountNumber)}) · MoMo ({maskAccountNumber(momoNumber)}) · {currency} · {timezone}
              </p>
              <p className="text-xs text-[#8A919A]">Deadline: {weeklyDeadline}</p>
            </div>
          </div>
        )}
      </div>
      )}
    </Modal>
  );
}
