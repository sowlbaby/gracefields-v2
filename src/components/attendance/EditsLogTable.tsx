import { AttendanceEdit } from '../../data/attendanceData';

/** Audit table of attendance edits: who, what changed, old and new value, time, approved by. */
export function EditsLogTable({ edits }: { edits: AttendanceEdit[] }) {
  return (
    <>
      {edits.length === 0 ? (
        <p className="py-10 text-center text-[13px] font-medium text-[#8A919A]">No edits yet</p>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="bg-[#F7F8FB] text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
                  <th className="rounded-l-[10px] px-3 py-2.5">Who</th>
                  <th className="px-3 py-2.5">Record</th>
                  <th className="px-3 py-2.5">Change</th>
                  <th className="px-3 py-2.5">Time</th>
                  <th className="rounded-r-[10px] px-3 py-2.5">Approved by</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F6]">
                {edits.map((e) => (
                  <tr key={e.id} className="h-14">
                    <td className="px-3 font-bold text-[#1B2A4E]">{e.who}</td>
                    <td className="px-3 text-[#5C636B]">
                      {e.person} · {e.field}
                    </td>
                    <td className="px-3">
                      <span className="text-[#8A919A] line-through">{e.oldValue}</span>
                      <span className="mx-1.5 text-[#8A919A]">→</span>
                      <span className="font-semibold text-[#1B2A4E]">{e.newValue}</span>
                    </td>
                    <td className="px-3 whitespace-nowrap tabular-nums text-[#5C636B]">{e.time}</td>
                    <td className="px-3 text-[#5C636B]">{e.approvedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-[#EEF1F6] md:hidden">
            {edits.map((e) => (
              <li key={e.id} className="py-3 text-[12.5px]">
                <p className="font-bold text-[#1B2A4E]">
                  {e.person} · {e.field}
                </p>
                <p className="mt-0.5 text-[#5C636B]">
                  {e.oldValue} → <strong className="text-[#1B2A4E]">{e.newValue}</strong>
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#8A919A]">
                  {e.who} · {e.time} · {e.approvedBy}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
