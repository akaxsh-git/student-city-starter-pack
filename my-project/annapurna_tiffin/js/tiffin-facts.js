import { Calendar } from "./calendar.js";

/**
 * Turns the tiffin service's data into the answers the page and the assistant give:
 * plain JSON, with money and dates written the way the page shows them.
 *
 * Nothing here touches the page, so the bridge for other agent sites uses it too.
 */
export class TiffinFacts {
  /** The address of this service's page, for links. */
  static PAGE = new URL("../index.html", import.meta.url).href;

  /**
   * Write an amount in rupees with Indian commas, such as "₹1,25,000".
   *
   * :param amount: whole rupees
   * :return: the text
   */
  static rupees(amount) {
    return `₹${amount.toLocaleString("en-IN")}`;
  }

  /**
   * Describe the service: everything except the plans, which plans() gives.
   *
   * :param data: the service's data
   * :param startDates: the dates a trial can start on, from TrialBook
   * :return: the facts as plain JSON
   */
  static info(data, startDates) {
    return {
      name: data.name,
      website: TiffinFacts.PAGE,
      about: data.about,
      kitchen: `${data.address}, ${data.area}, ${data.city}`,
      city: data.city,
      area: data.area,
      deliversTo: data.servesAreas,
      contact: data.contact,
      delivery: data.delivery,
      dietsOffered: [...new Set(data.plans.map((plan) => plan.diet))],
      menu: data.menu,
      rules: data.rules,
      today: TiffinFacts.day(Calendar.today()),
      trial: {
        days: data.trial.days,
        startDays: data.trial.startDays,
        nextStartDates: startDates.slice(0, 8).map(TiffinFacts.day),
        lastStartDate: TiffinFacts.day(startDates.at(-1)),
      },
    };
  }

  /**
   * List the plans that fit a diet, a budget and a number of meals a day.
   *
   * :param data: the service's data
   * :param filter: optional diet ("veg" or "non-veg"), maxPrice in rupees a month, and
   *   mealsPerDay (1 or 2)
   * :return: the matching plans, and a note when none matches
   */
  static plans(data, filter = {}) {
    const fits = (plan) => (!filter.diet || plan.diet === filter.diet)
      && (!filter.maxPrice || plan.pricePerMonth <= filter.maxPrice)
      && (!filter.mealsPerDay || plan.meals.length === filter.mealsPerDay);
    const plans = data.plans.filter(fits).map((plan) => TiffinFacts.plan(data, plan));
    const result = {
      tiffin: data.name,
      city: data.city,
      deliversTo: data.servesAreas,
      plans: plans,
    };
    if (!plans.length) {
      const sameDiet = data.plans
        .filter((plan) => !filter.diet || plan.diet === filter.diet)
        .sort((a, b) => a.pricePerMonth - b.pricePerMonth);
      result.note = sameDiet.length
        ? `No plan matches. The cheapest ${filter.diet ? `${filter.diet} ` : ""}plan is ${sameDiet[0].name} at ${TiffinFacts.rupees(sameDiet[0].pricePerMonth)} a month.`
        : `No ${filter.diet} plan is offered.`;
    }
    return result;
  }

  /**
   * Describe one plan with what a student pays.
   *
   * :param data: the service's data
   * :param plan: the plan from the data
   * :return: the plan as plain JSON
   */
  static plan(data, plan) {
    const trialCost = TiffinFacts.trialCost(data, plan);
    return {
      id: plan.id,
      name: plan.name,
      diet: plan.diet,
      meals: plan.meals,
      description: plan.description,
      pricePerMonth: TiffinFacts.rupees(plan.pricePerMonth),
      // The plain number too, so a student's agent can add it to other costs.
      priceRupees: plan.pricePerMonth,
      trial: `${data.trial.days} days for ${TiffinFacts.rupees(trialCost)}`,
      trialRupees: trialCost,
    };
  }

  /**
   * Work out what a trial costs: its days, times the meals a day, times the price.
   *
   * :param data: the service's data
   * :param plan: the plan from the data
   * :return: the cost in whole rupees
   */
  static trialCost(data, plan) {
    return data.trial.days * plan.meals.length * plan.trialPricePerMeal;
  }

  /**
   * Give a date in the form the actions take and in words. The model has no calendar.
   *
   * :param iso: the date as "YYYY-MM-DD"
   * :return: both forms
   */
  static day(iso) {
    return {
      date: iso,
      label: Calendar.format(iso),
    };
  }
}
