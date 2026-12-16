/**
 * Loads pg-data.json, the one file that says which PG this site is for.
 *
 * The page, the assistant's actions and the bridge for other agent sites all load it
 * here, so a rent or a rule is written once and every reader agrees.
 */
export class PgData {
  /** The address of the data file, next to index.html. */
  static FILE = new URL("../pg-data.json", import.meta.url).href;

  /** The days a PG may take visits on, as "visits.days" must spell them. */
  static DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  /**
   * Fetch the data file and check it.
   *
   * :return: the PG's data
   * :raises Error: when the file is missing, is not JSON or has a mistake in it
   */
  static async load() {
    const response = await fetch(PgData.FILE);
    if (!response.ok) {
      throw new Error(`pg-data.json could not be loaded (HTTP ${response.status}).`);
    }
    const data = await response.json();
    const problems = PgData.problems(data);
    if (problems.length) {
      throw new Error(`pg-data.json needs fixing: ${problems.join(" ")}`);
    }
    return data;
  }

  /**
   * List the mistakes in a data file, in words that say what to change. The build
   * command prints these too.
   *
   * :param data: the parsed pg-data.json
   * :return: the mistakes, or an empty list
   */
  static problems(data) {
    const problems = [];
    const need = (ok, message) => {
      if (!ok) problems.push(message);
    };
    const text = (value) => typeof value === "string" && value.trim() !== "";
    const texts = (value) => Array.isArray(value) && value.every(text);
    const whole = (value, least) => Number.isInteger(value) && value >= least;

    need(/^[a-z][a-z0-9_]{2,40}$/.test(data.id), '"id" needs small letters, digits and _ only, such as "sharma_pg".');
    for (const key of ["name", "area", "city"]) {
      // These go into the agent network file, where quotes and braces have a meaning.
      need(text(data[key]) && !/["\\{}\n]/.test(data[key]), `"${key}" needs text without quotes, braces or backslashes.`);
    }
    for (const key of ["tagline", "about", "openTo", "address", "parking"]) {
      need(text(data[key]), `"${key}" needs text.`);
    }
    need(PgData.darkEnough(data.color), '"color" needs a dark color such as "#9a3412", because white text sits on it.');
    for (const key of ["phone", "email", "hours"]) {
      need(text(data.contact?.[key]), `"contact.${key}" needs text.`);
    }

    const colleges = Array.isArray(data.nearbyColleges) ? data.nearbyColleges : [];
    need(colleges.length > 0, '"nearbyColleges" needs at least one college.');
    for (const college of colleges) {
      need(
        text(college.name) && Number.isFinite(college.distanceKm) && college.distanceKm >= 0 && text(college.howToReach),
        `College "${college.name}" needs a name, a distanceKm number and howToReach.`,
      );
    }

    const rooms = Array.isArray(data.rooms) ? data.rooms : [];
    need(rooms.length > 0, '"rooms" needs at least one room.');
    const ids = new Set();
    for (const room of rooms) {
      const label = `Room "${room.id}"`;
      need(text(room.id) && !ids.has(room.id), `${label} needs an id that no other room has.`);
      ids.add(room.id);
      need(text(room.name), `${label} needs a name.`);
      need(whole(room.sharing, 1), `${label}: "sharing" is how many people share it, such as 2.`);
      need(whole(room.rentPerMonth, 1), `${label}: "rentPerMonth" is rupees as a plain number, such as 8000.`);
      need(whole(room.bedsFree, 0), `${label}: "bedsFree" is a whole number, 0 when it is full.`);
      need(texts(room.features), `${label}: "features" needs a list of texts.`);
    }

    need(texts(data.includedInRent), '"includedInRent" needs a list of texts.');
    need(whole(data.costs?.depositMonths, 0), '"costs.depositMonths" needs a whole number of months.');
    need(text(data.costs?.electricity), '"costs.electricity" needs text.');
    need(whole(data.costs?.noticeDays, 0), '"costs.noticeDays" needs a whole number of days.');
    need(typeof data.food?.included === "boolean" && text(data.food?.note), '"food" needs included (true or false) and a note.');

    const rules = Array.isArray(data.rules) ? data.rules : [];
    need(rules.length > 0, '"rules" needs at least one rule.');
    for (const rule of rules) {
      need(text(rule.title) && text(rule.detail), `Rule "${rule.title}" needs a title and a detail.`);
    }

    const days = data.visits?.days;
    need(Array.isArray(days) && days.length > 0 && days.every((day) => PgData.DAYS.includes(day)), '"visits.days" needs full day names, such as "Monday".');
    need(texts(data.visits?.slots) && data.visits.slots.length > 0, '"visits.slots" needs at least one time slot.');
    need(whole(data.visits?.maxDaysAhead, 7), '"visits.maxDaysAhead" needs 7 or more, so every week has a visiting day.');
    need(Array.isArray(data.shareReadsWith) && data.shareReadsWith.every(PgData.isCaller), '"shareReadsWith" needs site addresses such as "https://example.com" (no path), or "*" for every site.');
    return problems;
  }

  /**
   * Check one entry of "shareReadsWith".
   *
   * :param value: the entry
   * :return: true for "*" or an exact web origin
   */
  static isCaller(value) {
    if (value === "*") return true;
    try {
      return new URL(value).origin === value;
    } catch {
      return false;
    }
  }

  /**
   * Check that white text is readable on a color (WCAG contrast of at least 4.5 to 1).
   *
   * :param color: a color such as "#9a3412"
   * :return: true when the color is written that way and is dark enough
   */
  static darkEnough(color) {
    if (!/^#[0-9a-f]{6}$/i.test(color)) return false;
    const [red, green, blue] = [1, 3, 5].map((start) => {
      const part = parseInt(color.slice(start, start + 2), 16) / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 1.05 / (0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05) >= 4.5;
  }
}
