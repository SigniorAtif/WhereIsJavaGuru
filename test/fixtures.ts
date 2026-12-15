// Synthetic Kaya markup with the same attributes as the real dashboard.
// Names and numbers are made up.
export const KAYA_HTML = `
<div class="small text-muted">
  2027 Spring Timetable
  | Published 14 Dec, 12:44 PM
</div>
<button
  type="button"
  class="btn btn-sm btn-outline-success dashboard-tt-chip"
  data-dashboard-tt-chip
  data-course="OOPJ"
  data-course-name="Object Oriented Programming using Java"
  data-section="CS42"
  data-section-short="S4-CS42"
  data-faculty="Dr. Example Person"
  data-faculty-mobile="9000000000"
  data-day="Tuesday"
  data-time="P3 | 10:00-11:00"
  data-room="A012"
  data-full-room="C25-A012"
  data-type="CORE"
  data-section-next-json="{&quot;course_label&quot;:&quot;COA&quot;,&quot;faculty_mobile&quot;:&quot;9000000001&quot;}"
  title="OOPJ | S4-CS42 | C25-A012"
><span>OOPJ</span></button>
<button type="button" class="btn dashboard-tt-chip" data-dashboard-tt-chip data-course="OSL"
  data-course-name="Operating Systems Lab &amp; Shell" data-section-short="S4-CS42" data-day="Thursday"
  data-time="P7 | 14:00-15:00" data-room="B203" data-full-room="C25-B203" data-type="LAB"><span>OSL</span></button>
<button type="button" class="btn" data-not-a-chip data-course="NOPE" data-day="Friday" data-time="P1 | 08:00-09:00"></button>
`;
