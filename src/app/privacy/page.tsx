import type { Metadata } from "next";
import { CONTACT_URL, LegalPage } from "@/components/app/Legal";

export const metadata: Metadata = { title: "Privacy · Where Is Java Guru" };

export default function Privacy() {
  return (
    <LegalPage title="Privacy">
      <p>
        Where Is Java Guru is a student project for KIIT students to share timetables with friends. It is built and run by Atif (
        <a href={CONTACT_URL}>github.com/SigniorAtif</a>) and is not made or endorsed by KIIT. This page says what the app keeps, who can
        see it, and how to delete it.
      </p>

      <h2>What the app keeps</h2>
      <ul>
        <li>
          <strong>From Google sign-in:</strong> your email address and Google&apos;s ID for your account. Google also sends your name and
          profile picture; the sign-in service stores them with the account, and the app doesn&apos;t show them anywhere.
        </li>
        <li>
          <strong>What you enter:</strong> your display name and tag (like Name#TAG), a colour, your timetable (courses, rooms, days,
          times, section), your friends, friend requests and the groups you make.
        </li>
      </ul>

      <h2>Your Kaya login</h2>
      <p>
        If you import your timetable from Kaya, your roll number and password are sent once to the app&apos;s server, which signs in to
        Kaya, reads your timetable, signs out and sends the timetable back. The password is used only for that request and is never
        stored or logged on the server. If you tick &quot;remember on this device&quot;, an encrypted copy stays in your browser and
        nowhere else; &quot;Forget saved Kaya login&quot; on the Me page removes it. Teachers&apos; names and phone numbers on the Kaya
        page are never read.
      </p>

      <h2>What it doesn&apos;t collect</h2>
      <p>
        No GPS or live location: where you are is worked out from your timetable. No contacts, no ads, no analytics or tracking
        scripts. The hosting provider keeps standard request logs (such as IP address and time) for a short while.
      </p>

      <h2>Who can see your data</h2>
      <ul>
        <li>Friends you accept see your handle, colour and timetable, and so which room you should be in.</li>
        <li>Someone you have a pending friend request with sees your handle and colour.</li>
        <li>Your groups are visible only to you.</li>
        <li>Nobody else. Finding you needs your exact Name#TAG. Nothing is sold or shared with anyone.</li>
      </ul>

      <h2>Where it is stored</h2>
      <p>
        The database and sign-in run on Supabase, and the site on Vercel, both in Mumbai, India. Google handles the sign-in itself under
        its own privacy policy.
      </p>

      <h2>Deleting your data</h2>
      <p>
        Me → Delete account removes your account, profile, timetable, friendships and groups straight away. You can also remove a single
        friend or a group at any time. You can revoke the app&apos;s access in your Google account settings too.
      </p>

      <h2>Changes and contact</h2>
      <p>
        If this policy changes, the date at the top changes with it. Questions or requests: <a href={CONTACT_URL}>open an issue on GitHub</a>{" "}
        or write to the support email shown on Google&apos;s sign-in screen.
      </p>
    </LegalPage>
  );
}
