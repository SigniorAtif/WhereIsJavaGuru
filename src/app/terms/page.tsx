import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_URL, LegalPage } from "@/components/app/Legal";

export const metadata: Metadata = { title: "Terms · Where Is Java Guru" };

export default function Terms() {
  return (
    <LegalPage title="Terms">
      <p>
        Where Is Java Guru is a free student project for KIIT students. It is not made or endorsed by KIIT. By using it you agree to
        these terms.
      </p>

      <h2>Who can use it</h2>
      <p>Anyone with a KIIT Google account (@kiit.ac.in). One account per person.</p>

      <h2>Using it fairly</h2>
      <ul>
        <li>Only import your own timetable, with your own Kaya login.</li>
        <li>Don&apos;t pretend to be someone else, and only add people who know you.</li>
        <li>Don&apos;t use it to follow, pressure or harass anyone.</li>
        <li>Don&apos;t try to read other people&apos;s data or break the app.</li>
      </ul>
      <p>Accounts that break these rules can be removed.</p>

      <h2>No guarantees</h2>
      <p>
        The app is provided as it is. Where someone is shown is worked out from their timetable, not their real location, and the
        building map and room positions are approximate. Classes move, get cancelled or swap rooms; don&apos;t rely on the app for
        anything important. It can change, pause or shut down at any time.
      </p>

      <h2>Your data</h2>
      <p>
        You own what you put in. The <Link href="/privacy">privacy page</Link> says what is kept and who sees it. You can delete your account
        from the Me page whenever you like.
      </p>

      <h2>Contact</h2>
      <p>
        <a href={CONTACT_URL}>Open an issue on GitHub</a>.
      </p>
    </LegalPage>
  );
}
