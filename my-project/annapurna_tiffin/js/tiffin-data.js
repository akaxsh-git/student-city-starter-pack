/**
 * Loads tiffin-data.json, the one file that says which tiffin service this site is for.
 *
 * The page, the assistant's actions and the bridge for other agent sites all load it
 * here, so a price or a rule is written once and every reader agrees.
 */
export class TiffinData {
  /** The address of the data file, next to index.html. */
  static FILE = new URL("../tiffin-data.json", import.meta.url).href;

  /** The weekdays, as "trial.startDays" and the menu must spell them. */
  static DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  /** The two meals a plan can have. */
  static MEALS = ["Lunch", "Dinner"];

  /**
   * Fetch the data file and check it.
   *
   * :return: the tiffin service's data
   * :raises Error: when the file is missing, is not JSON or has a mistake in it
   */
  static async load() {
    const response = await fetch(TiffinData.FILE);
    if (!response.ok) {
      throw new Error(`tiffin-data.json could not be loaded (HTTP ${response.status}).`);
    }
    const data = await response.json();
    const problems = TiffinData.problems(data);
    if (problems.length) {
      throw new Error(`tiffin-data.json needs fixing: ${problems.join(" ")}`);
    }
    return data;
  }

  /**
   * List the mistakes in a data file, in words that say what to change. The build
   * command prints these too.
   *
   * :param data: the parsed tiffin-data.json
   * :return: the mistakes, or an empty list
   */
  static problems(data) {
    const problems = [];
    const need = (ok, message) => {
      if (!ok) problems.push(message);
    };
    const text = (value) => typeof value === "string" && value.trim() !== "";
    const whole = (value, least) => Number.isInteger(value) && value >= least;

    need(/^[a-z][a-z0-9_]{2,40}$/.test(data.id), '"id" needs small letters, digits and _ only, such as "annapurna_tiffin".');
    for (const key of ["name", "area", "city"]) {
      // These go into the agent network file, where quotes and braces have a meaning.
      need(text(data[key]) && !/["\\{}\n]/.test(data[key]), `"${key}" needs text without quotes, braces or backslashes.`);
    }
    for (const key of ["tagline", "about", "address"]) {
      need(text(data[key]), `"${key}" needs text.`);
    }
    need(TiffinData.darkEnough(data.color), '"color" needs a dark color such as "#b45309", because white text sits on it.');
    for (const key of ["phone", "email", "hours"]) {
      need(text(data.contact?.[key]), `"contact.${key}" needs text.`);
    }

    const areas = Array.isArray(data.servesAreas) ? data.servesAreas : [];
    need(areas.length > 0 && areas.every((area) => text(area) && !/["\\{}\n]/.test(area)), '"servesAreas" needs a list of area names, without quotes or braces.');
    need(areas.includes(data.area), '"servesAreas" must include "area", the area the kitchen is in.');
    need(new Set(areas).size === areas.length, '"servesAreas" lists an area twice.');

    need(text(data.delivery?.fee) && text(data.delivery?.container), '"delivery" needs fee and container.');
    for (const meal of TiffinData.MEALS) {
      need(text(data.delivery?.windows?.[meal]), `"delivery.windows.${meal}" needs a time window.`);
    }

    const plans = Array.isArray(data.plans) ? data.plans : [];
    need(plans.length > 0, '"plans" needs at least one plan.');
    const ids = new Set();
    for (const plan of plans) {
      const label = `Plan "${plan.id}"`;
      need(text(plan.id) && !ids.has(plan.id), `${label} needs an id that no other plan has.`);
      ids.add(plan.id);
      need(text(plan.name), `${label} needs a name.`);
      need(["veg", "non-veg"].includes(plan.diet), `${label}: "diet" is "veg" or "non-veg".`);
      need(Array.isArray(plan.meals) && plan.meals.length > 0 && plan.meals.every((meal) => TiffinData.MEALS.includes(meal)) && new Set(plan.meals).size === plan.meals.length, `${label}: "meals" is ["Lunch"], ["Dinner"] or ["Lunch", "Dinner"].`);
      need(whole(plan.pricePerMonth, 1), `${label}: "pricePerMonth" is rupees as a plain number, such as 2800.`);
      need(whole(plan.trialPricePerMeal, 1), `${label}: "trialPricePerMeal" is rupees as a plain number, such as 90.`);
      need(text(plan.description), `${label} needs a description.`);
    }

    const menu = Array.isArray(data.menu) ? data.menu : [];
    need(menu.length > 0, '"menu" needs at least one day.');
    for (const day of menu) {
      need(TiffinData.DAYS.includes(day.day), `Menu day "${day.day}" needs a full day name, such as "Monday".`);
      for (const meal of TiffinData.MEALS) {
        for (const diet of ["veg", "non-veg"]) {
          need(text(day[meal]?.[diet]), `Menu ${day.day}: "${meal}" needs a "${diet}" dish list.`);
        }
      }
    }

    const rules = Array.isArray(data.rules) ? data.rules : [];
    need(rules.length > 0, '"rules" needs at least one rule.');
    for (const rule of rules) {
      need(text(rule.title) && text(rule.detail), `Rule "${rule.title}" needs a title and a detail.`);
    }

    const days = data.trial?.startDays;
    need(whole(data.trial?.days, 1), '"trial.days" needs a whole number of days.');
    need(Array.isArray(days) && days.length > 0 && days.every((day) => TiffinData.DAYS.includes(day)), '"trial.startDays" needs full day names, such as "Monday".');
    need(whole(data.trial?.maxDaysAhead, 7), '"trial.maxDaysAhead" needs 7 or more, so every week has a start day.');
    need(Array.isArray(data.shareReadsWith) && data.shareReadsWith.every(TiffinData.isCaller), '"shareReadsWith" needs site addresses such as "https://example.com" (no path), or "*" for every site.');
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
   * :param color: a color such as "#b45309"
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
