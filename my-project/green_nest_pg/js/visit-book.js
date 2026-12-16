import { Calendar } from "./calendar.js";
import { PgFacts } from "./pg-facts.js";

/**
 * Holds the visit requests and the rules for making one.
 *
 * The page's form, the assistant and the confirmation dialog all go through check(), so
 * they refuse the same things for the same reasons. A refusal is returned, never thrown:
 * the agent runtime reports a throw as "may or may not have happened".
 */
export class VisitBook {
  /** What happens to a request here. A real PG would replace this with a server call. */
  static DEMO_NOTE = "This is a demo site: the request stays in this browser tab and is not sent to anyone.";

  /**
   * Create an empty book.
   *
   * :param data: the PG's data
   */
  constructor(data) {
    this.data = data;
    this.visits = [];
  }

  /**
   * List the dates a visit can be on: the PG's visiting days, from tomorrow.
   *
   * :return: the dates as "YYYY-MM-DD", soonest first
   */
  openDates() {
    const dates = [];
    for (let ahead = 1; ahead <= this.data.visits.maxDaysAhead; ahead += 1) {
      const date = Calendar.addDays(Calendar.today(), ahead);
      if (this.data.visits.days.includes(Calendar.weekday(date))) dates.push(date);
    }
    return dates;
  }

  /**
   * Check a request without making it.
   *
   * :param request: roomId, date, slot, name, phone and optional college and note
   * :return: {ok: true, visit} with the details tidied up, or
   *   {ok: false, reason, field, errors} with a message for each wrong field
   */
  check(request) {
    const errors = {};
    const { days, slots, maxDaysAhead } = this.data.visits;
    const tidy = (value) => String(value ?? "").trim();
    const room = this.data.rooms.find((item) => item.id === request.roomId);
    if (!room) {
      errors.roomId = "Choose a room to see.";
    } else if (room.bedsFree === 0) {
      errors.roomId = `The ${room.name} is full right now. Choose a room with a free bed.`;
    }
    if (!Calendar.isDate(request.date)) {
      errors.date = "Choose a date for your visit.";
    } else if (!this.openDates().includes(request.date)) {
      errors.date = `Visits are on ${days.join(", ")}, from tomorrow up to ${maxDaysAhead} days ahead.`;
    }
    if (!slots.includes(request.slot)) {
      errors.slot = `Choose a time: ${slots.join(", ")}.`;
    }
    const name = tidy(request.name);
    if (!name) errors.name = "Enter your name.";
    const phone = VisitBook.mobile(request.phone);
    if (!phone) errors.phone = "Enter a 10-digit Indian mobile number.";

    const fields = Object.keys(errors);
    if (fields.length) {
      return {
        ok: false,
        reason: Object.values(errors).join(" "),
        field: fields[0],
        errors: errors,
      };
    }
    return {
      ok: true,
      visit: {
        room: room.name,
        rentPerMonth: PgFacts.rupees(room.rentPerMonth),
        date: Calendar.format(request.date),
        time: request.slot,
        name: name,
        phone: phone,
        college: tidy(request.college),
        note: tidy(request.note),
      },
    };
  }

  /**
   * Make a visit request, after the same check.
   *
   * :param request: as for check()
   * :return: {ok: true, visit} with a code and what happens next, or check()'s refusal
   */
  request(request) {
    const checked = this.check(request);
    if (!checked.ok) return checked;
    const visit = {
      code: this.newCode(),
      ...checked.visit,
    };
    this.visits.push(visit);
    return {
      ok: true,
      visit: { ...visit },
      demoNote: VisitBook.DEMO_NOTE,
    };
  }

  /**
   * Make a code no other request in this book has, such as "SP-4821".
   *
   * :return: the code
   */
  newCode() {
    const initials = this.data.name.split(/\s+/).map((word) => word[0]).join("").toUpperCase();
    let code;
    do {
      code = `${initials}-${1000 + Math.floor(Math.random() * 9000)}`;
    } while (this.visits.some((visit) => visit.code === code));
    return code;
  }

  /**
   * Tidy an Indian mobile number: spaces, hyphens, +91 and a leading 0 are all fine.
   *
   * :param value: what the visitor typed
   * :return: the number as "98765 43210", or "" when it is not a mobile number
   */
  static mobile(value) {
    const digits = String(value ?? "").replace(/[\s-]/g, "").replace(/^(\+91|0)/, "");
    return /^[6-9]\d{9}$/.test(digits) ? `${digits.slice(0, 5)} ${digits.slice(5)}` : "";
  }
}
