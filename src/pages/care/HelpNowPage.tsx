import { Link } from 'react-router-dom';
import { GetHelpNow } from './SafeguardingPages';

/** "I need help now": emergency contacts from Settings, open without signing in. Nothing is recorded. */
export function HelpNowPage() {
  return (
    <main className="min-h-screen bg-[#F4F6FA] px-4 py-10" data-help-now>
      <div className="mx-auto max-w-[640px] space-y-6">
        <div>
          <p className="text-[13px] font-bold text-[#2B4373]">Gracefields Chapel</p>
          <h1 className="mt-1 text-[26px] font-extrabold text-[#1B2A4E]">I need help now</h1>
          <p className="mt-2 text-[14px] text-[#363F48]">You do not need to sign in. Nothing you do on this page is recorded.</p>
        </div>
        <GetHelpNow />
        <div className="rounded-2xl border border-[#DDE0E6] bg-white p-6">
          <p className="text-[14px] text-[#363F48]">When you are safe, a pastor can help. Sign in to send a request, or speak to any pastor or usher at church.</p>
          <Link to="/login" className="mt-4 inline-flex h-11 items-center rounded-[12px] border border-[#DDE0E6] px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA]">
            Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
