/** Shared form and button styles for the care screens: 44px targets, navy text, lemon green main button. */
export const input = 'h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13.5px] font-normal text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';
export const area = 'w-full rounded-[12px] border border-[#DDE0E6] bg-white p-3 text-[13.5px] font-normal text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';
export const btnMain = 'inline-flex h-11 items-center justify-center gap-2 rounded-[12px] bg-[#A6CE39] px-5 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]';
export const btnGhost = 'inline-flex h-11 items-center justify-center gap-2 rounded-[12px] border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]';
export const label = 'block text-[12.5px] font-bold text-[#5C636B]';
export const chip = (on: boolean) => `h-11 rounded-full px-4 text-[13px] font-bold ${on ? 'bg-[#1B2A4E] text-white' : 'bg-[#F4F6FA] text-[#363F48]'}`;
export const fmtDay = (d?: string) => (d ? new Date(d.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const fmtWhen = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
export const ghs = (pesewas: number) => `GHS ${(pesewas / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
