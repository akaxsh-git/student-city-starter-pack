/**
 * Loads scooter-data.json, the one file that says which scooter shop this site is for.
 *
 * The page, the assistant's actions and the bridge for other agent sites all load it
 * here, so a price or a rule is written once and every reader agrees.
 */
export class ScooterData {
  /** The address of the data file, next to index.html. */
  static FILE = new URL("../scooter-data.json", import.meta.url).href;

  /** The weekdays, as "pickup.days" must spell them. */
  static DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  /** The kinds of scooter. */
  static KINDS = ["petrol", "electric"];

  /**
   * Fetch the data file and check it.
   *
   * :return: the shop's data
   * :raises Error: when the file is missing, is not JSON or has a mistake in it
   */
  static async load() {
    const response = await fetch(ScooterData.FILE);
    if (!response.ok) {
      throw new Error(`scooter-data.json could not be loaded (HTTP ${response.status}).`);
    }
    const data = await response.json();
    const problems = ScooterData.problems(data);
    if (problems.length) {
      throw new Error(`scooter-data.json needs fixing: ${problems.join(" ")}`);
    }
    return data;
  }

  /**
   * List the mistakes in a data file, in words that say what to change. The build
   * command prints these too.
   *
   * :param data: the parsed scooter-data.json
   * :return: the mistakes, or an empty list
   */
  static problems(data) {
    const problems = [];
    const need = (ok, message) => {
      if (!ok) problems.push(message);
    };
    const text = (value) => typeof value === "string" && value.trim() !== "";
    const texts = (value) => Array.isArray(value) && value.length > 0 && value.every(text);
    const whole = (value, least) => Number.isInteger(value) && value >= least;

    need(/^[a-z][a-z0-9_]{2,40}$/.test(data.id), '"id" needs small letters, digits and _ only, such as "zoom_scooters".');
    for (const key of ["name", "area", "city"]) {
      // These go into the agent network file, where quotes and braces have a meaning.
      need(text(data[key]) && !/["\\{}\n]/.test(data[key]), `"${key}" needs text without quotes, braces or backslashes.`);
    }
    for (const key of ["tagline", "about", "address", "fuel"]) {
      need(text(data[key]), `"${key}" needs text.`);
    }
    need(ScooterData.darkEnough(data.color), '"color" needs a dark color such as "#1d4ed8", because white text sits on it.');
    for (const key of ["phone", "email", "hours"]) {
      need(text(data.contact?.[key]), `"contact.${key}" needs text.`);
    }

    const scooters = Array.isArray(data.scooters) ? data.scooters : [];
    need(scooters.length > 0, '"scooters" needs at least one scooter.');
    const ids = new Set();
    for (const scooter of scooters) {
      const label = `Scooter "${scooter.id}"`;
      need(text(scooter.id) && !ids.has(scooter.id), `${label} needs an id that no other scooter has.`);
      ids.add(scooter.id);
      need(text(scooter.name), `${label} needs a name.`);
      need(ScooterData.KINDS.includes(scooter.kind), `${label}: "kind" is "petrol" or "electric".`);
      need(whole(scooter.pricePerMonth, 1), `${label}: "pricePerMonth" is rupees as a plain number, such as 2800.`);
      need(whole(scooter.free, 0), `${label}: "free" is how many are free to rent, 0 when none.`);
      need(whole(scooter.includedKm, 1), `${label}: "includedKm" is the kilometres a month that the rent covers.`);
      need(whole(scooter.extraKmRate, 0), `${label}: "extraKmRate" is rupees for each extra kilometre.`);
      need(texts(scooter.features), `${label}: "features" needs a list of texts.`);
    }

    need(whole(data.deposit, 0), '"deposit" is rupees as a plain number, such as 3000.');
    need(whole(data.months?.min, 1) && whole(data.months?.max, data.months?.min ?? 1), '"months" needs min and max, whole numbers with max at least min.');
    need(texts(data.documents), '"documents" needs a list of texts.');
    need(texts(data.includedInRent), '"includedInRent" needs a list of texts.');

    const rules = Array.isArray(data.rules) ? data.rules : [];
    need(rules.length > 0, '"rules" needs at least one rule.');
    for (const rule of rules) {
      need(text(rule.title) && text(rule.detail), `Rule "${rule.title}" needs a title and a detail.`);
    }

    const days = data.pickup?.days;
    need(Array.isArray(days) && days.length > 0 && days.every((day) => ScooterData.DAYS.includes(day)), '"pickup.days" needs full day names, such as "Monday".');
    need(texts(data.pickup?.slots), '"pickup.slots" needs at least one time slot.');
    need(whole(data.pickup?.maxDaysAhead, 7), '"pickup.maxDaysAhead" needs 7 or more, so every week has a pickup day.');
    need(Array.isArray(data.shareReadsWith) && data.shareReadsWith.every(ScooterData.isCaller), '"shareReadsWith" needs site addresses such as "https://example.com" (no path), or "*" for every site.');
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
   * :param color: a color such as "#1d4ed8"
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
