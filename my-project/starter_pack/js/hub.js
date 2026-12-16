// The starter pack's logic: the city directory, the student's profile and the cost total.
// Nothing here touches the page, so Node tests can run it.

/** The kinds of provider, in the order the page and the assistant list them. */
export const KINDS = [
  { id: "pg", label: "PG" },
  { id: "tiffin", label: "Tiffin service" },
  { id: "scooter", label: "Scooter rental" },
];

/**
 * The city directory: which providers serve which city. It comes from directory.json.
 */
export class Directory {
  /**
   * Wrap checked directory data.
   *
   * :param data: the parsed directory.json
   */
  constructor(data) {
    this.cities = data.cities;
  }

  /**
   * Load directory.json from next to the page.
   *
   * :return: the directory
   * :raises Error: when the file is missing or has a problem
   */
  static async load() {
    const response = await fetch(new URL("../directory.json", import.meta.url));
    if (!response.ok) {
      throw new Error(`directory.json could not be loaded (${response.status}).`);
    }
    const data = await response.json();
    const problems = Directory.problems(data);
    if (problems.length) {
      throw new Error(`directory.json has problems: ${problems.join(" ")}`);
    }
    return new Directory(data);
  }

  /**
   * Check directory data, so a typo is found when the site starts and not mid-chat.
   *
   * :param data: the parsed directory.json
   * :return: a list of plain-words problems, empty when the data is fine
   */
  static problems(data) {
    const problems = [];
    if (!data || typeof data.cities !== "object" || data.cities === null) {
      return ["It needs a \"cities\" object."];
    }
    for (const [city, byKind] of Object.entries(data.cities)) {
      // joinLink is optional: where a provider in a thinly covered city can ask to be listed.
      if (byKind.joinLink !== undefined && !/^(https?:|mailto:)/.test(String(byKind.joinLink))) {
        problems.push(`${city}'s "joinLink" must start with https:, http: or mailto:.`);
      }
      for (const kind of KINDS) {
        if (!Array.isArray(byKind[kind.id])) {
          problems.push(`${city} needs a "${kind.id}" list, empty if there is none.`);
          continue;
        }
        for (const provider of byKind[kind.id]) {
          for (const field of ["name", "area", "page", "network"]) {
            if (typeof provider[field] !== "string" || !provider[field]) {
              problems.push(`A ${kind.id} in ${city} has no "${field}".`);
            }
          }
          if (provider.network && Directory.toolName(provider.network) === "") {
            problems.push(`${provider.name} in ${city} has a network URL with no network name.`);
          }
        }
      }
    }
    return problems;
  }

  /**
   * The name the assistant's tool for a provider gets: the last part of its network URL.
   *
   * :param network: a provider's network URL
   * :return: the tool name, or "" when the URL has none
   */
  static toolName(network) {
    return new URL(network).pathname.split("/").filter(Boolean).at(-1) ?? "";
  }

  /**
   * Every provider network in every city, each once.
   *
   * :return: a list of {city, kind, name, network}
   */
  all() {
    const found = [];
    for (const [city, byKind] of Object.entries(this.cities)) {
      for (const kind of KINDS) {
        for (const provider of byKind[kind.id]) {
          found.push({ city, kind: kind.id, name: provider.name, network: provider.network });
        }
      }
    }
    return found;
  }

  /**
   * The cities that have any provider.
   *
   * :return: a list of city names
   */
  cityNames() {
    return Object.keys(this.cities);
  }

  /**
   * Find a city whatever the capital letters or spaces around it.
   *
   * :param city: what the student typed or chose
   * :return: the directory's spelling of the city, or null when it is not listed
   */
  find(city) {
    const wanted = String(city ?? "").trim().toLowerCase();
    return this.cityNames().find((name) => name.toLowerCase() === wanted) ?? null;
  }

  /**
   * What the directory holds for one city.
   *
   * :param city: a city name
   * :return: {ok: true, city, providers: {pg, tiffin, scooter}, missing, joinLink}, or
   *   {ok: false, reason, cities} when the city is not listed
   */
  forCity(city) {
    const name = this.find(city);
    if (!name) {
      return {
        ok: false,
        reason: `The starter pack has no providers in "${String(city ?? "").trim()}" yet. ` +
          `It covers: ${this.cityNames().join(", ")}.`,
        cities: this.cityNames(),
      };
    }
    const providers = {};
    const missing = [];
    for (const kind of KINDS) {
      providers[kind.id] = this.cities[name][kind.id].map((provider) => ({
        name: provider.name,
        area: provider.area,
        page: provider.page,
        tool: Directory.toolName(provider.network),
      }));
      if (providers[kind.id].length === 0) {
        missing.push(kind.label);
      }
    }
    const joinLink = missing.length ? this.cities[name].joinLink ?? null : null;
    return { ok: true, city: name, providers, missing, joinLink };
  }
}

/**
 * The student's details, as typed in the page's form.
 */
export class Profile {
  /**
   * Clean the form's raw values.
   *
   * :param raw: {city, college, budget, diet} as strings
   * :return: the profile, with budget a number or null and diet "veg", "non-veg" or ""
   */
  static from(raw) {
    // Drop the rupee sign, commas and spaces, but keep a minus sign so "-5" is refused.
    const budget = Math.floor(Number(String(raw.budget ?? "").replace(/[₹,\s]/g, "")));
    return {
      city: String(raw.city ?? "").trim(),
      college: String(raw.college ?? "").trim().slice(0, 80),
      budget: Number.isFinite(budget) && budget > 0 ? budget : null,
      diet: ["veg", "non-veg"].includes(raw.diet) ? raw.diet : "",
    };
  }
}

/**
 * Adds up what a student would pay, so the total never depends on a model's arithmetic.
 */
export class Costs {
  /**
   * Total the chosen options against the budget.
   *
   * :param args: {budget, items: [{label, monthly, oneTime}]}, amounts in rupees
   * :return: the monthly total, the one-time total, the first month's total and, with a
   *   budget, how far under or over it the monthly total is
   */
  static total(args) {
    const items = args.items.map((item) => ({
      label: item.label,
      monthly: item.monthly,
      oneTime: item.oneTime ?? 0,
    }));
    const monthly = items.reduce((sum, item) => sum + item.monthly, 0);
    const oneTime = items.reduce((sum, item) => sum + item.oneTime, 0);
    const result = { items, monthlyTotal: monthly, oneTimeTotal: oneTime, firstMonthTotal: monthly + oneTime };
    if (args.budget) {
      result.budget = args.budget;
      result.withinBudget = monthly <= args.budget;
      result.differenceFromBudget = args.budget - monthly;
    }
    return result;
  }
}
