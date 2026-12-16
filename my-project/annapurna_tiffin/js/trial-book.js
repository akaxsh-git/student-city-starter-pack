import { Calendar } from "./calendar.js";
import { TiffinFacts } from "./tiffin-facts.js";

/**
 * Holds the trial requests and the rules for starting one.
 *
 * The page's form, the assistant and the confirmation dialog all go through check(), so
 * they refuse the same things for the same reasons. A refusal is returned, never thrown:
 * the agent runtime reports a throw as "may or may not have happened".
 */
export class TrialBook {
  /** What happens to a request here. A real service would replace this with a server call. */
  static DEMO_NOTE = "This is a demo site: the request stays in this browser tab and is not sent to anyone.";

  /**
   * Create an empty book.
   *
   * :param data: the service's data
   */
  constructor(data) {
    this.data = data;
    this.trials = [];
  }

  /**
   * List the dates a trial can start on: the start days, from tomorrow.
   *
   * :return: the dates as "YYYY-MM-DD", soonest first
   */
  openDates() {
    const dates = [];
    for (let ahead = 1; ahead <= this.data.trial.maxDaysAhead; ahead += 1) {
      const date = Calendar.addDays(Calendar.today(), ahead);
      if (this.data.trial.startDays.includes(Calendar.weekday(date))) dates.push(date);
    }
    return dates;
  }

  /**
   * Check a request without making it.
   *
   * :param request: planId, startDate, name, phone, area, address and an optional note
   * :return: {ok: true, trial} with the details tidied up, or
   *   {ok: false, reason, field, errors} with a message for each wrong field
   */
  check(request) {
    const errors = {};
    const { trial, servesAreas } = this.data;
    const tidy = (value) => String(value ?? "").trim();
    const plan = this.data.plans.find((item) => item.id === request.planId);
    if (!plan) errors.planId = "Choose a plan.";
    if (!Calendar.isDate(request.startDate)) {
      errors.startDate = "Choose the day your trial starts.";
    } else if (!this.openDates().includes(request.startDate)) {
      errors.startDate = `A trial can start on ${trial.startDays.join(", ")}, from tomorrow up to ${trial.maxDaysAhead} days ahead.`;
    }
    const name = tidy(request.name);
    if (!name) errors.name = "Enter your name.";
    const phone = TrialBook.mobile(request.phone);
    if (!phone) errors.phone = "Enter a 10-digit Indian mobile number.";
    const area = servesAreas.find((item) => item.toLowerCase() === tidy(request.area).toLowerCase());
    if (!area) errors.area = `We deliver only in ${servesAreas.join(", ")}.`;
    const address = tidy(request.address);
    if (!address) errors.address = "Enter your delivery address, with the building and flat.";

    const fields = Object.keys(errors);
    if (fields.length) {
      return {
        ok: false,
        reason: Object.values(errors).join(" "),
        field: fields[0],
        errors: errors,
      };
    }
    const cost = TiffinFacts.trialCost(this.data, plan);
    return {
      ok: true,
      trial: {
        plan: plan.name,
        meals: plan.meals.join(" and "),
        days: trial.days,
        startsOn: Calendar.format(request.startDate),
        cost: TiffinFacts.rupees(cost),
        costRupees: cost,
        payment: "Paid on the first delivery",
        name: name,
        phone: phone,
        deliverTo: `${address}, ${area}, ${this.data.city}`,
        note: tidy(request.note),
      },
    };
  }

  /**
   * Start a trial, after the same check.
   *
   * :param request: as for check()
   * :return: {ok: true, trial} with a code, or check()'s refusal
   */
  request(request) {
    const checked = this.check(request);
    if (!checked.ok) return checked;
    const trial = {
      code: this.newCode(),
      ...checked.trial,
    };
    this.trials.push(trial);
    return {
      ok: true,
      trial: { ...trial },
      demoNote: TrialBook.DEMO_NOTE,
    };
  }

  /**
   * Make a code no other request in this book has, such as "AT-4821".
   *
   * :return: the code
   */
  newCode() {
    const initials = this.data.name.split(/\s+/).map((word) => word[0]).join("").toUpperCase();
    let code;
    do {
      code = `${initials}-${1000 + Math.floor(Math.random() * 9000)}`;
    } while (this.trials.some((trial) => trial.code === code));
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
