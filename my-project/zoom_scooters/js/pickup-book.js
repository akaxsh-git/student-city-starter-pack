import { Calendar } from "./calendar.js";
import { ScooterFacts } from "./scooter-facts.js";

/**
 * Holds the pickup bookings and the rules for making one.
 *
 * The page's form, the assistant and the confirmation dialog all go through check(), so
 * they refuse the same things for the same reasons. A refusal is returned, never thrown:
 * the agent runtime reports a throw as "may or may not have happened".
 */
export class PickupBook {
  /** What happens to a booking here. A real shop would replace this with a server call. */
  static DEMO_NOTE = "This is a demo site: the booking stays in this browser tab and is not sent to anyone.";

  /**
   * Create an empty book.
   *
   * :param data: the shop's data
   */
  constructor(data) {
    this.data = data;
    this.bookings = [];
  }

  /**
   * List the dates a pickup can be on: the pickup days, from tomorrow.
   *
   * :return: the dates as "YYYY-MM-DD", soonest first
   */
  openDates() {
    const dates = [];
    for (let ahead = 1; ahead <= this.data.pickup.maxDaysAhead; ahead += 1) {
      const date = Calendar.addDays(Calendar.today(), ahead);
      if (this.data.pickup.days.includes(Calendar.weekday(date))) dates.push(date);
    }
    return dates;
  }

  /**
   * Check a booking without making it.
   *
   * :param request: scooterId, date, slot, months, name, phone, hasLicence and an
   *   optional note
   * :return: {ok: true, booking} with the details tidied up, or
   *   {ok: false, reason, field, errors} with a message for each wrong field
   */
  check(request) {
    const errors = {};
    const { pickup, months } = this.data;
    const tidy = (value) => String(value ?? "").trim();
    const scooter = this.data.scooters.find((item) => item.id === request.scooterId);
    if (!scooter) {
      errors.scooterId = "Choose a scooter.";
    } else if (scooter.free === 0) {
      errors.scooterId = `The ${scooter.name} is not free right now. Choose another scooter.`;
    }
    if (!Calendar.isDate(request.date)) {
      errors.date = "Choose a date for the pickup.";
    } else if (!this.openDates().includes(request.date)) {
      errors.date = `Pickups are on ${pickup.days.join(", ")}, from tomorrow up to ${pickup.maxDaysAhead} days ahead.`;
    }
    if (!pickup.slots.includes(request.slot)) {
      errors.slot = `Choose a time: ${pickup.slots.join(", ")}.`;
    }
    if (!Number.isInteger(request.months) || request.months < months.min || request.months > months.max) {
      errors.months = `Choose how many months to rent for, from ${months.min} to ${months.max}.`;
    }
    const name = tidy(request.name);
    if (!name) errors.name = "Enter your name.";
    const phone = PickupBook.mobile(request.phone);
    if (!phone) errors.phone = "Enter a 10-digit Indian mobile number.";
    if (request.hasLicence !== true) {
      errors.hasLicence = "We can rent a scooter only to someone who holds a valid two-wheeler driving licence.";
    }

    const fields = Object.keys(errors);
    if (fields.length) {
      return {
        ok: false,
        reason: Object.values(errors).join(" "),
        field: fields[0],
        errors: errors,
      };
    }
    const first = scooter.pricePerMonth + this.data.deposit;
    return {
      ok: true,
      booking: {
        scooter: scooter.name,
        rentPerMonth: ScooterFacts.rupees(scooter.pricePerMonth),
        months: request.months,
        rentForAllMonths: ScooterFacts.rupees(scooter.pricePerMonth * request.months),
        deposit: ScooterFacts.rupees(this.data.deposit),
        payOnPickup: ScooterFacts.rupees(first),
        payOnPickupRupees: first,
        date: Calendar.format(request.date),
        time: request.slot,
        bring: this.data.documents,
        name: name,
        phone: phone,
        note: tidy(request.note),
      },
    };
  }

  /**
   * Book a pickup, after the same check.
   *
   * :param request: as for check()
   * :return: {ok: true, booking} with a code, or check()'s refusal
   */
  request(request) {
    const checked = this.check(request);
    if (!checked.ok) return checked;
    const booking = {
      code: this.newCode(),
      ...checked.booking,
    };
    this.bookings.push(booking);
    return {
      ok: true,
      booking: { ...booking },
      demoNote: PickupBook.DEMO_NOTE,
    };
  }

  /**
   * Make a code no other booking in this book has, such as "ZS-4821".
   *
   * :return: the code
   */
  newCode() {
    const initials = this.data.name.split(/\s+/).map((word) => word[0]).join("").toUpperCase();
    let code;
    do {
      code = `${initials}-${1000 + Math.floor(Math.random() * 9000)}`;
    } while (this.bookings.some((booking) => booking.code === code));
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
