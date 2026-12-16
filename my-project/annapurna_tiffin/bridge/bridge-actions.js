// The reads this tiffin service shares with other agent sites, such as a student's starter
// pack. They run in a hidden frame on this service's own address, where there is no page,
// so they use the data file directly. Names and inputs match site-actions.js, so the
// network's instructions fit both.
//
// "shareReadsWith" in tiffin-data.json lists the sites allowed to call them. They return
// only what the public page shows. Starting a trial is not shared: it stays on this page.
import { PLAN_FILTER } from "../js/plan-filter.js";
import { TiffinData } from "../js/tiffin-data.js";
import { TiffinFacts } from "../js/tiffin-facts.js";
import { TrialBook } from "../js/trial-book.js";

/**
 * Shares the service's facts and its plans with the sites the data file lists.
 */
class BridgeActions {
  /**
   * Register the shared reads.
   *
   * :param actions: the bridge's registry, with a register(definition) method
   */
  static async registerActions(actions) {
    const data = await TiffinData.load();
    const shared = {
      effect: "read",
      availability: "bridge",
      callerOrigins: data.shareReadsWith,
    };
    actions.register({
      ...shared,
      name: "get_tiffin_info",
      description: "Read this tiffin service's name, web page link, kitchen address, city, the areas it delivers to, contact details, delivery times and fee, the week's veg and non-veg menu for lunch and dinner, how skipping, festivals, plan changes and payment work, today's date, and the trial's length and next start dates. Plans and prices are in website_show_plans.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => TiffinFacts.info(data, new TrialBook(data).openDates()),
    });
    actions.register({
      ...shared,
      name: "show_plans",
      description: "List the monthly plans that fit a diet, a budget and a number of meals a day, each with its price a month, meals, and the cost of the short trial. With no arguments it lists every plan. Returns a note when no plan matches. The plans' prices are for six days a week with no Sunday meals.",
      inputSchema: PLAN_FILTER,
      execute: (args) => TiffinFacts.plans(data, args),
    });
  }
}

export const registerActions = BridgeActions.registerActions;
